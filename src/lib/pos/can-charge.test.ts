import { describe, expect, it } from "vitest";
import { chargeState, type ChargeInput } from "./can-charge";

const ok: ChargeInput = { lineCount: 2, hasName: true, payment: "cash", pager: 7, pagerHolder: null, inFlight: false, hasStation: true };
const s = (over: Partial<ChargeInput>) => chargeState({ ...ok, ...over });

describe("chargeState", () => {
  it("everything in place -> enabled, no reason", () => {
    expect(chargeState(ok)).toEqual({ canCharge: true, reason: null });
  });
  it.each([
    ["no station", { hasStation: false }, "Elegí una estación para cobrar"],
    ["empty ticket", { lineCount: 0 }, "Agregá productos al ticket"],
    ["no name", { hasName: false }, "Escribí el nombre del cliente"],
    ["no payment", { payment: null }, "Elegí el método de pago"],
    ["no pager", { pager: null }, "Ingresá el llamador"],
    ["pager in use", { pagerHolder: { orderNumber: 23 } }, "El llamador 7 está en uso (pedido #23)"],
    ["in flight", { inFlight: true }, "Cobrando…"],
  ] as const)("%s -> disabled with a reason", (_n, over, reason) => {
    expect(s(over as Partial<ChargeInput>)).toEqual({ canCharge: false, reason });
  });
  it("transfer is as valid as cash", () => {
    expect(s({ payment: "transfer" }).canCharge).toBe(true);
  });
  it("split: needs a transfer amount below the total; then it is as valid as cash", () => {
    expect(s({ payment: "split", transferCents: null, totalCents: 4_000_000 }).reason).toBe("Ingresá cuánto transfirió");
    expect(s({ payment: "split", transferCents: 4_000_000, totalCents: 4_000_000 }).reason).toBe(
      "La transferencia tiene que ser menor que el total",
    );
    expect(s({ payment: "split", transferCents: 2_000_000, totalCents: 4_000_000 })).toEqual({ canCharge: true, reason: null });
    // The amount comes right after choosing the method, before the pager.
    expect(s({ payment: "split", transferCents: null, totalCents: 4_000_000, pager: null }).reason).toBe("Ingresá cuánto transfirió");
  });
  it("in flight wins over every other reason", () => {
    expect(s({ inFlight: true, lineCount: 0, payment: null, pager: null, hasStation: false }).reason).toBe("Cobrando…");
  });
  it("priority: station, then lines, then payment, then pager, then in use", () => {
    expect(s({ hasStation: false, lineCount: 0, payment: null, pager: null }).reason).toBe("Elegí una estación para cobrar");
    expect(s({ lineCount: 0, hasName: false, payment: null, pager: null }).reason).toBe("Agregá productos al ticket");
    expect(s({ hasName: false, payment: null, pager: null }).reason).toBe("Escribí el nombre del cliente");
    expect(s({ payment: null, pager: null }).reason).toBe("Elegí el método de pago");
    expect(s({ pager: null }).reason).toBe("Ingresá el llamador");
  });
  it("exhaustive table: enabled iff all conditions hold", () => {
    const bools = [true, false];
    for (const hasStation of bools)
      for (const hasLines of bools)
        for (const hasName of bools)
        for (const hasPayment of bools)
          for (const hasPager of bools)
            for (const taken of bools)
              for (const inFlight of bools) {
                const r = chargeState({
                  lineCount: hasLines ? 1 : 0,
                  hasName,
                  payment: hasPayment ? "cash" : null,
                  pager: hasPager ? 5 : null,
                  pagerHolder: taken ? { orderNumber: 1 } : null,
                  inFlight,
                  hasStation,
                });
                const expected = hasStation && hasLines && hasName && hasPayment && hasPager && !taken && !inFlight;
                expect(r.canCharge).toBe(expected);
                expect(r.reason === null).toBe(expected);
              }
  });
});
