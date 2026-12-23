import { ChatIcon } from "@/components/menu/icons";
import { onTheWayHref } from "@/lib/despacho/notify";

/** Opens WhatsApp to the customer with "your order left" prefilled; nothing without a usable number. */
export function NotifyCustomerLink({ number, whatsapp, className = "" }: { number: number; whatsapp: string | null; className?: string }) {
  const href = onTheWayHref(whatsapp);
  if (!href) return null;
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      data-testid="notify-customer"
      aria-label={`Avisar al cliente que salió el pedido #${number}`}
      // The ready card is a selectable label: the tap is for WhatsApp, not for selecting the card.
      onClick={(e) => e.stopPropagation()}
      className={`inline-flex min-h-12 items-center gap-2 rounded-full border-2 border-green-600 px-4 text-base font-bold text-green-700 hover:bg-green-50 ${className}`}
    >
      <ChatIcon className="size-5" />
      Avisar que salió
    </a>
  );
}
