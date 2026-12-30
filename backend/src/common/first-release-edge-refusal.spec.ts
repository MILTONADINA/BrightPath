import { createClient } from '@supabase/supabase-js';
import { PrismaService } from '../prisma/prisma.service';
import { SupabaseService } from '../supabase/supabase.service';
import { EmailService } from '../communication/email/email.service';
import { dispatchCommunicationRecipients } from '../communication/communications-dispatch.helper';
import {
  deliverInvoiceReminder,
  sendResolvedInvoiceReminder,
} from '../finance/finance-reminder-delivery.helper';
import {
  deliverPendingAccountSetup,
  type AttemptMetadata,
} from '../queues/provisioning-attempt-reconciliation.helper';

/** INV-SEC-145: public helper boundaries, not a mocked refusal function. */
describe('first-release no-Edge containment', () => {
  const saved = { ...process.env };
  const client = createClient(
    'https://provider.example.test',
    'test-only-placeholder',
  );
  const read = jest.fn();
  const prisma = Object.assign(
    Object.create(PrismaService.prototype) as PrismaService,
    {
      communication_recipients: { count: read, findMany: read },
      $transaction: read,
    },
  );
  const supabase = Object.assign(
    Object.create(SupabaseService.prototype) as SupabaseService,
    { getClient: jest.fn(() => client) },
  );
  const mail = Object.create(EmailService.prototype) as EmailService;
  beforeEach(() => {
    jest.clearAllMocks();
    process.env.NODE_ENV = 'production';
  });
  afterEach(() => {
    process.env = { ...saved };
    jest.restoreAllMocks();
  });

  it.each(['sms', 'whatsapp'])(
    '%s communication refuses before the recipient read or provider',
    async (type) => {
      const invoke = jest
        .spyOn(client.functions, 'invoke')
        .mockRejectedValue(new Error('provider sentinel'));
      await expect(
        dispatchCommunicationRecipients(prisma, mail, supabase, 'tenant', {
          id: 'communication',
          type,
          subject: 's',
          body: 'b',
        }),
      ).rejects.toMatchObject({ code: 'RELEASE.OPERATION.DISABLED' });
      expect(read).not.toHaveBeenCalled();
      expect(supabase.getClient).not.toHaveBeenCalled();
      expect(invoke).not.toHaveBeenCalled();
    },
  );

  it.each(['sms', 'whatsapp'])(
    '%s reminder refuses before claiming a dispatch or reaching a relay',
    async (channel) => {
      const invoke = jest
        .spyOn(client.functions, 'invoke')
        .mockRejectedValue(new Error('provider sentinel'));
      await expect(
        deliverInvoiceReminder({ channel, relay: client }),
      ).rejects.toMatchObject({ code: 'RELEASE.OPERATION.DISABLED' });
      await expect(
        sendResolvedInvoiceReminder(prisma, client, 'tenant', 'invoice', {
          channel,
        }),
      ).rejects.toMatchObject({ code: 'RELEASE.OPERATION.DISABLED' });
      expect(read).not.toHaveBeenCalled();
      expect(invoke).not.toHaveBeenCalled();
    },
  );

  it('in-app reminder remains available; email without an authorized effect fails truthfully', async () => {
    await expect(
      deliverInvoiceReminder({ channel: 'in_app' }),
    ).resolves.toEqual({ status: 'queued' });
    await expect(
      deliverInvoiceReminder({
        channel: 'email',
        emails: ['identity@example.test'],
      }),
    ).resolves.toEqual({
      status: 'failed',
      message: 'Email delivery is not available',
    });
  });

  it.each(['teacher', 'guardian'])(
    'legacy %s provisioning setup refuses before minting a link or invoking an Edge Function',
    async (role) => {
      const generate = jest
        .spyOn(client.auth.admin, 'generateLink')
        .mockRejectedValue(new Error('provider sentinel'));
      const invoke = jest
        .spyOn(client.functions, 'invoke')
        .mockRejectedValue(new Error('provider sentinel'));
      const metadata: AttemptMetadata = {
        schema_version: 1,
        normalized_email: 'identity@example.test',
        role,
        frontend_url: 'https://portal.example.test',
        expected_resources: [],
        effect_fingerprint: 'test',
        owner_token: 'test',
        stage: 'setup_pending',
        auth_user_id: '11111111-1111-4111-8111-111111111111',
        updated_at: new Date(0).toISOString(),
      };
      await expect(
        deliverPendingAccountSetup(
          client,
          metadata,
          'tenant',
          'test-only',
          async (url) => url,
        ),
      ).rejects.toMatchObject({ code: 'RELEASE.OPERATION.DISABLED' });
      expect(generate).not.toHaveBeenCalled();
      expect(invoke).not.toHaveBeenCalled();
    },
  );
});
