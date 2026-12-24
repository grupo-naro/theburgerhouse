import { describe, expect, it } from "vitest";
import { estimateFor } from "./estimate";

describe("estimateFor", () => {
  it("is exactly the range set in Ajustes", () => {
    expect(estimateFor({ low: 55, high: 65 }, 0)).toEqual({ low: 55, high: 65, delayed: false });
  });
  it("an active Demora adds its minutes and flags the delay", () => {
    expect(estimateFor({ low: 40, high: 50 }, 15)).toEqual({ low: 55, high: 65, delayed: true });
  });
});
