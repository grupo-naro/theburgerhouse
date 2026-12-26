import { sql } from "drizzle-orm";
import * as s from "@/db/schema";

/**
 * SQL twin of `storeShare` (src/domain/cash-due.ts): the cash part of an order (its total minus a split payment's
 * transferred part) minus the envío (the cadet's), never negative. Every SQL sum of "what the cadet owes the store" uses it.
 */
export const storeShareSql = sql`greatest(${s.orders.total} - coalesce(${s.orders.transferAmount}, 0) - ${s.orders.deliveryFee}, 0)`;
