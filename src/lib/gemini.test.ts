import { afterEach, describe, expect, it, vi } from "vitest";
import {
  analyzeMealWithFallback,
  analyzeMealWithGemini,
  buildAnalysisPrompt,
  buildVisionFallbackChain,
  extractJsonPayload,
  fetchWithRetry,
  GeminiError,
  RESPONSE_SCHEMA,
  validateMealAnalysis,
} from "./gemini";

const validPayload = {
  mealName: "Grilled Salmon Bowl",
  confidence: "High",
  items: [
    {
      name: "Grilled Salmon",
      grams: 150,
      calories: 310,
      protein: 34,
      carbs: 0,
      fat: 18,
      fiber: 0,
      sodium: 90,
      potassium: 540,
    },
  ],
  totals: {
    calories: 310,
    protein: 34,
    carbs: 0,
    fat: 18,
    fiber: 0,
    sodium: 90,
    potassium: 540,
  },
  bloatRisk: {
    level: "Low",
    reason: "Low sodium and rich in potassium.",
  },
  bellyFatScore: {
    score: 9,
    reason: "Lean high-protein meal with healthy fats.",
  },
  smartTweaks: ["Add steamed broccoli for extra fiber.", "Skip extra soy sauce."],
};

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe("gemini vision client", () => {
  it("populates immutable base fields and sanitizes invalid numeric bounds", () => {
    const parsed = validateMealAnalysis({
      ...validPayload,
      items: [
        {
          name: "Mystery Broth",
          grams: -5,
          calories: Number.NaN,
          protein: 10,
          carbs: -2,
          fat: 4,
          fiber: 1,
          sodium: 1200,
          potassium: 100,
        },
      ],
      confidence: "Certain",
      bloatRisk: { level: "Extreme", reason: "Very salty" },
      bellyFatScore: { score: 15, reason: "Out of range high" },
    });

    expect(parsed.items[0].baseGrams).toBe(0);
    expect(parsed.items[0].baseCalories).toBe(0);
    expect(parsed.items[0].baseCarbs).toBe(0);
    expect(parsed.items[0].baseSodium).toBe(1200);
    expect(parsed.confidence).toBe("Medium");
    expect(parsed.bloatRisk.level).toBe("Moderate");
    expect(parsed.bellyFatScore.score).toBe(10);

    const lowScore = validateMealAnalysis({
      ...validPayload,
      bellyFatScore: { score: 0, reason: "Out of range low" },
    });
    expect(lowScore.bellyFatScore.score).toBe(1);
  });

  it("rejects malformed responses missing mealName", () => {
    expect(() => validateMealAnalysis({ items: [] })).toThrowError(GeminiError);
    try {
      validateMealAnalysis("not-an-object");
    } catch (err) {
      expect(err).toBeInstanceOf(GeminiError);
      expect((err as GeminiError).code).toBe("bad_response");
    }
  });

  it("includes bellyFatScore scale direction, context tags, and note in prompt", () => {
    const prompt = buildAnalysisPrompt(["Restaurant", "With Broth/Sauce"], "drank half the broth");
    expect(prompt).toContain("10");
    expect(prompt).toContain("Restaurant");
    expect(prompt).toContain("With Broth/Sauce");
    expect(prompt).toContain("drank half the broth");
    expect(prompt).not.toContain("User body & daily plan:");
  });

  it("appends user body profile and daily targets when supplied to buildAnalysisPrompt", () => {
    const prompt = buildAnalysisPrompt(
      ["Homemade"],
      "",
      {
        sex: "male",
        age: 26,
        heightCm: 175,
        weightKg: 75,
        unitSystem: "metric",
        activity: "moderate",
        goal: "debloat_cut",
      },
      { calories: 2150, protein: 150, sodium: 1600, potassium: 4000, waterMl: 3100 },
    );
    expect(prompt).toContain("User body & daily plan:");
    expect(prompt).toContain("male, 26y, 175cm, 75kg, goal=debloat_cut");
    expect(prompt).toContain("2150 kcal, 150g protein, 1600mg sodium cap, 4000mg potassium");
  });

  it("sends API key via x-goog-api-key header with strict responseSchema", async () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch").mockResolvedValue(
      new Response(
        JSON.stringify({
          candidates: [{ content: { parts: [{ text: JSON.stringify(validPayload) }] } }],
        }),
        { status: 200, headers: { "Content-Type": "application/json" } },
      ),
    );

    const result = await analyzeMealWithGemini({
      apiKey: "AIza-secret-test",
      model: "gemini-3-flash-preview",
      imageBase64: "abc123",
      contextTags: ["Homemade"],
      note: "light olive oil",
    });

    expect(result.mealName).toBe("Grilled Salmon Bowl");
    expect(fetchSpy).toHaveBeenCalledTimes(1);
    const [url, init] = fetchSpy.mock.calls[0];
    expect(String(url)).toBe(
      "https://generativelanguage.googleapis.com/v1beta/models/gemini-3-flash-preview:generateContent",
    );
    expect(String(url)).not.toContain("?key=");
    const headers = new Headers(init?.headers);
    expect(headers.get("x-goog-api-key")).toBe("AIza-secret-test");
    const body = JSON.parse(String(init?.body));
    expect(body.contents[0].role).toBe("user");
    expect(body.generationConfig.responseMimeType).toBe("application/json");
    expect(body.generationConfig.temperature).toBe(0.2);
    expect(body.generationConfig.responseSchema).toEqual(RESPONSE_SCHEMA);
    expect(body.contents[0].parts[1].inlineData.data).toBe("abc123");
  });

  it("skips Gemini 3 thought parts when extracting meal JSON", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValue(
      new Response(
        JSON.stringify({
          candidates: [
            {
              content: {
                parts: [
                  { thought: true, text: "thinking about salmon..." },
                  { text: JSON.stringify(validPayload), thoughtSignature: "sig123" },
                ],
              },
            },
          ],
        }),
        { status: 200, headers: { "Content-Type": "application/json" } },
      ),
    );

    const result = await analyzeMealWithGemini({
      apiKey: "AIza-secret-test",
      model: "gemini-3-flash-preview",
      imageBase64: "abc123",
      contextTags: [],
      note: "",
    });

    expect(result.mealName).toBe("Grilled Salmon Bowl");
  });

  it("fails fast without retry on 401/403 (invalid_key) and 404 (invalid_model)", async () => {
    const spy401 = vi
      .spyOn(globalThis, "fetch")
      .mockResolvedValueOnce(new Response("unauthorized", { status: 401 }));
    await expect(fetchWithRetry("https://example.com", {})).rejects.toMatchObject({
      code: "invalid_key",
      status: 401,
    });
    expect(spy401).toHaveBeenCalledTimes(1);

    spy401.mockResolvedValueOnce(new Response("forbidden", { status: 403 }));
    await expect(fetchWithRetry("https://example.com", {})).rejects.toMatchObject({
      code: "invalid_key",
      status: 403,
    });
    expect(spy401).toHaveBeenCalledTimes(2);

    spy401.mockResolvedValueOnce(new Response("not found", { status: 404 }));
    await expect(fetchWithRetry("https://example.com", {})).rejects.toMatchObject({
      code: "invalid_model",
      status: 404,
    });
    expect(spy401).toHaveBeenCalledTimes(3);
  });

  it("retries 429 and 5xx up to 3 times with exponential backoff and reports attempts", async () => {
    vi.useFakeTimers();
    const fetchSpy = vi
      .spyOn(globalThis, "fetch")
      .mockResolvedValueOnce(new Response("rate", { status: 429 }))
      .mockResolvedValueOnce(new Response("err", { status: 503 }))
      .mockResolvedValueOnce(new Response("err", { status: 500 }))
      .mockResolvedValueOnce(new Response("{}", { status: 200 }));

    const attempts: number[] = [];
    const promise = fetchWithRetry("https://example.com", {}, {
      onRetry: (attempt) => attempts.push(attempt),
    });

    await vi.runAllTimersAsync();
    const res = await promise;
    expect(res.status).toBe(200);
    expect(fetchSpy).toHaveBeenCalledTimes(4);
    expect(attempts).toEqual([1, 2, 3]);
  });

  it("aborts immediately during backoff sleep when caller AbortSignal fires", async () => {
    vi.useFakeTimers();
    vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(new Response("rate", { status: 429 }));
    const controller = new AbortController();

    const promise = fetchWithRetry("https://example.com", {}, { signal: controller.signal });
    const caught = promise.catch((err) => err);
    await vi.advanceTimersByTimeAsync(10);
    controller.abort();

    const err = await caught;
    expect(err).toBeInstanceOf(GeminiError);
    expect((err as GeminiError).code).toBe("aborted");
  });

  it("times out hung requests with timeout error code", async () => {
    vi.useFakeTimers();
    vi.spyOn(globalThis, "fetch").mockImplementation(
      (_url, init) =>
        new Promise((_resolve, reject) => {
          init?.signal?.addEventListener("abort", () => {
            reject(new DOMException("Aborted", "AbortError"));
          });
        }),
    );

    const promise = fetchWithRetry("https://example.com", {}, { maxRetries: 0, timeoutMs: 500 });
    const caught = promise.catch((err) => err);
    await vi.advanceTimersByTimeAsync(600);

    const err = await caught;
    expect(err).toBeInstanceOf(GeminiError);
    expect((err as GeminiError).code).toBe("timeout");
  });

  it("extracts JSON cleanly from markdown fences", () => {
    expect(extractJsonPayload('```json\n{"mealName":"Pho"}\n```')).toEqual({ mealName: "Pho" });
  });

  it("builds multi-provider fallback chain across Gemini models, backup keys, Groq, and OpenRouter", () => {
    const chain = buildVisionFallbackChain({
      apiKey: "key-1",
      model: "gemini-3-flash-preview",
      backupGeminiKeys: ["key-2", "key-1"],
      groqApiKey: "gsk-123",
      openRouterApiKey: "sk-or-456",
    });
    expect(chain.map((c) => `${c.provider}:${c.model}:${c.apiKey}`)).toEqual([
      "gemini:gemini-3-flash-preview:key-1",
      "gemini:gemini-3.1-flash-lite-preview:key-1",
      "gemini:gemini-3-flash-preview:key-2",
      "gemini:gemini-3.1-flash-lite-preview:key-2",
      "groq:meta-llama/llama-4-scout-17b-16e-instruct:gsk-123",
      "openrouter:openrouter/free:sk-or-456",
    ]);
  });

  it("automatically falls back on 429 rate limit across Gemini models, backup keys, Groq, and OpenRouter", async () => {
    const fetchSpy = vi
      .spyOn(globalThis, "fetch")
      .mockResolvedValueOnce(new Response("rate limited", { status: 429 }))
      .mockResolvedValueOnce(new Response("rate limited", { status: 429 }))
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            choices: [
              { message: { content: `\`\`\`json\n${JSON.stringify(validPayload)}\n\`\`\`` } },
            ],
          }),
          { status: 200, headers: { "Content-Type": "application/json" } },
        ),
      );

    const statuses: string[] = [];
    const outcome = await analyzeMealWithFallback({
      settings: {
        apiKey: "key-1",
        model: "gemini-3-flash-preview",
        backupGeminiKeys: [],
        groqApiKey: "gsk-free",
        openRouterApiKey: "sk-or-free",
      },
      imageBase64: "abc123",
      contextTags: ["Homemade"],
      note: "",
      onStatus: (s) => statuses.push(s),
    });

    expect(outcome.analysis.mealName).toBe("Grilled Salmon Bowl");
    expect(outcome.providerLabel).toBe("Groq Llama 4 Scout");
    expect(outcome.usedFallback).toBe(true);
    expect(fetchSpy).toHaveBeenCalledTimes(3);
    expect(String(fetchSpy.mock.calls[2][0])).toBe(
      "https://api.groq.com/openai/v1/chat/completions",
    );
    expect(statuses).toContain("Switching to Gemini 3.1 Lite…");
    expect(statuses).toContain("Switching to Groq Llama 4 Scout…");
  });
});
