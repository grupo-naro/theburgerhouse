import { sql, type SQL } from "drizzle-orm";
import { DEFAULT_BUSINESS_DAY_CUTOFF } from "@/db/order-number";
import { minutes, morningLength, type ShiftClock, type ShiftScope } from "./shift";

/** SQL twin of `shiftOf` for the order alias `o`: true when the order belongs to the morning shift. */
export function isMorningSql(c: ShiftClock): SQL {
  const local = sql`(EXTRACT(HOUR FROM o.created_at AT TIME ZONE 'America/Argentina/Buenos_Aires') * 60 + EXTRACT(MINUTE FROM o.created_at AT TIME ZONE 'America/Argentina/Buenos_Aires'))`;
  const cutoff = minutes(c.cutoff, DEFAULT_BUSINESS_DAY_CUTOFF);
  return sql`(((${local})::int - ${cutoff}::int + 1440) % 1440) < ${morningLength(c)}::int`;
}

/** The condition a shift filter adds to a query (TRUE for both shifts). */
export function shiftSql(scope: ShiftScope | undefined): SQL {
  if (!scope || scope.shift === null) return sql`TRUE`;
  return scope.shift === "manana" ? isMorningSql(scope) : sql`NOT ${isMorningSql(scope)}`;
}
