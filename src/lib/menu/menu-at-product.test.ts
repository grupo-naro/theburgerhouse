import { describe, expect, it } from "vitest";
import { menuAtProduct, productParam } from "./menu-at-product";

describe("menu at a product", () => {
  it("builds the menu URL that scrolls to the product", () => {
    expect(menuAtProduct(42)).toBe("/admin/menu?producto=42");
  });
  it("reads only a positive integer id", () => {
    expect(productParam("42")).toBe(42);
    expect(productParam(["7", "8"])).toBe(7);
    for (const bad of [undefined, "", "0", "-1", "1.5", "abc", "1e3", "12345678901"]) expect(productParam(bad), String(bad)).toBeNull();
  });
});
