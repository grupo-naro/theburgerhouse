import { cashDue, cashPortion, cashToStore } from "@/domain/cash-due";
import { groupByCategory, type ItemCategory } from "@/domain/category-groups";
import { formatARS } from "@/domain/money";

export type PrintBlock =
  | { type: "text"; text: string; bold?: boolean; size?: 1 | 2; align?: "left" | "center" }
  | { type: "divider" }
  /** The brand logo, centered. The AGENT owns the bitmap (it knows the paper width); it falls back to text. */
  | { type: "logo" }
  | { type: "cut" };
export type PrintDocument = { blocks: PrintBlock[] };

export type PrintableModifier = {
  name: string;
  kitchenLabel: string;
  kind: "remove" | "add" | "swap";
  priceDelta: number;
};
export type PrintableItem = {
  name: string;
  unitPrice: number;
  note: string | null;
  modifiers: PrintableModifier[];
  /** Sequence number of the add-on this unit belongs to; null = part of the original order. */
  addonSeq: number | null;
  /** A combo's contents at sale time (absent = plain product). */
  comboItems?: { name: string; quantity: number }[];
  /** Menu category, read live: the comanda groups the units under it (absent/null = untitled, last). */
  category?: ItemCategory | null;
};
export type PrintableOrder = {
  number: number;
  channel: "web" | "counter";
  fulfillment: "delivery" | "takeaway";
  createdAt: Date;
  customerName: string | null;
  whatsapp: string | null;
  address: string | null;
  crossStreets: string | null;
  addressNotes: string | null;
  pagerNumber: number | null;
  paymentMethod: "cash" | "transfer";
  paymentStatus: "pending" | "paid";
  /** Split payment: the part of a cash order already transferred (null/absent = a plain order). */
  transferAmount?: number | null;
  subtotal: number;
  deliveryFee: number;
  /** False = the envío is arranged outside the system (every delivery order since 2026-12); true = approved with one. */
  deliveryFeeSet: boolean;
  total: number;
  items: PrintableItem[]; // ONE entry per physical unit (2 burgers = 2 items)
};

const TIME_ZONE = "America/Argentina/Buenos_Aires";
const timeFormat = new Intl.DateTimeFormat("es-AR", {
  timeZone: TIME_ZONE,
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
});
const dateFormat = new Intl.DateTimeFormat("es-AR", {
  timeZone: TIME_ZONE,
  day: "2-digit",
  month: "2-digit",
  year: "numeric",
});

const DIVIDER: PrintBlock = { type: "divider" };
const CUT: PrintBlock = { type: "cut" };
const LOGO: PrintBlock = { type: "logo" };

export const BRAND_NAME = "THE BURGER HOUSE 828";
export const THANKS_LINE = "GRACIAS POR TU COMPRA";

function text(
  value: string,
  opts: { bold?: boolean; size?: 1 | 2; align?: "left" | "center" } = {},
): PrintBlock {
  return { type: "text", text: value, ...opts };
}

const big = (value: string) => text(value, { bold: true, size: 2, align: "center" });

function pagerBlocks(order: PrintableOrder): PrintBlock[] {
  return order.pagerNumber != null ? [big(`LLAMADOR ${order.pagerNumber}`)] : [];
}

function serviceType(order: PrintableOrder): string {
  if (order.channel === "counter") return "MOSTRADOR";
  return order.fulfillment === "delivery" ? "DELIVERY" : "RETIRO";
}

/** " (ADICIONAL n)" for a unit that came in a confirmed add-on; "" for the original order. */
function addonSuffix(item: PrintableItem): string {
  return item.addonSeq != null ? ` (ADICIONAL ${item.addonSeq})` : "";
}

/**
 * One numbered entry per physical unit with its kitchen labels and note (no prices). With `markAddons` (full-order
 * comandas) each add-on unit is tagged "(ADICIONAL n)" so a re-sent comanda does not make the kitchen cook it twice.
 */
function kitchenItemBlocks(order: PrintableOrder, opts: { markAddons: boolean }): PrintBlock[] {
  // Grouped under the category title (as the kitchen read it in the old system), numbered in the printed order.
  const groups = groupByCategory(order.items);
  const ordered = groups.flatMap((g) => g.items);
  const firstOf = new Map(groups.flatMap((g) => (g.category ? [[g.items[0], g.category.name] as const] : [])));
  return ordered.flatMap((item, i): PrintBlock[] => [
    ...(firstOf.has(item) ? [text(firstOf.get(item)!.toUpperCase(), { bold: true, size: 1, align: "left" })] : []),
    text(`${i + 1}) ${item.name.toUpperCase()}${opts.markAddons ? addonSuffix(item) : ""}`, { bold: true, size: 1, align: "left" }),
    // A combo: what to prepare (ASCII hyphen: the printer code pages have no middle dot).
    ...(item.comboItems ?? []).map((c) => text(`   - ${c.quantity}x ${c.name.toUpperCase()}`, { bold: true, size: 1, align: "left" })),
    ...item.modifiers.map((m) =>
      text(`   ${m.kitchenLabel.toUpperCase()}`, { bold: true, size: 2, align: "left" }),
    ),
    ...(item.note
      ? [text(`   NOTA: ${item.note.toUpperCase()}`, { bold: true, size: 1, align: "left" })]
      : []),
  ]);
}

