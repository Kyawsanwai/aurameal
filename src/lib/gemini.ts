import type {
  AppSettings,
  BloatRiskLevel,
  ConfidenceLevel,
  ContextTag,
  DailyTargets,
  IngredientItem,
  MacroTotals,
  MealAnalysis,
  UserProfile,
} from "../types/nutrition";
import {
  DEFAULT_GROQ_MODEL,
  DEFAULT_MODEL,
  DEFAULT_OPENROUTER_MODEL,
  PRESET_MODELS,
} from "../types/nutrition";

export type GeminiErrorCode =
  | "missing_key"
  | "invalid_key"
  | "invalid_model"
  | "rate_limited"
  | "server"
  | "network"
  | "timeout"
  | "bad_response"
  | "aborted";

export class GeminiError extends Error {
  code: GeminiErrorCode;
  status?: number;

  constructor(code: GeminiErrorCode, message: string, status?: number) {
    super(message);
    this.name = "GeminiError";
    this.code = code;
    this.status = status;
  }
}

export const RESPONSE_SCHEMA = {
  type: "OBJECT",
  properties: {
    mealName: { type: "STRING" },
    confidence: { type: "STRING", enum: ["High", "Medium", "Low"] },
    items: {
      type: "ARRAY",
      items: {
        type: "OBJECT",
        properties: {
          name: { type: "STRING" },
          grams: { type: "NUMBER" },
          calories: { type: "NUMBER" },
          protein: { type: "NUMBER" },
          carbs: { type: "NUMBER" },
          fat: { type: "NUMBER" },
          fiber: { type: "NUMBER" },
          sodium: { type: "NUMBER" },
          potassium: { type: "NUMBER" },
        },
        required: [
          "name",
          "grams",
          "calories",
          "protein",
          "carbs",
          "fat",
          "fiber",
          "sodium",
          "potassium",
        ],
      },
    },
    totals: {
      type: "OBJECT",
      properties: {
        calories: { type: "NUMBER" },
        protein: { type: "NUMBER" },
        carbs: { type: "NUMBER" },
        fat: { type: "NUMBER" },
        fiber: { type: "NUMBER" },
        sodium: { type: "NUMBER" },
        potassium: { type: "NUMBER" },
      },
      required: ["calories", "protein", "carbs", "fat", "fiber", "sodium", "potassium"],
    },
    bloatRisk: {
      type: "OBJECT",
      properties: {
        level: { type: "STRING", enum: ["Low", "Moderate", "High"] },
        reason: { type: "STRING" },
      },
      required: ["level", "reason"],
    },
    bellyFatScore: {
      type: "OBJECT",
      properties: {
        score: { type: "INTEGER" },
        reason: { type: "STRING" },
      },
      required: ["score", "reason"],
    },
    smartTweaks: {
      type: "ARRAY",
      items: { type: "STRING" },
    },
  },
  required: ["mealName", "confidence", "items", "totals", "bloatRisk", "bellyFatScore", "smartTweaks"],
} as const;

export function buildAnalysisPrompt(
  contextTags: ContextTag[],
  note: string,
  userProfile?: UserProfile,
  targets?: DailyTargets,
): string {
  const tagsLine =
    contextTags.length > 0 ? contextTags.join(", ") : "None specified (infer carefully from photo)";
  const noteLine = note.trim() ? note.trim() : "None";
  const lines = [
    "You are AuraMeal, a precision nutrition and de-bloat vision analyst.",
    "Analyze the meal photo and estimate realistic macros and electrolytes (especially sodium and potassium for facial water-retention control, plus calories, protein, and fiber for belly-fat loss).",
    `User context tags: ${tagsLine}.`,
    `User note: ${noteLine}.`,
    "Factor hidden oils, restaurant seasoning, broths, sauces, and frying into calories, fat, and sodium.",
    "Scoring rule: bellyFatScore.score MUST be an integer from 1 to 10 where 10 = best fit (lean, high-protein, high-fiber, calorie-deficit friendly) and 1 = worst fit (calorie-dense, refined carbs, heavy oil/sugar).",
    "Provide 2 to 3 concrete, meal-specific smartTweaks.",
    "Return JSON strictly matching the provided schema.",
  ];
  if (userProfile && targets) {
    lines.push(
      `User body & daily plan: ${userProfile.sex}, ${userProfile.age}y, ${userProfile.heightCm}cm, ${userProfile.weightKg}kg, goal=${userProfile.goal}; daily targets ${targets.calories} kcal, ${targets.protein}g protein, ${targets.sodium}mg sodium cap, ${targets.potassium}mg potassium. Tailor bellyFatScore and smartTweaks to this plan.`,
    );
  }
  return lines.join("\n");
}

