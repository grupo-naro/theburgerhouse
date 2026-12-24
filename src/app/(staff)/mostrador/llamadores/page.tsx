import { Suspense } from "react";
import { StaffShellFallback } from "@/components/staff/staff-shell";
import { SectorWorkspacePage } from "@/components/staff/sector-workspace-page";

export const metadata = { title: "Llamadores · The Burger House 828" };

/**
 * Llamadores: the counter sales made in Venta (each with its pager) in flight, then their Recientes — apart from the
 * app orders, which stay on Mostrador. Dynamic (cookies + DB): everything runs inside Suspense.
 */
export default function Page({ searchParams }: PageProps<"/mostrador/llamadores">) {
  return (
    <Suspense fallback={<StaffShellFallback />}>
      <SectorWorkspacePage which="llamadores" searchParams={searchParams} />
    </Suspense>
  );
}
