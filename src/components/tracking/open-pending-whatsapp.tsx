"use client";

import { useEffect } from "react";
import { takePendingWhatsapp } from "@/lib/checkout/pending-whatsapp";

/** Right after checkout: sends the customer to the store's WhatsApp with the order written out (once). */
export function OpenPendingWhatsapp({ token }: { token: string }) {
  useEffect(() => {
    const link = takePendingWhatsapp(window.sessionStorage, token);
    if (link) window.location.assign(link);
  }, [token]);
  return null;
}