function nonNegNumber(value: unknown): number {
  const n = typeof value === "number" ? value : Number(value);
  if (!Number.isFinite(n) || n < 0) return 0;
  return n;
}

function sanitizeTotals(raw: unknown): MacroTotals {
  const obj = raw && typeof raw === "object" ? (raw as Record<string, unknown>) : {};
  return {
    calories: nonNegNumber(obj.calories),
    protein: nonNegNumber(obj.protein),
    carbs: nonNegNumber(obj.carbs),
    fat: nonNegNumber(obj.fat),
    fiber: nonNegNumber(obj.fiber),
    sodium: nonNegNumber(obj.sodium),
    potassium: nonNegNumber(obj.potassium),
  };
}

function normalizeConfidence(value: unknown): ConfidenceLevel {
  if (value === "High" || value === "Medium" || value === "Low") return value;
  return "Medium";
}

function normalizeBloatLevel(value: unknown): BloatRiskLevel {
  if (value === "Low" || value === "Moderate" || value === "High") return value;
  return "Moderate";
}

export function validateMealAnalysis(raw: unknown): MealAnalysis {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    throw new GeminiError("bad_response", "Gemini returned an unexpected response format.");
  }
  const obj = raw as Record<string, unknown>;
  const mealName = typeof obj.mealName === "string" ? obj.mealName.trim() : "";
  if (!mealName) {
    throw new GeminiError("bad_response", "Gemini response was missing the meal name.");
  }

  const rawItems = Array.isArray(obj.items) ? obj.items : [];
  const items: IngredientItem[] = rawItems
    .filter((entry): entry is Record<string, unknown> => Boolean(entry && typeof entry === "object"))
    .map((entry, idx) => {
      const grams = nonNegNumber(entry.grams);
      const calories = nonNegNumber(entry.calories);
      const protein = nonNegNumber(entry.protein);
      const carbs = nonNegNumber(entry.carbs);
      const fat = nonNegNumber(entry.fat);
      const fiber = nonNegNumber(entry.fiber);
      const sodium = nonNegNumber(entry.sodium);
      const potassium = nonNegNumber(entry.potassium);
      return {
        id: `ing-${idx}-${Date.now()}`,
        name:
          typeof entry.name === "string" && entry.name.trim()
            ? entry.name.trim()
            : `Ingredient ${idx + 1}`,
        grams,
        calories,
        protein,
        carbs,
        fat,
        fiber,
        sodium,
        potassium,
        baseGrams: grams,
        baseCalories: calories,
        baseProtein: protein,
        baseCarbs: carbs,
        baseFat: fat,
        baseFiber: fiber,
        baseSodium: sodium,
        basePotassium: potassium,
      };
    });

  const bloatRaw =
    obj.bloatRisk && typeof obj.bloatRisk === "object"
      ? (obj.bloatRisk as Record<string, unknown>)
      : {};
  const bellyRaw =
    obj.bellyFatScore && typeof obj.bellyFatScore === "object"
      ? (obj.bellyFatScore as Record<string, unknown>)
      : {};

  const rawScore = Number(bellyRaw.score);
  const clampedScore = Number.isFinite(rawScore)
    ? Math.min(10, Math.max(1, Math.round(rawScore)))
    : 5;

  const smartTweaks = Array.isArray(obj.smartTweaks)
    ? obj.smartTweaks
        .filter((s): s is string => typeof s === "string" && s.trim().length > 0)
        .map((s) => s.trim())
        .slice(0, 5)
    : [];

  return {
    mealName,
    confidence: normalizeConfidence(obj.confidence),
    items,
    rawTotals: sanitizeTotals(obj.totals),
    bloatRisk: {
      level: normalizeBloatLevel(bloatRaw.level),
      reason:
        typeof bloatRaw.reason === "string" && bloatRaw.reason.trim()
          ? bloatRaw.reason.trim()
          : "Estimated from detected ingredients and sodium balance.",
    },
    bellyFatScore: {
      score: clampedScore,
      reason:
        typeof bellyRaw.reason === "string" && bellyRaw.reason.trim()
          ? bellyRaw.reason.trim()
          : "Estimated from calorie density, protein, and fiber.",
    },
    smartTweaks,
  };
}

