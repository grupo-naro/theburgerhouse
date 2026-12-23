import { formatARS } from "@/domain/money";

/**
 * The envío line of a delivery order on the despacho cards (read-only). New orders leave it undecided: the envío is
 * arranged outside the system ("aparte, según la zona"); older orders show the amount they were approved with.
 */
export function feeLabel(fee: number, feeSet: boolean): string {
  if (!feeSet) return "Envío: aparte, según la zona";
  return fee === 0 ? "Envío: sin cargo" : `Envío: ${formatARS(fee)}`;
}

export function DeliveryFeeLabel({ fee, feeSet }: { fee: number; feeSet: boolean }) {
  return (
    <p data-testid="delivery-fee-readonly" className="mt-2 text-base font-bold text-ink">
      {feeLabel(fee, feeSet)}
    </p>
  );
}
