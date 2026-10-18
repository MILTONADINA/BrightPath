import { Test } from '@nestjs/testing';
import { ConflictException, NotFoundException } from '@nestjs/common';
import { CommunicationsComposeService } from './communications-compose.service';
import { PrismaService } from '../prisma/prisma.service';
import { EmailService } from './email/email.service';
import { SupabaseService } from '../supabase/supabase.service';

const TENANT = 't-1';
const ACTOR = {
  userId: 's-1',
  organizationScope: { tenantWide: false, organizationIds: ['school-a'] },
};
const PAID_ACTOR = {
  ...ACTOR,
  authorizedRoleRows: [{ role: 'admin', organization_id: 'school-a' }],
};
const row = (over: Record<string, unknown> = {}) => ({
  id: 'c-1',
  tenant_id: TENANT,
  subject: 'Tagged subject',
  body: 'Tagged body',
  type: 'email',
  sender_id: 's-1',
  priority: null,
  status: 'draft',
  scheduled_at: null,
  sent_at: null,
  created_at: new Date('2026-06-05T09:00:00.000Z'),
  updated_at: new Date('2026-06-05T09:00:00.000Z'),
  ...over,
});

describe('CommunicationsComposeService', () => {
  let service: CommunicationsComposeService;
  let prisma: any;
  let email: { sendEmail: jest.Mock };
  let invoke: jest.Mock;
  let lockedCommunication: ReturnType<typeof row> | null;

  const sqlText = (statement: unknown) =>
    (statement as { strings: readonly string[] }).strings.join(' ');

  beforeEach(async () => {
    lockedCommunication = row();
    prisma = {
      $transaction: jest.fn((work: (tx: unknown) => unknown) => work(prisma)),
      $queryRaw: jest.fn().mockImplementation((statement: unknown) => {
        const sql = sqlText(statement);
        if (sql.includes('FROM public.communications AS communication')) {
          return Promise.resolve(
            lockedCommunication ? [lockedCommunication] : [],
          );
        }
        if (sql.includes('INSERT INTO public.rate_limit')) {
          return Promise.resolve([{ count: 1 }]);
        }
        if (sql.includes('INSERT INTO public.usage_counters')) {
          return Promise.resolve([
            { entitled: true, limit_value: 100, reserved: true },
          ]);
        }
        return Promise.resolve([]);
      }),
      communications: {
        findMany: jest.fn().mockResolvedValue([row()]),
        findFirst: jest.fn().mockResolvedValue(row()),
        create: jest.fn().mockResolvedValue(row()),
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
      },
      communication_recipients: {
        groupBy: jest.fn().mockResolvedValue([]),
        count: jest.fn().mockResolvedValue(1),
        findMany: jest.fn().mockResolvedValue([
          {
            id: 'delivery-email-tag',
            recipient_id: 'recipient-tag',
            recipient_type: 'staff',
            delivery_status: 'pending',
          },
        ]),
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
      },
      profiles: {
        findMany: jest
          .fn()
          .mockImplementation((args: any) =>
            Promise.resolve(
              args.where?.id?.in?.includes('recipient-tag')
                ? [{ id: 'recipient-tag' }]
                : [{ id: 's-1', full_name: 'Ada', avatar_url: null }],
            ),
          ),
        findFirst: jest.fn().mockResolvedValue({
          email: 'recipient-tag@example.test',
          phone: '+254700000001',
        }),
      },
      students: { findMany: jest.fn().mockResolvedValue([]) },
      staff: {
        findMany: jest
          .fn()
          .mockResolvedValue([{ profile_id: 'recipient-tag', user_id: null }]),
      },
      guardians: { findMany: jest.fn().mockResolvedValue([]) },
      communication_role_permissions: {
        findMany: jest.fn().mockResolvedValue([]),
      },
      tenants: {
        findUnique: jest.fn().mockResolvedValue({ timezone: 'Africa/Nairobi' }),
      },
    };
    email = { sendEmail: jest.fn().mockResolvedValue({ success: true }) };
    invoke = jest.fn().mockResolvedValue({
      error: null,
      data: { success: true, message_id: 'provider-ack-tag' },
    });
    const module = await Test.createTestingModule({
      providers: [
        CommunicationsComposeService,
        { provide: PrismaService, useValue: prisma },
        { provide: EmailService, useValue: email },
        {
          provide: SupabaseService,
          useValue: { getClient: () => ({ functions: { invoke } }) },
        },
      ],
    }).compile();
    service = module.get(CommunicationsComposeService);
  });

  it('list composes non-empty sender/count rows and clamps its limit', async () => {
    const result = await service.list(TENANT, ACTOR, 9999);
    expect(result).toHaveLength(1);
    expect(prisma.communications.findMany.mock.calls[0][0].take).toBe(100);
    expect(prisma.communications.findMany.mock.calls[0][0].where).toEqual({
      tenant_id: TENANT,
      NOT: { status: 'deleted' },
      sender_id: 's-1',
    });
    expect(result[0].profiles.full_name).toBe('Ada');
  });

  it('createDraft preserves the normal caller-controlled content', async () => {
    await service.createDraft(TENANT, 's-1', {
      type: 'email',
      subject: 'Legitimate subject tag',
      body: 'Legitimate body tag',
    });
    expect(prisma.communications.create.mock.calls[0][0].data).toMatchObject({
      tenant_id: TENANT,
      type: 'email',
      subject: 'Legitimate subject tag',
      body: 'Legitimate body tag',
      sender_id: 's-1',
      status: 'draft',
    });
  });

  it('dispatches email and marks the recipient sent only after acknowledgement', async () => {
    const result = await service.send(TENANT, 'c-1', ACTOR);
    expect(email.sendEmail).toHaveBeenCalledWith({
      to: 'recipient-tag@example.test',
      subject: 'Tagged subject',
      text: 'Tagged body',
    });
    const recipientWrites =
      prisma.communication_recipients.updateMany.mock.calls;
    expect(recipientWrites).toHaveLength(2);
    expect(recipientWrites[0][0].data.delivery_status).toBe('queued');
    expect(recipientWrites[1][0].data.delivery_status).toBe('sent');
    expect(result).toEqual({ id: 'c-1', status: 'accepted', queued: 1 });
  });

  it('keeps failed provider delivery distinct from sent', async () => {
    email.sendEmail.mockResolvedValueOnce({
      success: false,
      error: 'down-tag',
    });
    await service.send(TENANT, 'c-1', ACTOR);
    const recipientWrites =
      prisma.communication_recipients.updateMany.mock.calls;
    expect(recipientWrites).toHaveLength(2);
    expect(recipientWrites[1][0].data.delivery_status).toBe('failed');
    const aggregate = prisma.communications.updateMany.mock.calls.at(-1)[0];
    expect(aggregate.data.status).toBe('failed');
    expect(aggregate.data.sent_at).toBeNull();
  });

  it('dispatches an authorized and reserved SMS through its real provider path', async () => {
    lockedCommunication = row({ type: 'sms' });
    await service.send(TENANT, 'c-1', PAID_ACTOR);
    expect(invoke).toHaveBeenCalledTimes(1);
    expect(invoke.mock.calls[0][0]).toBe('send-sms');
    expect(invoke.mock.calls[0][1].body.phone_number).toBe('+254700000001');
    expect(invoke.mock.calls[0][1].headers['x-idempotency-key']).toContain(
      'delivery-email-tag',
    );
  });

  it('fails closed before the generic WhatsApp provider path', async () => {
    lockedCommunication = row({ type: 'whatsapp' });
    await expect(service.send(TENANT, 'c-1', PAID_ACTOR)).rejects.toThrow(
      'WhatsApp draft dispatch is not available',
    );
    expect(invoke).not.toHaveBeenCalled();
    expect(prisma.communications.updateMany).not.toHaveBeenCalled();
  });

  it('does not call a provider for an unknown recipient profile', async () => {
    prisma.profiles.findFirst.mockResolvedValueOnce(null);
    await service.send(TENANT, 'c-1', ACTOR);
    expect(email.sendEmail).not.toHaveBeenCalled();
    expect(invoke).not.toHaveBeenCalled();
    expect(
      prisma.communication_recipients.updateMany.mock.calls[1][0].data
        .delivery_status,
    ).toBe('failed');
  });

  it('send loses atomically to a concurrent delete', async () => {
    prisma.communications.updateMany.mockResolvedValueOnce({ count: 0 });
    await expect(service.send(TENANT, 'c-1', ACTOR)).rejects.toBeInstanceOf(
      ConflictException,
    );
    expect(email.sendEmail).not.toHaveBeenCalled();
    expect(prisma.communication_recipients.findMany).not.toHaveBeenCalled();
  });

  it('delete loses atomically to a concurrent send', async () => {
    prisma.communications.updateMany.mockResolvedValueOnce({ count: 0 });
    await expect(
      service.softDelete(TENANT, 'c-1', ACTOR),
    ).rejects.toBeInstanceOf(ConflictException);
    expect(
      prisma.communications.updateMany.mock.calls[0][0].where,
    ).toMatchObject({
      id: 'c-1',
      tenant_id: TENANT,
      status: 'draft',
    });
  });

  it('soft-deletes an unchanged non-queued communication', async () => {
    await expect(service.softDelete(TENANT, 'c-1', ACTOR)).resolves.toEqual({
      id: 'c-1',
    });
    expect(prisma.communications.updateMany.mock.calls[0][0].data.status).toBe(
      'deleted',
    );
  });

  it('rejects deleting a delivery already in flight', async () => {
    prisma.communications.findFirst.mockResolvedValueOnce(
      row({ status: 'queued' }),
    );
    await expect(
      service.softDelete(TENANT, 'c-1', ACTOR),
    ).rejects.toBeInstanceOf(ConflictException);
    expect(prisma.communications.updateMany).not.toHaveBeenCalled();
  });

  it('rejects a non-draft resend and an unknown communication', async () => {
    lockedCommunication = row({ status: 'sent' });
    await expect(service.send(TENANT, 'c-1', ACTOR)).rejects.toBeInstanceOf(
      ConflictException,
    );
    lockedCommunication = null;
    await expect(service.send(TENANT, 'missing', ACTOR)).rejects.toBeInstanceOf(
      NotFoundException,
    );
  });

  it('cannot read or mutate another senders draft without tenant-wide authority', async () => {
    lockedCommunication = null;
    await expect(
      service.send(TENANT, 'other-draft', ACTOR),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(sqlText(prisma.$queryRaw.mock.calls[0][0])).toContain(
      'communication.sender_id',
    );
    expect(prisma.communications.updateMany).not.toHaveBeenCalled();
  });
});