function sleepWithAbort(ms: number, signal?: AbortSignal): Promise<void> {
  if (signal?.aborted) {
    return Promise.reject(new GeminiError("aborted", "Analysis cancelled."));
  }
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      signal?.removeEventListener("abort", onAbort);
      resolve();
    }, ms);
    const onAbort = () => {
      clearTimeout(timer);
      signal?.removeEventListener("abort", onAbort);
      reject(new GeminiError("aborted", "Analysis cancelled."));
    };
    signal?.addEventListener("abort", onAbort, { once: true });
  });
}

function errorForHttpStatus(status: number): GeminiError | null {
  if (status === 400 || status === 401 || status === 403) {
    return new GeminiError(
      "invalid_key",
      "Your Gemini API key was rejected. Please verify it in Settings.",
      status,
    );
  }
  if (status === 404) {
    return new GeminiError(
      "invalid_model",
      "The selected Gemini model was not found. Check the model name in Settings.",
      status,
    );
  }
  return null;
}

export async function fetchWithRetry(
  url: string,
  init: RequestInit,
  opts: {
    maxRetries?: number;
    timeoutMs?: number;
    onRetry?: (attempt: number, max: number) => void;
    signal?: AbortSignal;
  } = {},
): Promise<Response> {
  const maxRetries = opts.maxRetries ?? 3;
  const timeoutMs = opts.timeoutMs ?? 30_000;
  const callerSignal = opts.signal;

  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    if (callerSignal?.aborted) {
      throw new GeminiError("aborted", "Analysis cancelled.");
    }

    const attemptController = new AbortController();
    let timedOut = false;
    const timeoutId = setTimeout(() => {
      timedOut = true;
      attemptController.abort();
    }, timeoutMs);

    const onCallerAbort = () => attemptController.abort();
    callerSignal?.addEventListener("abort", onCallerAbort, { once: true });

    try {
      const response = await fetch(url, { ...init, signal: attemptController.signal });
      if (response.ok) return response;

      const fatal = errorForHttpStatus(response.status);
      if (fatal) throw fatal;

      const retryable = response.status === 429 || response.status >= 500;
      if (!retryable) {
        throw new GeminiError(
          "server",
          `Gemini returned HTTP ${response.status}. Please try again.`,
          response.status,
        );
      }

      if (attempt === maxRetries) {
        if (response.status === 429) {
          throw new GeminiError(
            "rate_limited",
            "Gemini rate limit reached. Wait a moment and retry.",
            429,
          );
        }
        throw new GeminiError(
          "server",
          `Gemini server error (HTTP ${response.status}). Please retry.`,
          response.status,
        );
      }
    } catch (err) {
      if (err instanceof GeminiError) {
        throw err;
      }
      if (callerSignal?.aborted) {
        throw new GeminiError("aborted", "Analysis cancelled.");
      }
      if (attempt === maxRetries) {
        if (timedOut) {
          throw new GeminiError("timeout", "Request timed out. Check your connection and retry.");
        }
        throw new GeminiError("network", "Network error while contacting Gemini. Check your connection.");
      }
    } finally {
      clearTimeout(timeoutId);
      callerSignal?.removeEventListener("abort", onCallerAbort);
    }

    const retryNumber = attempt + 1;
    opts.onRetry?.(retryNumber, maxRetries);
    const baseDelay = 1000 * 2 ** attempt;
    const jitter = Math.floor(Math.random() * 200);
    await sleepWithAbort(baseDelay + jitter, callerSignal);
  }

  throw new GeminiError("server", "Unable to reach Gemini right now.");
}

