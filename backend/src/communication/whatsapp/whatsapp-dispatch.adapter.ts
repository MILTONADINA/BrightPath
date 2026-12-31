import { ServiceUnavailableException } from '@nestjs/common';
import {
  channelPracticeOn,
  WHATSAPP_PRACTICE_SETTING,
} from '../channel-practice.helper';

/**
 * BP-COMMS-WHATSAPP-CUSTODY-001 (features/feature-09 FR-021). No WhatsApp
 * provider or account is approved (OWNER-PROVIDER-001), so this module defines
 * only the adapter boundary, its disabled state and a practice stand-in. There is
 * no provider implementation here: every dispatch is refused before any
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

/** The only adapter a release-restricted runtime ever gets. */
export class DisabledWhatsAppDispatchAdapter implements WhatsAppDispatchAdapter {
  dispatch(_request: WhatsAppDispatchRequest): Promise<never> {
    return Promise.reject(whatsAppDispatchDisabledError());
  }
}

/** Practice only: refuses like the disabled adapter and says nothing was sent. */
export class PracticeWhatsAppDispatchAdapter implements WhatsAppDispatchAdapter {
  dispatch(_request: WhatsAppDispatchRequest): Promise<never> {
    return Promise.reject(
      new ServiceUnavailableException({
        code: WHATSAPP_DISPATCH_DISABLED,
        message: 'Practice only: no WhatsApp message was sent',
      }),
    );
  }
}

export function whatsAppDispatchAdapterFor(
  env: Readonly<Record<string, string | undefined>>,
): WhatsAppDispatchAdapter {
  return channelPracticeOn(env, WHATSAPP_PRACTICE_SETTING)
    ? new PracticeWhatsAppDispatchAdapter()
    : new DisabledWhatsAppDispatchAdapter();
}
