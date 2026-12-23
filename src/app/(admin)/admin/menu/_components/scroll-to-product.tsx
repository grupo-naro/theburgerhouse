"use client";

import { useEffect } from "react";

/**
 * Back from editing a product: bring that product (row on desktop, card on a phone — whichever is visible) to the
 * middle of the screen and outline it for a moment, so a long menu can be edited one product after another.
 */
export function ScrollToProduct({ id }: { id: number }) {
  useEffect(() => {
    const el = [...document.querySelectorAll<HTMLElement>(`[data-product-id="${id}"]`)].find((e) => e.offsetParent !== null);
    if (!el) return;
    el.scrollIntoView({ block: "center" });
    el.classList.add("outline", "outline-2", "outline-brand-600", "-outline-offset-2");
    const t = window.setTimeout(() => el.classList.remove("outline", "outline-2", "outline-brand-600", "-outline-offset-2"), 2500);
    return () => window.clearTimeout(t);
  }, [id]);
  return null;
}
