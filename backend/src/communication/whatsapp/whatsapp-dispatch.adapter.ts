import { ServiceUnavailableException } from '@nestjs/common';

/**
 * BP-COMMS-WHATSAPP-CUSTODY-001 (features/feature-09 FR-021). No WhatsApp
 * provider or account is approved (OWNER-PROVIDER-001), so this module defines
 * only the adapter boundary and its disabled state. There is no provider
 * implementation here and no fake provider: every dispatch is refused before any
 * effect, and nothing is queued or metered.
 */
export const WHATSAPP_DISPATCH_DISABLED = 'WHATSAPP_DISPATCH_DISABLED';

export interface WhatsAppDispatchRequest {
  tenantId: string;
  communicationId: string;
  /** Approved business account the send would use. Null means none is approved. */
  accountId: string | null;
  recipientCount: number;
}

export interface WhatsAppDispatchAdapter {
  dispatch(
    request: WhatsAppDispatchRequest,
  ): Promise<{ providerMessageId: string }>;
}

/** Error returned for every WhatsApp dispatch while no provider is approved. */
export function whatsAppDispatchDisabledError(): ServiceUnavailableException {
  return new ServiceUnavailableException({
    code: WHATSAPP_DISPATCH_DISABLED,
    message: 'WhatsApp draft dispatch is not available',
  });
}

/** The only adapter wired in production until a provider is approved. */
export class DisabledWhatsAppDispatchAdapter implements WhatsAppDispatchAdapter {
  dispatch(_request: WhatsAppDispatchRequest): Promise<never> {
    return Promise.reject(whatsAppDispatchDisabledError());
  }
}
