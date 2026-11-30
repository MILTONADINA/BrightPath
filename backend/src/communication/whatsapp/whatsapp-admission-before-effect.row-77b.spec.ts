import { ServiceUnavailableException } from '@nestjs/common';
import {
  DisabledWhatsAppDispatchAdapter,
  WHATSAPP_DISPATCH_DISABLED,
} from './whatsapp-dispatch.adapter';

// BP-COMMS-WHATSAPP-CUSTODY-001 / feature 55 FR-001 (triage row 77 part b): no
// WhatsApp provider is approved, so the only adapter refuses every dispatch
// before any provider call.
describe('WhatsApp initiation admission before effect (row 77b)', () => {
  it('refuses with the disabled 503 and makes no outbound call', async () => {
    const fetchSpy = jest.spyOn(global, 'fetch');
    const error = await new DisabledWhatsAppDispatchAdapter()
      .dispatch({
        tenantId: 't1',
        communicationId: 'c1',
        accountId: 'acct',
        recipientCount: 3,
      })
      .catch((e: unknown) => e);
    expect(error).toBeInstanceOf(ServiceUnavailableException);
    expect((error as ServiceUnavailableException).getResponse()).toMatchObject({
      code: WHATSAPP_DISPATCH_DISABLED,
    });
    expect(fetchSpy).not.toHaveBeenCalled();
    fetchSpy.mockRestore();
  });
});
