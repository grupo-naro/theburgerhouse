import { describe, expect, it } from "vitest";
import { parseHistoryFilters } from "./filters";

const TODAY = "2026-12-29";

describe("parseHistoryFilters", () => {
  it("defaults to today, both shifts, every channel, no search", () => {
    expect(parseHistoryFilters({}, TODAY)).toEqual({ from: TODAY, to: TODAY, shift: null, channel: null, q: "" });
  });

  it("keeps a valid range, shift, channel and trimmed search", () => {
    expect(parseHistoryFilters({ desde: "2026-12-01", hasta: "2026-12-10", t: "tarde", canal: "envio", q: "  Ana " }, TODAY)).toEqual({
      from: "2026-12-01",
      to: "2026-12-10",
      shift: "tarde",
      channel: "envio",
      q: "Ana",
    });
  });

  it("falls back to today for a reversed, invalid or too long range", () => {
    for (const sp of [
      { desde: "2026-12-10", hasta: "2026-12-01" },
      { desde: "2026-02-30", hasta: "2026-03-01" },
      { desde: "2026-01-01", hasta: "2026-12-01" },
      { desde: "2026-12-01" },
    ]) {
      const f = parseHistoryFilters(sp, TODAY);
      expect([f.from, f.to]).toEqual([TODAY, TODAY]);
    }
  });

  it("accepts 92 days, ignores unknown shift and channel values, and caps the search at 60 characters", () => {
    expect(parseHistoryFilters({ desde: "2026-09-29", hasta: "2026-12-29" }, TODAY).from).toBe("2026-09-29");
    const f = parseHistoryFilters({ t: "noche", canal: "x", q: "a".repeat(80) }, TODAY);
    expect(f.shift).toBeNull();
    expect(f.channel).toBeNull();
    expect(f.q).toHaveLength(60);
  });
});
