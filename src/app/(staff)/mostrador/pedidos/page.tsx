import { Suspense } from "react";
import { StaffShellFallback } from "@/components/staff/staff-shell";
import { SectorWorkspacePage } from "@/components/staff/sector-workspace-page";

export const metadata = { title: "Mostrador · The Burger House 828" };

/**
 * Counter screen for the app orders: the ones to approve, then those in flight (delivery only while in the kitchen),
 * then Recientes. Counter sales live in Llamadores. Dynamic (cookies + DB): everything runs inside Suspense.
 */
export default function Page({ searchParams }: PageProps<"/mostrador/pedidos">) {
  return (
    <Suspense fallback={<StaffShellFallback />}>
      <SectorWorkspacePage which="mostrador" searchParams={searchParams} />
    </Suspense>
  );
}
