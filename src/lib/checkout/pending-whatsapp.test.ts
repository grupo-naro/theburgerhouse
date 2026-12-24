import { describe, expect, it } from "vitest";
import { savePendingWhatsapp, takePendingWhatsapp } from "./pending-whatsapp";

function memory(): Storage {
  const m = new Map<string, string>();
  return {
    get length() { return m.size; },
    clear: () => m.clear(),
    getItem: (k) => m.get(k) ?? null,
    key: (i) => [...m.keys()][i] ?? null,
    removeItem: (k) => void m.delete(k),
    setItem: (k, v) => void m.set(k, v),
  };
}

describe("pending WhatsApp after checkout", () => {
  it("is taken once, for that order only", () => {
    const s = memory();
    savePendingWhatsapp(s, "tok1", "https://wa.me/1?text=a");
    expect(takePendingWhatsapp(s, "other")).toBeNull();
    expect(takePendingWhatsapp(s, "tok1")).toBe("https://wa.me/1?text=a");
    expect(takePendingWhatsapp(s, "tok1")).toBeNull(); // coming back from WhatsApp does not reopen it
  });

  it("only hands out wa.me links", () => {
    const s = memory();
    s.setItem("bh_whatsapp_tok1", "https://evil.example");
    expect(takePendingWhatsapp(s, "tok1")).toBeNull();
  });

  it("survives a storage that throws", () => {
    const broken = { ...memory(), getItem: () => { throw new Error("blocked"); }, setItem: () => { throw new Error("blocked"); } } as Storage;
    expect(() => savePendingWhatsapp(broken, "t", "https://wa.me/1")).not.toThrow();
    expect(takePendingWhatsapp(broken, "t")).toBeNull();
  });
});
