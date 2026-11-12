import { ServiceUnavailableException } from '@nestjs/common';
import {
  DisabledWhatsAppDispatchAdapter,
  WHATSAPP_DISPATCH_DISABLED,
} from './whatsapp-dispatch.adapter';

/**
 * BP-COMMS-WHATSAPP-CUSTODY-001 (FR-021): no WhatsApp provider is approved, so
 * the only adapter is disabled. Every dispatch is refused with a coded error and
 * no provider message identifier is ever produced.
 */
describe('FR-021 BP-COMMS-WHATSAPP-CUSTODY-AC-001 WhatsApp disabled adapter', () => {
  const request = {
    tenantId: '11111111-1111-4111-8111-111111111111',
    communicationId: '22222222-2222-4222-8222-222222222222',
    accountId: null,
    recipientCount: 1,
  };

  it('refuses a dispatch with no approved account and reports no provider id', async () => {
    const adapter = new DisabledWhatsAppDispatchAdapter();
    const attempt = adapter.dispatch(request);
    await expect(attempt).rejects.toBeInstanceOf(ServiceUnavailableException);
    await expect(attempt).rejects.toMatchObject({
      response: { code: WHATSAPP_DISPATCH_DISABLED },
    });
  });

  it('refuses even when a sender account is supplied, since none is approved', async () => {
    const adapter = new DisabledWhatsAppDispatchAdapter();
    await expect(
      adapter.dispatch({ ...request, accountId: 'official-account-01' }),
    ).rejects.toMatchObject({ response: { code: WHATSAPP_DISPATCH_DISABLED } });
  });
});