export async function analyzeMealWithGemini(params: {
  apiKey: string;
  model: string;
  imageBase64: string;
  contextTags: ContextTag[];
  note: string;
  userProfile?: UserProfile;
  targets?: DailyTargets;
  signal?: AbortSignal;
  maxRetries?: number;
  onRetry?: (attempt: number, max: number) => void;
}): Promise<MealAnalysis> {
  const apiKey = params.apiKey.trim();
  if (!apiKey) {
    throw new GeminiError("missing_key", "Add your Gemini API key in Settings to scan meals.");
  }
  const model = params.model.trim() || DEFAULT_MODEL;
  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
    model,
  )}:generateContent`;

  const body = {
    contents: [
      {
        role: "user",
        parts: [
          {
            text: buildAnalysisPrompt(
              params.contextTags,
              params.note,
              params.userProfile,
              params.targets,
            ),
          },
          {
            inlineData: {
              mimeType: "image/jpeg",
              data: params.imageBase64,
            },
          },
        ],
      },
    ],
    generationConfig: {
      responseMimeType: "application/json",
      temperature: 0.2,
      responseSchema: RESPONSE_SCHEMA,
    },
  };

  const response = await fetchWithRetry(
    endpoint,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-goog-api-key": apiKey,
      },
      body: JSON.stringify(body),
    },
    { signal: params.signal, maxRetries: params.maxRetries, onRetry: params.onRetry },
  );

  let json: unknown;
  try {
    json = await response.json();
  } catch {
    throw new GeminiError("bad_response", "Gemini returned invalid JSON.");
  }

  const parts = (
    json as {
      candidates?: Array<{
        content?: { parts?: Array<{ text?: string; thought?: boolean }> };
      }>;
    }
  )?.candidates?.[0]?.content?.parts;
  const text = Array.isArray(parts)
    ? parts
        .filter((part) => !part?.thought && typeof part?.text === "string")
        .map((part) => part.text)
        .join("")
        .trim()
    : "";

  if (!text) {
    throw new GeminiError("bad_response", "Gemini returned an empty analysis. Try another photo.");
  }

  const parsed = extractJsonPayload(text);
  return validateMealAnalysis(parsed);
}

export function extractJsonPayload(rawText: string): unknown {
  const cleaned = rawText
    .trim()
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/\s*```$/i, "")
    .trim();
  try {
    return JSON.parse(cleaned);
  } catch {
    const start = cleaned.indexOf("{");
    const end = cleaned.lastIndexOf("}");
    if (start !== -1 && end > start) {
      try {
        return JSON.parse(cleaned.slice(start, end + 1));
      } catch {
        // Fall through to structured error.
      }
    }
    throw new GeminiError("bad_response", "Vision provider returned malformed meal JSON.");
  }
}

const OPENAI_JSON_CONTRACT = `Return ONLY a single JSON object with exact keys:
{
  "mealName": string,
  "confidence": "High" | "Medium" | "Low",
  "items": [{ "name": string, "grams": number, "calories": number, "protein": number, "carbs": number, "fat": number, "fiber": number, "sodium": number, "potassium": number }],
  "totals": { "calories": number, "protein": number, "carbs": number, "fat": number, "fiber": number, "sodium": number, "potassium": number },
  "bloatRisk": { "level": "Low" | "Moderate" | "High", "reason": string },
  "bellyFatScore": { "score": integer 1-10, "reason": string },
  "smartTweaks": [string]
}`;

