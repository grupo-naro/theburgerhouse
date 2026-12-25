import { describe, expect, it } from "vitest";
import { DEFAULT_ON_THE_WAY_MESSAGE, onTheWayHref } from "./notify";

const DEFAULT_TEXT =
  "TU PEDIDO ESTÁ EN CAMINO🛵\n" +
  "Por favor esperar atentx al delivery, te lo agradecemos, que lo disfrutes y no olvides etiquetarnos en instagram*🍔🍟\n" +
  "Theburgerhouse_828📲";

describe("onTheWayHref", () => {
  it("the factory message is the store's text, exactly (line breaks included)", () => {
    expect(DEFAULT_ON_THE_WAY_MESSAGE).toBe(DEFAULT_TEXT);
  });

  it("opens WhatsApp to the customer's digits with the factory message when none is given", () => {
    expect(onTheWayHref("+54 9 11 5555-1234")).toBe(`https://wa.me/5491155551234?text=${encodeURIComponent(DEFAULT_TEXT)}`);
  });

  it("uses the saved message, line breaks and emojis encoded into the link", () => {
    const href = onTheWayHref("+54 9 11 5555-1234", "Ya sale 🛵\nGracias");
    expect(href).toBe("https://wa.me/5491155551234?text=Ya%20sale%20%F0%9F%9B%B5%0AGracias");
  });

  it("a blank saved message falls back to the factory one", () => {
    expect(onTheWayHref("+54 9 11 5555-1234", "   ")).toBe(`https://wa.me/5491155551234?text=${encodeURIComponent(DEFAULT_TEXT)}`);
  });

  it("is null without a usable number", () => {
    expect(onTheWayHref(null)).toBeNull();
    expect(onTheWayHref("")).toBeNull();
    expect(onTheWayHref("123")).toBeNull();
  });
});
