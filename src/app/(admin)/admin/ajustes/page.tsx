import { ActionButton } from "@/components/ui/action-button";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { getDb } from "@/db/client";
import { hasAnalyticsPin } from "@/lib/analytics/pin";
import { requireSessionOrRedirect } from "@/lib/auth/guards";
import { getSettings } from "@/lib/settings";
import { toggleAcceptingOrdersAction } from "./actions";
import { AnalyticsPinForm } from "./_components/analytics-pin-form";
import { EstimatesForm } from "./_components/estimates-form";
import { OnTheWayMessageForm } from "./_components/on-the-way-message-form";
import { SettingsForm } from "./_components/settings-form";

export const metadata = { title: "Ajustes · Administración" };

export default async function AdminSettingsPage() {
  const session = await requireSessionOrRedirect(["admin", "encargado"], "/admin/ajustes");
  const isAdmin = session.user.role === "admin";
  // The encargado's Ajustes: the open/closed switch, the estimate card and the on-the-way message (no store data, bank, hours or PIN).
  const [settings, hasPin] = await Promise.all([getSettings(getDb()), isAdmin ? hasAnalyticsPin(getDb()) : false]);
  return (
    <section className="flex flex-col gap-5">
      <h1 className="font-display text-3xl font-extrabold text-brand-600">Ajustes</h1>
      <Card className="flex flex-wrap items-center gap-3">
        <div className="flex flex-col gap-1">
          <h2 className="font-display text-xl font-extrabold">Pedidos online</h2>
          <p className="text-sm text-ink-muted">
            {isAdmin
              ? "Si los pausás, la tienda muestra el cartel de local cerrado (con el mensaje que elijas más abajo) y no se pueden crear pedidos nuevos."
              : "Si los pausás, la tienda muestra el cartel de local cerrado y no se pueden crear pedidos nuevos."}
          </p>
        </div>
        <div className="ml-auto flex flex-wrap items-center gap-3">
          <Badge tone={settings.acceptingOrders ? "success" : "danger"}>
            {settings.acceptingOrders ? "Recibiendo pedidos" : "Pedidos pausados"}
          </Badge>
          <ActionButton
            action={toggleAcceptingOrdersAction}
            fields={{ value: String(!settings.acceptingOrders) }}
            label={settings.acceptingOrders ? "Pausar pedidos" : "Reanudar pedidos"}
            variant={settings.acceptingOrders ? "danger" : "primary"}
            size="md"
          >
            {settings.acceptingOrders ? "Pausar pedidos" : "Reanudar pedidos"}
          </ActionButton>
        </div>
      </Card>
      {isAdmin ? null : (
        <EstimatesForm
          initial={{
            estimateTakeawayLow: settings.estimateTakeawayLow,
            estimateTakeawayHigh: settings.estimateTakeawayHigh,
            estimateDeliveryLow: settings.estimateDeliveryLow,
            estimateDeliveryHigh: settings.estimateDeliveryHigh,
          }}
        />
      )}
      <OnTheWayMessageForm initial={settings.onTheWayMessage} />
      {isAdmin ? (
        <>
          <SettingsForm
            initial={{
              storeName: settings.storeName,
              storeAddress: settings.storeAddress,
              storePhone: settings.storePhone,
              whatsapp: settings.whatsapp,
              bankAlias: settings.bankAlias,
              bankCbu: settings.bankCbu,
              acceptingOrders: settings.acceptingOrders,
              openingHoursText: settings.openingHoursText,
              businessDayCutoff: settings.businessDayCutoff,
              shiftChange: settings.shiftChange,
              estimateTakeawayLow: settings.estimateTakeawayLow,
              estimateTakeawayHigh: settings.estimateTakeawayHigh,
              estimateDeliveryLow: settings.estimateDeliveryLow,
              estimateDeliveryHigh: settings.estimateDeliveryHigh,
              closedMessage: settings.closedMessage,
              instagram: settings.instagram,
            }}
          />
          <AnalyticsPinForm hasPin={hasPin} />
        </>
      ) : null}
    </section>
  );
}
