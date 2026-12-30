import { describe, expect, it } from "vitest";
import { parseShift, shiftOf } from "./shift";

const m = (hhmm: string) => Number(hhmm.slice(0, 2)) * 60 + Number(hhmm.slice(3));

describe("shiftOf (cutoff 06:00, change 17:00)", () => {
  it("morning from the cutoff until the change, evening from the change until the next cutoff", () => {
    expect(shiftOf(m("06:00"), "06:00", "17:00")).toBe("manana");
    expect(shiftOf(m("10:30"), "06:00", "17:00")).toBe("manana");
    expect(shiftOf(m("16:59"), "06:00", "17:00")).toBe("manana");
    expect(shiftOf(m("17:00"), "06:00", "17:00")).toBe("tarde");
    expect(shiftOf(m("23:30"), "06:00", "17:00")).toBe("tarde");
    expect(shiftOf(m("00:30"), "06:00", "17:00")).toBe("tarde"); // after midnight: still the evening of that business day
    expect(shiftOf(m("05:59"), "06:00", "17:00")).toBe("tarde");
  });
  it("works with a change past midnight too", () => {
    expect(shiftOf(m("23:00"), "06:00", "01:00")).toBe("manana");
    expect(shiftOf(m("02:00"), "06:00", "01:00")).toBe("tarde");
  });
});

describe("parseShift", () => {
  it("manana / tarde, anything else is every shift (null)", () => {
    expect(parseShift("manana")).toBe("manana");
    expect(parseShift("tarde")).toBe("tarde");
    expect(parseShift(undefined)).toBeNull();
    expect(parseShift("noche")).toBeNull();
  });
});
