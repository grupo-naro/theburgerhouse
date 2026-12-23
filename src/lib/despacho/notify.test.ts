import { describe, expect, it } from "vitest";
import { ON_THE_WAY_MESSAGE, onTheWayHref } from "./notify";

describe("onTheWayHref", () => {
  it("opens WhatsApp to the customer's digits with the on-the-way message", () => {
    expect(ON_THE_WAY_MESSAGE).toBe("Tu pedido de The Burger House ya salió y va en camino 🛵");
    expect(onTheWayHref("+54 9 11 5555-1234")).toBe(`https://wa.me/5491155551234?text=${encodeURIComponent(ON_THE_WAY_MESSAGE)}`);
  });

  it("is null without a usable number", () => {
    expect(onTheWayHref(null)).toBeNull();
    expect(onTheWayHref("")).toBeNull();
    expect(onTheWayHref("123")).toBeNull();
  });
});
