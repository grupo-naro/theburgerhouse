import { describe, expect, it } from "vitest";
import { board, order } from "./fixtures";
import { appPickupMovesToReady, laneCounts, splitPreparing } from "./lanes";

describe("laneCounts", () => {
  it("is all zeros for an empty board", () => {
    expect(laneCounts(board())).toEqual({ preparing: 0, ready: 0, readyDelivery: 0, readyCounter: 0, pickup: 0, enRoute: 0 });
  });
  it("counts each lane; ready = delivery + counter/takeaway; enRoute = orders across cadets", () => {
    const b = board({
      preparing: [order({ id: 1 }), order({ id: 2 })],
      ready: { delivery: [order({ id: 3 }), order({ id: 4 }), order({ id: 5 })], takeaway: [order({ id: 6 })] },
      pickup: [order({ id: 7 })],
      enRoute: [
        { cadet: { id: 1, name: "A" }, orders: [order({ id: 8 }), order({ id: 9 })], cashPending: 0, cashToStore: 0 },
        { cadet: { id: 2, name: "B" }, orders: [order({ id: 10 })], cashPending: 0, cashToStore: 0 },
      ],
    });
    expect(laneCounts(b)).toEqual({ preparing: 2, ready: 4, readyDelivery: 3, readyCounter: 1, pickup: 1, enRoute: 3 });
  });
});

describe("app takeaway orders in preparation wait in the counter ready lane", () => {
  const appPickup = order({ id: 1, status: "en_preparacion", fulfillment: "takeaway", channel: "web" });
  const appDelivery = order({ id: 2, status: "en_preparacion", fulfillment: "delivery", channel: "web" });
  const sale = order({ id: 3, status: "en_preparacion", fulfillment: "takeaway", channel: "counter" });

  it("only where the counter lane exists (not the delivery sector)", () => {
    expect(appPickupMovesToReady("delivery")).toBe(false);
    expect(appPickupMovesToReady("mostrador")).toBe(true);
    expect(appPickupMovesToReady(null)).toBe(true);
  });
  it("splitPreparing moves only web + takeaway, keeping the order", () => {
    const moved = splitPreparing([appPickup, appDelivery, sale], true);
    expect(moved.kitchen.map((o) => o.id)).toEqual([2, 3]);
    expect(moved.appPickup.map((o) => o.id)).toEqual([1]);
    const kept = splitPreparing([appPickup, appDelivery, sale], false);
    expect(kept.kitchen.map((o) => o.id)).toEqual([1, 2, 3]);
    expect(kept.appPickup).toEqual([]);
  });
  it("laneCounts counts the moved orders where they show", () => {
    const b = board({ preparing: [appPickup, appDelivery], ready: { delivery: [order({ id: 4 })], takeaway: [order({ id: 5, fulfillment: "takeaway" })] } });
    expect(laneCounts(b, { moveAppPickup: true })).toMatchObject({ preparing: 1, readyCounter: 2, readyDelivery: 1, ready: 3 });
    expect(laneCounts(b)).toMatchObject({ preparing: 2, readyCounter: 1, ready: 2 });
  });
});
