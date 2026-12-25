/**
 * What «Avisar que salió» sends the customer by WhatsApp when nobody changed it in Ajustes (or left it blank).
 * The store's own text, exact: line breaks, "atentx", the lone asterisk and the emojis are intended. Client-safe.
 */
export const DEFAULT_ON_THE_WAY_MESSAGE =
  "TU PEDIDO ESTÁ EN CAMINO🛵\n" +
  "Por favor esperar atentx al delivery, te lo agradecemos, que lo disfrutes y no olvides etiquetarnos en instagram*🍔🍟\n" +
  "Theburgerhouse_828📲";

/** Longest message Ajustes accepts (a WhatsApp link stays well under URL limits). */
export const ON_THE_WAY_MESSAGE_MAX = 500;
