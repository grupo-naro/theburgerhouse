import { z } from "@/lib/zod";
import { idempotencyKeySchema, text, unitSchema } from "./schemas";
import { dropStrayAmount, transferAmountSchema, withSplitAmount } from "./split-payment";

/**
 * Counter-sale input contracts. Objects are NOT strict: unknown keys (a forged `total`,
 * `status`, `price`, `userId`...) are STRIPPED. Two layers:
 *  - `counterClientSchema`: what the browser may send. The Server Action parses with THIS, so a
 *    client-supplied `userId`/`stationId` can never survive.
 *  - `counterOrderSchema`: the core's input, adding the trusted `userId`/`stationId` that the
 *    Action fills from the verified session.
 */

const INT4_MAX = 2_147_483_647;

/** The cashier's wording when the name is missing (same as the POS button). */
export const NAME_REQUIRED = "Escribí el nombre del cliente";

export const PAGER_MIN = 1;
export const PAGER_MAX = 999;

const counterShape = {
  idempotencyKey: idempotencyKeySchema,
  units: z.array(unitSchema, { error: "El pedido está vacío" }).min(1, "El pedido está vacío").max(100, "El pedido es demasiado grande"),
  /** "split" = part transfer (`transferAmount`, verified by the cashier) + the rest in cash; stored as cash + transferAmount. */
  paymentMethod: z.enum(["cash", "transfer", "split"], { error: "Elegí un medio de pago" }),
  transferAmount: transferAmountSchema.optional(),
  pagerNumber: z
    .number({ error: "Ingresá el número de llamador" })
    .int("Ingresá el número de llamador")
    .min(PAGER_MIN, "El llamador va de 1 a 999")
    .max(PAGER_MAX, "El llamador va de 1 a 999"),
  /** Required: the counter calls the customer by name (Llamadores shows it next to the pager). */
  customerName: z
    .string({ error: NAME_REQUIRED })
    .pipe(text(0, 80))
    .refine((n) => n !== "", NAME_REQUIRED),
};

export const counterClientSchema = z.object(counterShape).superRefine(withSplitAmount).transform(dropStrayAmount);

const trustedId = z.number().int().positive().max(INT4_MAX);

export const counterOrderSchema = z
  .object({ ...counterShape, userId: trustedId, stationId: trustedId.nullable() })
  .superRefine(withSplitAmount)
  .transform(dropStrayAmount);

export type CounterClientInput = z.input<typeof counterClientSchema>;
export type CounterOrderInput = z.output<typeof counterOrderSchema>;
