import { describe, expect, it } from "vitest";
import { board, order } from "./fixtures";
import { filterBoard, matchesOrder } from "./search";

describe("matchesOrder", () => {
  const o = { number: 30, customerName: "José Pérez", deliveryName: "Marta Gómez" };

  it("a number (with or without #, with spaces) matches that exact order only", () => {
    expect(matchesOrder(o, "30")).toBe(true);
    expect(matchesOrder(o, "#30")).toBe(true);
    expect(matchesOrder(o, " 30 ")).toBe(true);
    expect(matchesOrder(o, "3")).toBe(false);
    expect(matchesOrder(o, "300")).toBe(false);
  });
  it("a number never matches a name that contains it", () => {
    expect(matchesOrder({ number: 1, customerName: "Local 30", deliveryName: null }, "30")).toBe(false);
  });
  it("a name matches by substring, ignoring case and accents", () => {
    expect(matchesOrder(o, "jose")).toBe(true);
    expect(matchesOrder(o, "PÉREZ")).toBe(true);
    expect(matchesOrder(o, "marta")).toBe(true); // who receives the delivery
    expect(matchesOrder(o, "juan")).toBe(false);
    expect(matchesOrder({ number: 2, customerName: null }, "juan")).toBe(false);
  });
  it("a blank query matches everything", () => {
    expect(matchesOrder(o, "")).toBe(true);
    expect(matchesOrder(o, "   ")).toBe(true);
  });
});

describe("filterBoard", () => {
  const b = board({
    preparing: [order({ id: 1, customerName: "Ana" }), order({ id: 2, customerName: "Juan" })],
    ready: { delivery: [order({ id: 3, customerName: "Juana" })], takeaway: [order({ id: 4, customerName: "Pedro" })] },
    pickup: [order({ id: 5, customerName: "Juan Carlos" })],
    enRoute: [
      { cadet: { id: 1, name: "Cris" }, orders: [order({ id: 6, customerName: "Ana" })], cashPending: 0, cashToStore: 0 },
      { cadet: { id: 2, name: "Leo" }, orders: [order({ id: 7, customerName: "Juan" }), order({ id: 8, customerName: "Eva" })], cashPending: 0, cashToStore: 0 },
    ],
  });

  it("keeps only the matching orders in every lane and drops cadet groups left empty", () => {
    const f = filterBoard(b, "juan");
    expect(f.preparing.map((o) => o.id)).toEqual([2]);
    expect(f.ready.delivery.map((o) => o.id)).toEqual([3]);
    expect(f.ready.takeaway).toEqual([]);
    expect(f.pickup.map((o) => o.id)).toEqual([5]);
    expect(f.enRoute.map((g) => g.cadet.id)).toEqual([2]);
    expect(f.enRoute[0].orders.map((o) => o.id)).toEqual([7]);
  });
  it("a number finds the one order wherever it is", () => {
    const f = filterBoard(b, "#6");
    expect(f.preparing).toEqual([]);
    expect(f.enRoute.map((g) => g.orders.map((o) => o.id))).toEqual([[6]]);
  });
  it("a blank query returns the same board", () => {
    expect(filterBoard(b, " ")).toBe(b);
  });
});
