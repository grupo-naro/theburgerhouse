import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { closeDb } from "@/db/client";
import * as s from "@/db/schema";
import { resetDb, testDb } from "@/db/test-utils";
import { seedMenuAndStaff, type Fx } from "@/test-support/orders";
import { activateDelay } from "./notices";
import { getPublicDelay } from "./public";

const db = () => testDb();
let fx: Fx;

beforeEach(async () => {
  await resetDb();
  fx = await seedMenuAndStaff();
});
afterAll(closeDb);

describe("getPublicDelay", () => {
  it("with nothing set in Ajustes gives the default ranges and is not delayed", async () => {
    expect(await getPublicDelay(db())).toEqual({
      takeaway: { low: 40, high: 50 },
      delivery: { low: 55, high: 65 },
      delayed: false,
    });
  });

  it("gives exactly the ranges typed in Ajustes, whatever the kitchen is doing", async () => {
    await db().insert(s.settings).values([
      { key: "estimate_takeaway_low", value: 55 },
      { key: "estimate_takeaway_high", value: 65 },
      { key: "estimate_delivery_low", value: 55 },
      { key: "estimate_delivery_high", value: 65 },
    ]);
    expect(await getPublicDelay(db())).toEqual({ takeaway: { low: 55, high: 65 }, delivery: { low: 55, high: 65 }, delayed: false });
  });

  it("an active manual delay raises both ranges and flags delayed", async () => {
    await activateDelay(db(), fx.userId, { extraMinutes: 15, reason: "Se rompió la plancha" });
    expect(await getPublicDelay(db())).toEqual({
      takeaway: { low: 55, high: 65 },
      delivery: { low: 70, high: 80 },
      delayed: true,
    });
  });

  it("never serializes the reason, even when one is active", async () => {
    await activateDelay(db(), fx.userId, { extraMinutes: 15, reason: "Se rompió la plancha" });
    const json = JSON.stringify(await getPublicDelay(db()));
    expect(json).not.toContain("plancha");
    expect(Object.keys(JSON.parse(json)).sort()).toEqual(["delayed", "delivery", "takeaway"]);
  });
});
