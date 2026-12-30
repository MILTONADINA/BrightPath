import type { CallbackProviderCard } from "./ProviderCallbackStatusCards";

export const V1_CALLBACK_PROVIDERS: readonly CallbackProviderCard[] = [
  {
    id: "email",
    name: "Email (Resend delivery status)",
    purpose: "Delivery and bounce status for sent email",
    state: "Disabled",
    lastVerifiedCallbackAt: null,
    reconciliationCount: null,
  },
  ...[
    ["mpesa", "M-Pesa payments"],
    ["airtel", "Airtel Money payments"],
    ["mtn", "MTN Mobile Money payments"],
    ["stripe", "Card payments"],
    ["sms", "SMS delivery status"],
    ["whatsapp", "WhatsApp delivery status"],
  ].map(([id, name]) => ({
    id,
    name,
    purpose: "Not part of this release",
    state: "Not enabled" as const,
    lastVerifiedCallbackAt: null,
    reconciliationCount: null,
  })),
];
