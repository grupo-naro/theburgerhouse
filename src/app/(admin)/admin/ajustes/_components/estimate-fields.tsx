import { Field, Input } from "@/components/ui/field";

export type EstimateKey = "estimateTakeawayLow" | "estimateTakeawayHigh" | "estimateDeliveryLow" | "estimateDeliveryHigh";

const ROWS = [
  ["Retiro", "estimateTakeawayLow", "estimateTakeawayHigh"],
  ["Delivery", "estimateDeliveryLow", "estimateDeliveryHigh"],
] as const;

/** The four "desde / hasta" minute inputs (shared by the admin's full form and the encargado's estimate card). */
export function EstimateFields({ value, errors }: { value: (key: EstimateKey) => string; errors: Partial<Record<string, string>> }) {
  return (
    <div className="grid gap-4 md:grid-cols-2">
      {ROWS.map(([label, low, high]) => (
        <div key={label} className="grid grid-cols-2 gap-3">
          <Field label={`${label}: desde`} htmlFor={low} error={errors[low]}>
            <Input id={low} name={low} type="number" inputMode="numeric" min={5} max={240} step={1} required defaultValue={value(low)} error={errors[low]} />
          </Field>
          <Field label={`${label}: hasta`} htmlFor={high} error={errors[high]}>
            <Input id={high} name={high} type="number" inputMode="numeric" min={5} max={240} step={1} required defaultValue={value(high)} error={errors[high]} />
          </Field>
        </div>
      ))}
    </div>
  );
}
