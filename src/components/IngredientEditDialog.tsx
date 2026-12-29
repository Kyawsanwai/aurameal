import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { NumberInput } from "@/components/ui/number-input";
import { formatGram, formatWhole, scaleIngredient } from "@/lib/nutrition";
import type { IngredientItem } from "@/types/nutrition";

export interface IngredientEditDialogProps {
  item: IngredientItem | null;
  onOpenChange: (open: boolean) => void;
  onSave: (itemId: string, nextGrams: number) => void;
}

export function IngredientEditDialog({
  item,
  onOpenChange,
  onSave,
}: IngredientEditDialogProps) {
  const [grams, setGrams] = useState<number>(100);

  useEffect(() => {
    if (item) {
      setGrams(Math.max(1, Math.round(item.grams || item.baseGrams || 1)));
    }
  }, [item]);

  const preview = item ? scaleIngredient(item, grams) : null;

  return (
    <Dialog
      open={item !== null}
      onOpenChange={onOpenChange}
      title={item?.name ?? "Edit ingredient"}
      description="Adjust base weight in grams. Macros and electrolytes rescale automatically."
      size="sm"
      footer={
        <div className="flex w-full items-center justify-between gap-2">
          <Button variant="ghost" size="sm" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button
            variant="primary"
            size="md"
            onClick={() => {
              if (!item) return;
              onSave(item.id, grams);
              onOpenChange(false);
            }}
          >
            Save weight
          </Button>
        </div>
      }
    >
      {item && preview && (
        <div className="space-y-4">
          <NumberInput
            label="Weight in grams"
            value={grams}
            onValueChange={(val) => setGrams(val ?? 1)}
            min={1}
            max={2500}
            step={5}
            unit="g"
            size="lg"
          />

          <div className="grid grid-cols-3 gap-2 rounded-2xl border border-[#181512]/8 bg-[#F6F3EE] p-3 text-center tabular-nums">
            <div>
              <p className="text-[11px] text-[#5C554F]">Calories</p>
              <p className="text-sm font-semibold text-[#181512]">
                {formatWhole(preview.calories)}
              </p>
            </div>
            <div>
              <p className="text-[11px] text-[#5C554F]">Protein</p>
              <p className="text-sm font-semibold text-[#2D3640]">
                {formatGram(preview.protein)}g
              </p>
            </div>
            <div>
              <p className="text-[11px] text-[#5C554F]">Sodium</p>
              <p className="text-sm font-semibold text-[#9A5E14]">
                {formatWhole(preview.sodium)}mg
              </p>
            </div>
            <div>
              <p className="text-[11px] text-[#5C554F]">Carbs</p>
              <p className="text-sm font-semibold text-[#181512]">
                {formatGram(preview.carbs)}g
              </p>
            </div>
            <div>
              <p className="text-[11px] text-[#5C554F]">Fat</p>
              <p className="text-sm font-semibold text-[#181512]">
                {formatGram(preview.fat)}g
              </p>
            </div>
            <div>
              <p className="text-[11px] text-[#5C554F]">Potassium</p>
              <p className="text-sm font-semibold text-[#2E6B47]">
                {formatWhole(preview.potassium)}mg
              </p>
            </div>
          </div>
        </div>
      )}
    </Dialog>
  );
}