/**
 * Add-on kitchen comanda: `order.items` must hold ONLY that add-on's units (loadPrintableOrder with `addonId`); no prices.
 * `addonSeq` is not a printable block: it rides in the job payload so a failed ticket is matched only with the
 * reprint of the SAME add-on (SAME_KIND in caja-queries.ts); the agent ignores unknown keys.
 */
export function renderAdditionalTicket(order: PrintableOrder, addon: { seq: number }): PrintDocument & { addonSeq: number } {
  return {
    addonSeq: addon.seq,
    blocks: [
      big(`ADICIONAL ${addon.seq} al #${order.number}`),
      big(serviceType(order)),
      ...pagerBlocks(order),
      text(timeFormat.format(order.createdAt), { size: 1, align: "center" }),
      DIVIDER,
      ...kitchenItemBlocks(order, { markAddons: false }),
      DIVIDER,
      CUT,
    ],
  };
}

/**
 * Kitchen comanda: number, service type (+ llamador), time and every physical unit with its kitchen labels and note. Only on an explicit reprint ("Ticket cocina"); approvals and counter sales print the customer ticket, which goes through the kitchen.
 */
export function renderKitchenTicket(order: PrintableOrder): PrintDocument {
  const items = kitchenItemBlocks(order, { markAddons: true });

  return {
    blocks: [
      big(`PEDIDO #${order.number}`),
      big(serviceType(order)),
      ...pagerBlocks(order),
      text(timeFormat.format(order.createdAt), { size: 1, align: "center" }),
      DIVIDER,
      ...items,
      DIVIDER,
      CUT,
    ],
  };
}

function signedARS(delta: number): string {
  return `${delta < 0 ? "-" : "+"}${formatARS(Math.abs(delta))}`;
}

function isSplit(order: PrintableOrder): order is PrintableOrder & { transferAmount: number } {
  return order.paymentMethod === "cash" && order.transferAmount != null;
}

/** The payment line(s): one for a plain order, three for a split one (each part with its own state). */
function paymentBlocks(order: PrintableOrder): PrintBlock[] {
  if (!isSplit(order)) return [text(paymentLine(order))];
  const cashState = order.paymentStatus === "paid" ? "pagado" : "pendiente de cobro";
  return [
    text("Pago dividido:"),
    text(`  Transferencia: ${formatARS(order.transferAmount)} (pagado)`),
    text(`  Efectivo: ${formatARS(cashPortion(order))} (${cashState})`),
  ];
}

function paymentLine(order: PrintableOrder): string {
  const method = order.paymentMethod === "cash" ? "Efectivo" : "Transferencia";
  const pending = order.paymentMethod === "cash" ? "pendiente de cobro" : "pendiente de verificación";
  return `Pago: ${method} (${order.paymentStatus === "paid" ? "pagado" : pending})`;
}

function customerBlocks(order: PrintableOrder): PrintBlock[] {
  const lines: [string, string | null][] = [
    ["Cliente", order.customerName],
    ["WhatsApp", order.whatsapp],
  ];
  if (order.fulfillment === "delivery") {
    lines.push(
      ["Dirección", order.address],
      ["Entre calles", order.crossStreets],
      ["Aclaraciones", order.addressNotes],
    );
  }
  return [
    ...lines.flatMap(([label, value]) => (value ? [text(`${label}: ${value}`)] : [])),
    ...pagerBlocks(order),
    ...(order.channel === "web" && order.fulfillment === "takeaway"
      ? [text("Retira en el local")]
      : []),
  ];
}

/** Priced lines of the customer and delivery tickets. A combo prints as its own line only (the kitchen ticket lists its contents). */
function priceItems(order: PrintableOrder): PrintBlock[] {
  return order.items.flatMap((item): PrintBlock[] => [
    text(`${item.name}${addonSuffix(item)}  ${formatARS(item.unitPrice)}`, { align: "left" }),
    ...item.modifiers.map((m) =>
      text(`   ${m.name}${m.priceDelta !== 0 ? `  (${signedARS(m.priceDelta)})` : ""}`),
    ),
    ...(item.note ? [text(`   Nota: ${item.note}`)] : []),
  ]);
}

