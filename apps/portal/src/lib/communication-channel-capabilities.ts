export interface CommunicationChannelCapability {
  available: boolean;
  reason: string;
}

/** Canonical runtime delivery capability shared by every WhatsApp composer. */
export const WHATSAPP_CAPABILITY = {
  available: false,
  reason: 'WhatsApp delivery is unavailable until a backend provider route is connected.',
} as const satisfies CommunicationChannelCapability;
