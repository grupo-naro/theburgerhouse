/** Minutes. */
export type Range = { low: number; high: number };
export type Estimate = Range & { delayed: boolean };

/**
 * What the customer is told: the range the owner set in Ajustes, never computed. The only thing that moves it is
 * an active Demora (staff pressed it on purpose): its minutes are added and the wait is flagged as longer than usual.
 */
export function estimateFor(range: Range, manualExtraMinutes: number): Estimate {
  const extra = Math.max(0, manualExtraMinutes);
  return { low: range.low + extra, high: range.high + extra, delayed: extra > 0 };
}
