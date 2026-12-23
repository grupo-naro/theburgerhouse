import { describe, expect, it } from "vitest";
import { pattiesBreakdownText, pattiesTotalText } from "./patties-copy";

describe("patties copy", () => {
  it("total, singular and plural with thousands separator", () => {
    expect(pattiesTotalText(1)).toBe("1 medallón");
    expect(pattiesTotalText(0)).toBe("0 medallones");
    expect(pattiesTotalText(1284)).toBe("1.284 medallones");
  });
  it("breakdown omits empty levels; all empty says so", () => {
    expect(pattiesBreakdownText({ 1: 412, 2: 301, 3: 90 })).toBe("Simple: 412 u · Doble: 301 u · Triple: 90 u");
    expect(pattiesBreakdownText({ 1: 5, 2: 0, 3: 1 })).toBe("Simple: 5 u · Triple: 1 u");
    expect(pattiesBreakdownText({})).toBe("Sin hamburguesas en este período");
    expect(pattiesBreakdownText({ 1: 0, 2: 0 })).toBe("Sin hamburguesas en este período");
  });
  it("up to 10 patties: cuádruple, quíntuple, then the number, in order", () => {
    expect(pattiesBreakdownText({ 10: 1, 4: 2, 5: 3, 6: 4, 1: 1 })).toBe(
      "Simple: 1 u · Cuádruple: 2 u · Quíntuple: 3 u · 6 medallones: 4 u · 10 medallones: 1 u",
    );
  });
});
