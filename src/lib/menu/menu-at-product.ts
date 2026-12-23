/** The admin menu, scrolled to one product (after editing it): `/admin/menu?producto=<id>`. Client-safe. */
export const PRODUCT_PARAM = "producto";

export function menuAtProduct(id: number): string {
  return `/admin/menu?${PRODUCT_PARAM}=${id}`;
}

/** The product id of `?producto=`, or null when absent or not a positive integer. */
export function productParam(value: string | string[] | undefined): number | null {
  const v = Array.isArray(value) ? value[0] : value;
  return v !== undefined && /^[1-9]\d{0,9}$/.test(v) ? Number(v) : null;
}