export type VisionProviderKind = "gemini" | "groq" | "openrouter";

export interface VisionCandidate {
  provider: VisionProviderKind;
  apiKey: string;
  model: string;
  label: string;
}

function shortGeminiModelLabel(model: string): string {
  if (model === "gemini-3-flash-preview") return "Gemini 3 Flash";
  if (model === "gemini-3.1-flash-lite-preview") return "Gemini 3.1 Lite";
  return model;
}

export function buildVisionFallbackChain(
  settings: Pick<AppSettings, "apiKey" | "model" | "backupGeminiKeys" | "groqApiKey" | "openRouterApiKey">,
): VisionCandidate[] {
  const candidates: VisionCandidate[] = [];
  const primaryModel = settings.model.trim() || DEFAULT_MODEL;
  const geminiModels = [
    primaryModel,
    ...PRESET_MODELS.filter((m) => m !== primaryModel),
  ];

  const geminiKeys: string[] = [];
  const seenKeys = new Set<string>();
  for (const raw of [settings.apiKey, ...(settings.backupGeminiKeys ?? [])]) {
    const trimmed = raw.trim();
    if (trimmed && !seenKeys.has(trimmed)) {
      seenKeys.add(trimmed);
      geminiKeys.push(trimmed);
    }
  }

  geminiKeys.forEach((key, keyIdx) => {
    const keySuffix = geminiKeys.length > 1 ? ` #${keyIdx + 1}` : "";
    for (const model of geminiModels) {
      candidates.push({
        provider: "gemini",
        apiKey: key,
        model,
        label: `${shortGeminiModelLabel(model)}${keySuffix}`,
      });
    }
  });

  const groqKey = settings.groqApiKey?.trim();
  if (groqKey) {
    candidates.push({
      provider: "groq",
      apiKey: groqKey,
      model: DEFAULT_GROQ_MODEL,
      label: "Groq Qwen 3.8 Vision",
    });
  }

  const openRouterKey = settings.openRouterApiKey?.trim();
  if (openRouterKey) {
    candidates.push({
      provider: "openrouter",
      apiKey: openRouterKey,
      model: DEFAULT_OPENROUTER_MODEL,
      label: "OpenRouter Free",
    });
  }

  return candidates;
}

async function analyzeMealOpenAICompatible(params: {
  provider: "groq" | "openrouter";
  apiKey: string;
  model: string;
  imageBase64: string;
  contextTags: ContextTag[];
  note: string;
  userProfile?: UserProfile;
  targets?: DailyTargets;
  signal?: AbortSignal;
  maxRetries?: number;
  onRetry?: (attempt: number, max: number) => void;
}): Promise<MealAnalysis> {
  const endpoint =
    params.provider === "groq"
      ? "https://api.groq.com/openai/v1/chat/completions"
      : "https://openrouter.ai/api/v1/chat/completions";

  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    Authorization: `Bearer ${params.apiKey.trim()}`,
  };
  if (params.provider === "openrouter") {
    headers["HTTP-Referer"] = "https://aurameal.local";
    headers["X-Title"] = "AuraMeal";
  }

  const prompt = `${buildAnalysisPrompt(
    params.contextTags,
    params.note,
    params.userProfile,
    params.targets,
  )}\n\n${OPENAI_JSON_CONTRACT}`;

  const body: Record<string, unknown> = {
    model: params.model,
    temperature: 0.2,
    messages: [
      {
        role: "user",
        content: [
          { type: "text", text: prompt },
          {
            type: "image_url",
            image_url: {
              url: `data:image/jpeg;base64,${params.imageBase64}`,
            },
          },
        ],
      },
    ],
  };
  // Groq supports strict json_object; omitting it on OpenRouter widens free vision routing.
  if (params.provider === "groq") {
    body.response_format = { type: "json_object" };
  }

  const response = await fetchWithRetry(
    endpoint,
    {
      method: "POST",
      headers,
      body: JSON.stringify(body),
    },
    { signal: params.signal, maxRetries: params.maxRetries, onRetry: params.onRetry },
  );

  let json: unknown;
  try {
    json = await response.json();
  } catch {
    throw new GeminiError("bad_response", "Vision provider returned invalid JSON.");
  }

  const content = (
    json as {
      choices?: Array<{
        message?: { content?: string | Array<{ text?: string }> };
      }>;
    }
  )?.choices?.[0]?.message?.content;

  const text =
    typeof content === "string"
      ? content
      : Array.isArray(content)
        ? content.map((p) => (typeof p?.text === "string" ? p.text : "")).join("")
        : "";

  if (!text.trim()) {
    throw new GeminiError("bad_response", "Vision provider returned an empty analysis.");
  }

  return validateMealAnalysis(extractJsonPayload(text));
}

