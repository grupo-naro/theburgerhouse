const text = (fd: FormData, key: string): string => {
  const v = fd.get(key);
  return typeof v === "string" ? v : "";
};

const num = (fd: FormData, key: string): number => {
  const v = text(fd, key).trim();
  return v === "" ? Number.NaN : Number(v);
};

export function settingsFromForm(fd: FormData) {
  return {
    storeName: text(fd, "storeName"),
    storeAddress: text(fd, "storeAddress"),
    storePhone: text(fd, "storePhone"),
    whatsapp: text(fd, "whatsapp"),
    bankAlias: text(fd, "bankAlias"),
    bankCbu: text(fd, "bankCbu"),
    acceptingOrders: fd.has("acceptingOrders"),
    openingHoursText: text(fd, "openingHoursText"),
    closedMessage: text(fd, "closedMessage"),
    instagram: text(fd, "instagram"),
    businessDayCutoff: text(fd, "businessDayCutoff"),
    shiftChange: text(fd, "shiftChange"),
    estimateTakeawayLow: num(fd, "estimateTakeawayLow"),
    estimateTakeawayHigh: num(fd, "estimateTakeawayHigh"),
    estimateDeliveryLow: num(fd, "estimateDeliveryLow"),
    estimateDeliveryHigh: num(fd, "estimateDeliveryHigh"),
  };
}

/** The encargado's estimate card: only the four minutes. */
export function estimatesFromForm(fd: FormData) {
  return {
    estimateTakeawayLow: num(fd, "estimateTakeawayLow"),
    estimateTakeawayHigh: num(fd, "estimateTakeawayHigh"),
    estimateDeliveryLow: num(fd, "estimateDeliveryLow"),
    estimateDeliveryHigh: num(fd, "estimateDeliveryHigh"),
  };
}

/** The «Avisar que salió» card: only the message. */
export function onTheWayMessageFromForm(fd: FormData) {
  return { onTheWayMessage: text(fd, "onTheWayMessage") };
}
