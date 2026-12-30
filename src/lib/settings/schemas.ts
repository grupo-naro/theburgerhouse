import { z } from "@/lib/zod";
import { ON_THE_WAY_MESSAGE_MAX } from "./on-the-way-message";

const phone = z
  .string()
  .max(30, "Máximo 30 caracteres")
  .transform((v) => v.trim().replace(/\s+/g, " "))
  .pipe(z.string().regex(/^[0-9 +\-()]*$/, "Solo números, espacios, + - y paréntesis"));

const text = (max: number) => z.string().trim().max(max, `Máximo ${max} caracteres`);

/** A pasted "@user" or profile link becomes the bare user. */
const instagram = z
  .string()
  .max(200, "Máximo 30 caracteres")
  .transform((v) =>
    v
      .trim()
      .replace(/^(https?:\/\/)?(www\.)?instagram\.com\//i, "")
      .replace(/^@/, "")
      .replace(/\/$/, ""),
  )
  .pipe(z.string().regex(/^[A-Za-z0-9._]{0,30}$/, "Solo letras, números, punto y guion bajo (máximo 30)"));

/** Minutes of the wait the customer is told (Ajustes). Bounds match ESTIMATE_MIN / ESTIMATE_MAX in ./index (not imported: that module reads the DB). */
const estimateMinutes = z
  .number("Ingresá los minutos")
  .int("Ingresá minutos enteros")
  .min(5, "Mínimo 5 minutos")
  .max(240, "Máximo 240 minutos");

type EstimateValues = Record<"estimateTakeawayLow" | "estimateTakeawayHigh" | "estimateDeliveryLow" | "estimateDeliveryHigh", number>;

/** «hasta» must be greater than «desde», for retiro and delivery. Shared by Ajustes and the encargado's estimate card. */
function checkEstimateRanges(v: EstimateValues, ctx: z.RefinementCtx) {
  for (const [low, high] of [["estimateTakeawayLow", "estimateTakeawayHigh"], ["estimateDeliveryLow", "estimateDeliveryHigh"]] as const) {
    if (v[high] <= v[low]) ctx.addIssue({ code: "custom", path: [high], message: "Tiene que ser mayor que el «desde»" });
  }
}

/** Only the four estimate minutes (the encargado's card in Ajustes). Unknown keys are dropped. */
export const estimatesInputSchema = z
  .object({
    estimateTakeawayLow: estimateMinutes,
    estimateTakeawayHigh: estimateMinutes,
    estimateDeliveryLow: estimateMinutes,
    estimateDeliveryHigh: estimateMinutes,
  })
  .superRefine(checkEstimateRanges);

export const settingsInputSchema = z.object({
  storeName: z.string().trim().min(1, "Ingresá el nombre del local").max(80, "Máximo 80 caracteres"),
  storeAddress: text(200),
  storePhone: phone,
  whatsapp: phone,
  bankAlias: z
    .string()
    .trim()
    .max(40, "Máximo 40 caracteres")
    .regex(/^[A-Za-z0-9._-]*$/, "Solo letras, números, punto, guion y guion bajo"),
  bankCbu: z
    .string()
    .trim()
    .regex(/^(\d{22})?$/, "El CBU/CVU tiene 22 dígitos, sin espacios"),
  acceptingOrders: z.boolean(),
  openingHoursText: text(500),
  /** Blank = the default message. */
  closedMessage: text(300),
  instagram,
  businessDayCutoff: z
    .string()
    .trim()
    .regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Ingresá una hora entre 00:00 y 23:59 (ej. 06:00)"),
  shiftChange: z
    .string()
    .trim()
    .regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Ingresá una hora entre 00:00 y 23:59 (ej. 17:00)"),
  estimateTakeawayLow: estimateMinutes,
  estimateTakeawayHigh: estimateMinutes,
  estimateDeliveryLow: estimateMinutes,
  estimateDeliveryHigh: estimateMinutes,
}).superRefine((v, ctx) => {
  checkEstimateRanges(v, ctx);
  // Both shifts need some time: the change cannot be the moment the business day starts.
  if (v.shiftChange === v.businessDayCutoff) ctx.addIssue({ code: "custom", path: ["shiftChange"], message: "Tiene que ser distinto del cierre del día" });
});

export type SettingsInput = z.input<typeof settingsInputSchema>;

/** The «Avisar que salió» WhatsApp text (admin and encargado card). Blank = the factory text. Unknown keys are dropped. */
export const onTheWayMessageInputSchema = z.object({
  // A browser textarea sends \r\n: stored as \n so the WhatsApp text and the next edit see plain line breaks.
  onTheWayMessage: z.string().transform((v) => v.replace(/\r\n?/g, "\n")).pipe(text(ON_THE_WAY_MESSAGE_MAX)),
});