export async function analyzeMealWithFallback(params: {
  settings: Pick<
    AppSettings,
    "apiKey" | "model" | "backupGeminiKeys" | "groqApiKey" | "openRouterApiKey"
  > & { userProfile?: UserProfile };
  imageBase64: string;
  contextTags: ContextTag[];
  note: string;
  targets?: DailyTargets;
  signal?: AbortSignal;
  onStatus?: (status: string) => void;
}): Promise<{ analysis: MealAnalysis; providerLabel: string; usedFallback: boolean }> {
  const candidates = buildVisionFallbackChain(params.settings);
  if (candidates.length === 0) {
    throw new GeminiError(
      "missing_key",
      "Add a Gemini, Groq, or OpenRouter API key in Settings to scan meals.",
    );
  }

  let lastError: unknown = null;
  let sawRateLimit = false;

  for (let idx = 0; idx < candidates.length; idx++) {
    if (params.signal?.aborted) {
      throw new GeminiError("aborted", "Analysis cancelled.");
    }
    const candidate = candidates[idx];
    const isLast = idx === candidates.length - 1;
    // Fast-failover on rate limit when more providers/keys wait behind this one.
    const maxRetries = isLast ? 2 : 0;

    if (idx > 0) {
      params.onStatus?.(`Switching to ${candidate.label}…`);
    }

    try {
      const analysis =
        candidate.provider === "gemini"
          ? await analyzeMealWithGemini({
              apiKey: candidate.apiKey,
              model: candidate.model,
              imageBase64: params.imageBase64,
              contextTags: params.contextTags,
              note: params.note,
              userProfile: params.settings.userProfile,
              targets: params.targets,
              signal: params.signal,
              maxRetries,
              onRetry: (attempt, max) => params.onStatus?.(`${attempt}/${max}`),
            })
          : await analyzeMealOpenAICompatible({
              provider: candidate.provider,
              apiKey: candidate.apiKey,
              model: candidate.model,
              imageBase64: params.imageBase64,
              contextTags: params.contextTags,
              note: params.note,
              userProfile: params.settings.userProfile,
              targets: params.targets,
              signal: params.signal,
              maxRetries,
              onRetry: (attempt, max) => params.onStatus?.(`${attempt}/${max}`),
            });

      return { analysis, providerLabel: candidate.label, usedFallback: idx > 0 };
    } catch (err) {
      if (err instanceof GeminiError && err.code === "aborted") {
        throw err;
      }
      if (err instanceof GeminiError && err.code === "rate_limited") {
        sawRateLimit = true;
      }
      lastError = err;
    }
  }

  if (sawRateLimit) {
    throw new GeminiError(
      "rate_limited",
      "All configured AI keys hit rate limits. Add a backup Gemini, Groq, or OpenRouter key in Settings.",
      429,
    );
  }

  if (lastError instanceof Error) throw lastError;
  throw new GeminiError("server", "Unable to analyze this meal right now. Please retry.");
}