function envioLine(order: PrintableOrder): string {
  if (!order.deliveryFeeSet) return "Envío: a confirmar según la zona";
  return order.deliveryFee > 0 ? `Envío: ${formatARS(order.deliveryFee)}` : "Envío: sin cargo";
}

/** The cadet's reminder when the envío is arranged outside the system. */
export const ENVIO_APART_LINE = "Envío: aparte, según la zona";

function totalsBlocks(order: PrintableOrder): PrintBlock[] {
  return [
    text(`Subtotal: ${formatARS(order.subtotal)}`),
    ...(order.fulfillment === "delivery" ? [text(envioLine(order))] : []),
    text(`TOTAL: ${formatARS(order.total)}`, { bold: true, size: 2 }),
  ];
}

/** Marks a delivery ticket re-printed after an add-on was confirmed. */
export type DeliveryTicketOptions = { updated?: { addonSeqs: number[] } };

/** ASCII hyphen on purpose: the printer code pages (cp858/cp437/cp850) have no en dash. */
function updatedBlocks(opts: DeliveryTicketOptions): PrintBlock[] {
  if (!opts.updated) return [];
  const seqs = [...opts.updated.addonSeqs].sort((a, b) => a - b);
  const includes = seqs.length ? ` (incluye ADICIONAL ${seqs.join(", ")})` : "";
  return [text(`TICKET ACTUALIZADO - reemplaza al anterior${includes}`, { bold: true, align: "center" })];
}

/**
 * Delivery (dispatch) ticket: the one that travels with the order. Address, phone, payment, items; no
 * logo, no thanks. What the cadet collects in cash is spelled out (`cashDue`): "Efectivo: cobrar $X" for a cash order (the
 * whole total, or only the cash part of a split payment, under a "Pagó por transferencia" line),
 * "Cobrar envío: $X (efectivo o transferencia)" for a transfer one (the transfer covered the products; the customer pays the envío to the cadet either way), then what the cadet hands in
 * to the store ("Rendir al local": the products of a cash order, $0 for a transfer: the envío is the cadet's). With `updated`
 * (re-printed after an add-on) it says so right under the header, so the cadet discards the older paper.
 */
export function renderDeliveryTicket(order: PrintableOrder, opts: DeliveryTicketOptions = {}): PrintDocument {
  const due = cashDue(order);
  const collect = order.paymentMethod === "cash" && due > 0;
  return {
    blocks: [
      big(`PEDIDO #${order.number}`),
      big(serviceType(order)),
      ...updatedBlocks(opts),
      ...pagerBlocks(order),
      text(timeFormat.format(order.createdAt), { size: 1, align: "center" }),
      DIVIDER,
      ...customerBlocks(order),
      DIVIDER,
      ...priceItems(order),
      DIVIDER,
      ...totalsBlocks(order),
      ...(collect && isSplit(order) ? [text(`Pagó por transferencia: ${formatARS(order.transferAmount)}`)] : []),
      ...(collect ? [text(`Efectivo: cobrar ${formatARS(due)}`, { bold: true })] : paymentBlocks(order)),
      ...(!collect && due > 0 ? [text(`Cobrar envío: ${formatARS(due)} (efectivo o transferencia)`, { bold: true })] : []),
      // An order approved with an envío: it is the cadet's, only the products of a cash order come back to the store.
      ...(due > 0 && order.deliveryFee > 0 ? [text(`Rendir al local: ${formatARS(cashToStore(order))}`, { bold: true })] : []),
      // Today the envío is arranged outside the system: remind the cadet to collect it apart.
      ...(order.deliveryFeeSet ? [] : [text(ENVIO_APART_LINE, { bold: true })]),
      CUT,
    ],
  };
}

export function renderCustomerTicket(order: PrintableOrder): PrintDocument {
  return {
    blocks: [
      LOGO,
      text(BRAND_NAME, { bold: true, align: "center" }),
      text(`PEDIDO #${order.number}`, { bold: true, align: "center" }),
      text(`${dateFormat.format(order.createdAt)} ${timeFormat.format(order.createdAt)}`, {
        align: "center",
      }),
      DIVIDER,
      ...customerBlocks(order),
      DIVIDER,
      ...priceItems(order),
      DIVIDER,
      ...totalsBlocks(order),
      ...paymentBlocks(order),
      DIVIDER,
      text(THANKS_LINE, { bold: true, align: "center" }),
      CUT,
    ],
  };
}
