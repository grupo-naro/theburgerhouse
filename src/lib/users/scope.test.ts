import { describe, expect, it } from "vitest";
import { manageableRoles } from "./scope";

describe("manageableRoles", () => {
  it("the admin manages every role", () => {
    expect([...manageableRoles("admin")].sort()).toEqual(["admin", "cajera", "cocina", "encargada_delivery", "encargado"]);
  });
  it("the encargado manages only cajera, encargada_delivery and cocina", () => {
    expect([...manageableRoles("encargado")].sort()).toEqual(["cajera", "cocina", "encargada_delivery"]);
  });
  it("other roles manage nobody", () => {
    for (const r of ["cajera", "encargada_delivery", "cocina"] as const) expect(manageableRoles(r)).toEqual([]);
  });
});
