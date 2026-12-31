import * as whatsApp from './whatsapp/whatsapp-dispatch.adapter';
import { WHATSAPP_DISPATCH_DISABLED } from './whatsapp/whatsapp-dispatch.adapter';
import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  HttpException,
  NotFoundException,
  ServiceUnavailableException,
} from '@nestjs/common';
import type { PrismaService } from '../prisma/prisma.service';
import {
  claimCommunicationDispatch,
  consumePaidCommunicationDispatchPermit,
  SAVED_SMS_MESSAGE_LIMIT,
  SAVED_SMS_RECIPIENT_LIMIT,
} from './communication-paid-dispatch-governance.helper';
import * as smsGovernance from './sms/sms-dispatch-governance.helper';
import { SMS_SYSTEM_DAILY_LIMIT } from './sms/sms-dispatch-governance.helper';

const TENANT = '11111111-1111-4111-8111-111111111111';
const COMMUNICATION = '22222222-2222-4222-8222-222222222222';
const ACTOR_ID = '33333333-3333-4333-8333-333333333333';
const SCHOOL = '44444444-4444-4444-8444-444444444444';
const SCHOOL_B = '66666666-6666-4666-8666-666666666666';
const ACTOR = {
  userId: ACTOR_ID,
  organizationScope: { tenantWide: false, organizationIds: [SCHOOL] },
  authorizedRoleRows: [{ role: 'admin', organization_id: SCHOOL }],
};

const recipientId = (index: number) =>
  `55555555-5555-4555-8555-${String(index).padStart(12, '0')}`;
const recipients = (count: number) =>
  Array.from({ length: count }, (_, index) => ({
    id: `recipient-row-${index}`,
    recipient_id: recipientId(index),
    recipient_type: 'staff',
    delivery_status: 'pending',
  }));
const sqlText = (statement: unknown): string =>
  (statement as { strings: readonly string[] }).strings.join(' ');

function harness(
  options: {
    channel?: string;
    recipientRows?: ReturnType<typeof recipients>;
    matrix?: Array<Record<string, unknown>>;
    entitled?: boolean;
    reserved?: boolean;
    dailyClaimed?: boolean;
    dailyFailure?: boolean;
    reservationFailure?: boolean;
  } = {},
) {
  const recipientRows = options.recipientRows ?? recipients(3);
  const rawStatements: unknown[] = [];
  const tx: any = {
    $queryRaw: jest.fn().mockImplementation((statement: unknown) => {
      rawStatements.push(statement);
      const text = sqlText(statement);
      if (text.includes('FROM public.communications AS communication')) {
        return Promise.resolve([
          {
            id: COMMUNICATION,
            type: options.channel ?? 'sms',
            subject: 'Governed message',
            body: 'Body',
            status: 'draft',
          },
        ]);
      }
      if (text.includes('INSERT INTO public.rate_limit')) {
        if (options.dailyFailure) {
          return Promise.reject(new Error('daily ledger unavailable'));
        }
        return Promise.resolve(
          options.dailyClaimed === false ? [] : [{ count: 1 }],
        );
      }
      if (text.includes('INSERT INTO public.usage_counters')) {
        if (options.reservationFailure) {
          return Promise.reject(new Error('usage ledger unavailable'));
        }
        return Promise.resolve([
          {
            entitled: options.entitled ?? true,
            limit_value: 500,
            reserved: options.reserved ?? true,
          },
        ]);
      }
      return Promise.resolve([]);
    }),
    communications: {
      updateMany: jest.fn().mockResolvedValue({ count: 1 }),
    },
    communication_recipients: {
      findMany: jest.fn().mockResolvedValue(recipientRows),
    },
    profiles: {
      findMany: jest
        .fn()
        .mockResolvedValue(
          recipientRows.map((row) => ({ id: row.recipient_id })),
        ),
    },
    students: { findMany: jest.fn().mockResolvedValue([]) },
    staff: {
      findMany: jest.fn().mockResolvedValue(
        recipientRows.map((row) => ({
          profile_id: row.recipient_id,
          user_id: null,
        })),
      ),
    },
    guardians: { findMany: jest.fn().mockResolvedValue([]) },
    communication_role_permissions: {
      findMany: jest.fn().mockResolvedValue(
        (
          options.matrix ?? [
            {
              role: 'admin',
              can_send: true,
              can_broadcast: true,
              requires_approval: false,
              daily_limit: 20,
            },
          ]
        ).map((row) => ({ channel: 'sms', ...row })),
      ),
    },
    tenants: {
      findUnique: jest.fn().mockResolvedValue({ timezone: 'Africa/Nairobi' }),
    },
  };
  const prisma = {
    $transaction: jest.fn((work: (client: unknown) => unknown) => work(tx)),
  } as unknown as PrismaService;
  return { prisma, tx, rawStatements };
}

function scopeStaffRecipients(
  tx: any,
  assignments: Array<{ recipientId: string; organizationId: string }>,
) {
  tx.staff.findMany.mockImplementation((args: any) => {
    const organizationIds = args.where.organization_id?.in as
      string[] | undefined;
    return Promise.resolve(
      assignments
        .filter(
          ({ organizationId }) =>
            !organizationIds || organizationIds.includes(organizationId),
        )
        .map(({ recipientId }) => ({
          profile_id: recipientId,
          user_id: null,
        })),
    );
  });
}

describe('claimCommunicationDispatch (INV-AUTHZ-020)', () => {
  it('locks the owned DRAFT and reserves exactly N recipients, never N+1', async () => {
    const { prisma, tx, rawStatements } = harness();

    const claim = await claimCommunicationDispatch(
      prisma,
      TENANT,
      COMMUNICATION,
      ACTOR,
    );

    expect(claim.paidPermit?.recipientCount).toBe(3);
    const lock = rawStatements.find((statement) =>
      sqlText(statement).includes(
        'FROM public.communications AS communication',
      ),
    );
    expect(sqlText(lock)).toContain('communication.tenant_id');
    expect(sqlText(lock)).toContain('communication.sender_id');
    expect(sqlText(lock)).toContain('FOR UPDATE OF communication');

    const daily = rawStatements.find((statement) =>
      sqlText(statement).includes('INSERT INTO public.rate_limit'),
    ) as { values: unknown[] };
    expect(daily.values.filter((value) => value === 3)).toHaveLength(3);
    expect(daily.values).not.toContain(4);
    const plan = rawStatements.find((statement) =>
      sqlText(statement).includes('INSERT INTO public.usage_counters'),
    ) as { values: unknown[] };
    expect(plan.values.filter((value) => value === 3)).toHaveLength(6);
    expect(plan.values).not.toContain(4);

    expect(tx.communication_role_permissions.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { tenant_id: TENANT },
        select: expect.objectContaining({ channel: true }),
      }),
    );
    expect(tx.staff.findMany.mock.calls[0][0].where.organization_id).toEqual({
      in: [SCHOOL],
    });
    expect(tx.communications.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ status: 'queued' }),
      }),
    );
    expect(
      consumePaidCommunicationDispatchPermit(
        claim.paidPermit,
        TENANT,
        claim.communication,
      ),
    ).toBe(true);
    expect(
      consumePaidCommunicationDispatchPermit(
        claim.paidPermit,
        TENANT,
        claim.communication,
      ),
    ).toBe(false);
  });

  it('classifies multiple durable recipients as broadcast', async () => {
    const { prisma, tx, rawStatements } = harness({
      matrix: [
        {
          role: 'admin',
          can_send: true,
          can_broadcast: false,
          requires_approval: false,
          daily_limit: 20,
        },
      ],
    });

    await expect(
      claimCommunicationDispatch(prisma, TENANT, COMMUNICATION, ACTOR),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expect(
      rawStatements.some((statement) =>
        sqlText(statement).includes('INSERT INTO public.rate_limit'),
      ),
    ).toBe(false);
    expect(tx.communications.updateMany).not.toHaveBeenCalled();
  });

  it('enforces legacy whitespace/case channels and role aliases before paid dispatch', async () => {
    const { prisma, tx, rawStatements } = harness({
      matrix: [
        {
          role: ' SCHOOL_ADMIN ',
          channel: ' SmS ',
          can_send: false,
          can_broadcast: false,
          requires_approval: false,
          daily_limit: 20,
        },
        {
          role: 'admin',
          channel: 'email',
          can_send: true,
          can_broadcast: true,
          requires_approval: false,
          daily_limit: null,
        },
      ],
    });

    await expect(
      claimCommunicationDispatch(prisma, TENANT, COMMUNICATION, ACTOR),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expect(
      rawStatements.some((statement) =>
        sqlText(statement).includes('INSERT INTO public.rate_limit'),
      ),
    ).toBe(false);
    expect(tx.communications.updateMany).not.toHaveBeenCalled();
  });

  it('combines every equivalent legacy row before paid approval and quota enforcement', async () => {
    const { prisma, tx, rawStatements } = harness({
      matrix: [
        {
          role: 'admin',
          channel: 'sms',
          can_send: true,
          can_broadcast: true,
          requires_approval: true,
          daily_limit: 5,
        },
        {
          role: ' SCHOOL_ADMIN ',
          channel: ' SmS ',
          can_send: true,
          can_broadcast: true,
          requires_approval: false,
          daily_limit: null,
        },
      ],
    });

    await expect(
      claimCommunicationDispatch(prisma, TENANT, COMMUNICATION, ACTOR),
    ).resolves.toMatchObject({ paidPermit: { recipientCount: 3 } });
    expect(tx.communication_role_permissions.findMany).toHaveBeenCalledWith({
      where: { tenant_id: TENANT },
      select: {
        role: true,
        channel: true,
        can_send: true,
        can_broadcast: true,
        requires_approval: true,
        daily_limit: true,
      },
    });
    const daily = rawStatements.find((statement) =>
      sqlText(statement).includes('INSERT INTO public.rate_limit'),
    ) as { values: unknown[] };
    expect(daily.values).toContain(SMS_SYSTEM_DAILY_LIMIT);
    expect(daily.values).not.toContain(5);
    expect(tx.communications.updateMany).toHaveBeenCalledTimes(1);
  });

  it('requires the canonical paid-route role snapshot', async () => {
    const { prisma, tx } = harness();
    const teacher = {
      ...ACTOR,
      authorizedRoleRows: [{ role: 'teacher', organization_id: SCHOOL }],
    };

    await expect(
      claimCommunicationDispatch(prisma, TENANT, COMMUNICATION, teacher),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expect(tx.communication_recipients.findMany).not.toHaveBeenCalled();
    expect(tx.communications.updateMany).not.toHaveBeenCalled();
  });

  it('INV-TENANCY-002: ADMIN@school-A denial cannot borrow a PRINCIPAL@school-B grant', async () => {
    const recipientRows = recipients(1);
    const { prisma, tx, rawStatements } = harness({
      recipientRows,
      matrix: [
        {
          role: 'admin',
          can_send: false,
          can_broadcast: false,
          requires_approval: false,
          daily_limit: 5,
        },
        {
          role: 'principal',
          can_send: true,
          can_broadcast: true,
          requires_approval: false,
          daily_limit: null,
        },
      ],
    });
    scopeStaffRecipients(tx, [
      { recipientId: recipientRows[0].recipient_id, organizationId: SCHOOL },
    ]);
    const mixedActor = {
      ...ACTOR,
      organizationScope: {
        tenantWide: false,
        organizationIds: [SCHOOL, SCHOOL_B],
      },
      authorizedRoleRows: [
        { role: 'admin', organization_id: SCHOOL },
        { role: 'principal', organization_id: SCHOOL_B },
      ],
    };

    await expect(
      claimCommunicationDispatch(prisma, TENANT, COMMUNICATION, mixedActor),
    ).rejects.toThrow('SMS draft dispatch is not permitted');
    expect(
      tx.staff.findMany.mock.calls.map(
        ([args]: [any]) => args.where.organization_id.in,
      ),
    ).toEqual([[SCHOOL], [SCHOOL_B]]);
    expect(
      rawStatements.some((statement) =>
        sqlText(statement).includes('INSERT INTO public.rate_limit'),
      ),
    ).toBe(false);
    expect(tx.communications.updateMany).not.toHaveBeenCalled();
  });

  it('preserves the PRINCIPAL@school-B grant for a school-B recipient', async () => {
    const recipientRows = recipients(1);
    const { prisma, tx } = harness({
      recipientRows,
      matrix: [
        {
          role: 'admin',
          can_send: false,
          can_broadcast: false,
          requires_approval: false,
          daily_limit: 5,
        },
        {
          role: 'principal',
          can_send: true,
          can_broadcast: true,
          requires_approval: false,
          daily_limit: null,
        },
      ],
    });
    scopeStaffRecipients(tx, [
      { recipientId: recipientRows[0].recipient_id, organizationId: SCHOOL_B },
    ]);

    await expect(
      claimCommunicationDispatch(prisma, TENANT, COMMUNICATION, {
        ...ACTOR,
        organizationScope: {
          tenantWide: false,
          organizationIds: [SCHOOL, SCHOOL_B],
        },
        authorizedRoleRows: [
          { role: 'admin', organization_id: SCHOOL },
          { role: 'principal', organization_id: SCHOOL_B },
        ],
      }),
    ).resolves.toMatchObject({ paidPermit: { recipientCount: 1 } });
    expect(tx.communications.updateMany).toHaveBeenCalledTimes(1);
  });

  it('does not borrow a school-B approval waiver for a school-A recipient', async () => {
    const recipientRows = recipients(1);
    const { prisma, tx, rawStatements } = harness({
      recipientRows,
      matrix: [
        {
          role: 'admin',
          can_send: true,
          can_broadcast: true,
          requires_approval: true,
          daily_limit: 5,
        },
        {
          role: 'principal',
          can_send: true,
          can_broadcast: true,
          requires_approval: false,
          daily_limit: null,
        },
      ],
    });
    scopeStaffRecipients(tx, [
      { recipientId: recipientRows[0].recipient_id, organizationId: SCHOOL },
    ]);

    await expect(
      claimCommunicationDispatch(prisma, TENANT, COMMUNICATION, {
        ...ACTOR,
        organizationScope: {
          tenantWide: false,
          organizationIds: [SCHOOL, SCHOOL_B],
        },
        authorizedRoleRows: [
          { role: 'admin', organization_id: SCHOOL },
          { role: 'principal', organization_id: SCHOOL_B },
        ],
      }),
    ).rejects.toThrow('requires approval');
    expect(
      rawStatements.some((statement) =>
        sqlText(statement).includes('INSERT INTO public.rate_limit'),
      ),
    ).toBe(false);
    expect(tx.communications.updateMany).not.toHaveBeenCalled();
  });

  it('uses a school-A recipient cap without borrowing school-B uncapped authority', async () => {
    const recipientRows = recipients(2);
    const { prisma, tx, rawStatements } = harness({
      recipientRows,
      matrix: [
        {
          role: 'admin',
          can_send: true,
          can_broadcast: true,
          requires_approval: false,
          daily_limit: 5,
        },
        {
          role: 'principal',
          can_send: true,
          can_broadcast: true,
          requires_approval: false,
          daily_limit: null,
        },
      ],
    });
    scopeStaffRecipients(tx, [
      { recipientId: recipientRows[0].recipient_id, organizationId: SCHOOL },
      { recipientId: recipientRows[1].recipient_id, organizationId: SCHOOL_B },
    ]);

    await claimCommunicationDispatch(prisma, TENANT, COMMUNICATION, {
      ...ACTOR,
      organizationScope: {
        tenantWide: false,
        organizationIds: [SCHOOL, SCHOOL_B],
      },
      authorizedRoleRows: [
        { role: 'admin', organization_id: SCHOOL },
        { role: 'principal', organization_id: SCHOOL_B },
      ],
    });

    const daily = rawStatements.find((statement) =>
      sqlText(statement).includes('INSERT INTO public.rate_limit'),
    ) as { values: unknown[] };
    expect(daily.values).toContain(5);
    expect(daily.values).not.toContain(SMS_SYSTEM_DAILY_LIMIT);
  });

  it('fails a missing paid entitlement before queueing the DRAFT', async () => {
    const { prisma, tx, rawStatements } = harness({ entitled: false });

    await expect(
      claimCommunicationDispatch(prisma, TENANT, COMMUNICATION, ACTOR),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expect(
      rawStatements.some((statement) =>
        sqlText(statement).includes('INSERT INTO public.usage_counters'),
      ),
    ).toBe(true);
    expect(tx.communications.updateMany).not.toHaveBeenCalled();
  });

  it('rejects a recipient set above the canonical bulk threshold', async () => {
    const { prisma, tx, rawStatements } = harness({
      recipientRows: recipients(SAVED_SMS_RECIPIENT_LIMIT + 1),
    });

    await expect(
      claimCommunicationDispatch(prisma, TENANT, COMMUNICATION, ACTOR),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(tx.profiles.findMany).not.toHaveBeenCalled();
    expect(
      rawStatements.some((statement) =>
        sqlText(statement).includes('INSERT INTO public.rate_limit'),
      ),
    ).toBe(false);
    expect(tx.communications.updateMany).not.toHaveBeenCalled();
  });

  it('rejects an SMS draft with no durable recipients', async () => {
    const { prisma, tx } = harness({ recipientRows: [] });

    await expect(
      claimCommunicationDispatch(prisma, TENANT, COMMUNICATION, ACTOR),
    ).rejects.toThrow('SMS communication has no recipients');
    expect(tx.communication_role_permissions.findMany).not.toHaveBeenCalled();
    expect(tx.communications.updateMany).not.toHaveBeenCalled();
  });

  it('rejects recipients that have already left the pending state', async () => {
    const recipientRows = recipients(1);
    recipientRows[0].delivery_status = 'sent';
    const { prisma, tx } = harness({ recipientRows });

    await expect(
      claimCommunicationDispatch(prisma, TENANT, COMMUNICATION, ACTOR),
    ).rejects.toBeInstanceOf(ConflictException);
    expect(tx.communication_role_permissions.findMany).not.toHaveBeenCalled();
    expect(tx.communications.updateMany).not.toHaveBeenCalled();
  });

  it('fails closed when a durable recipient has no valid domain identity', async () => {
    const recipientRows = recipients(1);
    recipientRows[0].recipient_id = null as unknown as string;
    const { prisma, tx } = harness({ recipientRows });

    await expect(
      claimCommunicationDispatch(prisma, TENANT, COMMUNICATION, ACTOR),
    ).rejects.toThrow('One or more communication recipients are unavailable');
    expect(tx.communication_role_permissions.findMany).not.toHaveBeenCalled();
    expect(tx.communications.updateMany).not.toHaveBeenCalled();
  });

  it('fails closed when the daily dispatch ledger cannot be verified', async () => {
    const { prisma, tx } = harness({ dailyFailure: true });

    await expect(
      claimCommunicationDispatch(prisma, TENANT, COMMUNICATION, ACTOR),
    ).rejects.toThrow('Unable to verify the SMS communication limit');
    expect(tx.communications.updateMany).not.toHaveBeenCalled();
  });

  it('rejects an exhausted daily dispatch limit before reserving plan usage', async () => {
    const { prisma, tx, rawStatements } = harness({ dailyClaimed: false });

    const result = claimCommunicationDispatch(
      prisma,
      TENANT,
      COMMUNICATION,
      ACTOR,
    );
    await expect(result).rejects.toBeInstanceOf(HttpException);
    await expect(result).rejects.toMatchObject({ status: 429 });
    expect(
      rawStatements.some((statement) =>
        sqlText(statement).includes('INSERT INTO public.usage_counters'),
      ),
    ).toBe(false);
    expect(tx.communications.updateMany).not.toHaveBeenCalled();
  });

  it('fails closed when the paid reservation ledger cannot be verified', async () => {
    const { prisma, tx } = harness({ reservationFailure: true });

    await expect(
      claimCommunicationDispatch(prisma, TENANT, COMMUNICATION, ACTOR),
    ).rejects.toThrow('Unable to verify SMS entitlement and quota');
    expect(tx.communications.updateMany).not.toHaveBeenCalled();
  });

  it('rejects an exhausted tenant SMS quota before queueing', async () => {
    const { prisma, tx } = harness({ reserved: false });

    const result = claimCommunicationDispatch(
      prisma,
      TENANT,
      COMMUNICATION,
      ACTOR,
    );
    await expect(result).rejects.toBeInstanceOf(HttpException);
    await expect(result).rejects.toMatchObject({ status: 429 });
    expect(tx.communications.updateMany).not.toHaveBeenCalled();
  });

  it('fails closed on an unrecognized SMS reservation denial', async () => {
    jest.spyOn(smsGovernance, 'reserveSmsDispatch').mockResolvedValueOnce({
      allowed: false,
      entitled: true,
      reserved: true,
      limit: 500,
      reason: 'SMS_GOVERNANCE_UNAVAILABLE',
    });
    const { prisma, tx } = harness();

    await expect(
      claimCommunicationDispatch(prisma, TENANT, COMMUNICATION, ACTOR),
    ).rejects.toBeInstanceOf(ServiceUnavailableException);
    expect(tx.communications.updateMany).not.toHaveBeenCalled();
  });

  it('revalidates each paid role row while building recipient authority', async () => {
    let roleReads = 0;
    const changingRole = {
      organization_id: SCHOOL,
      get role() {
        roleReads += 1;
        return roleReads === 1 ? 'admin' : 'not-a-role';
      },
    };
    const actor = {
      ...ACTOR,
      authorizedRoleRows: [changingRole],
    };
    const { prisma, tx } = harness({ recipientRows: recipients(1) });

    await expect(
      claimCommunicationDispatch(prisma, TENANT, COMMUNICATION, actor),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(roleReads).toBeGreaterThanOrEqual(2);
    expect(tx.communications.updateMany).not.toHaveBeenCalled();
  });

  it('authorizes a student recipient only through its live school record', async () => {
    const recipientRows = recipients(1);
    recipientRows[0].recipient_type = 'student';
    const { prisma, tx } = harness({ recipientRows });
    tx.students.findMany.mockResolvedValue([
      { profile_id: recipientRows[0].recipient_id },
    ]);
    tx.staff.findMany.mockResolvedValue([]);

    await expect(
      claimCommunicationDispatch(prisma, TENANT, COMMUNICATION, ACTOR),
    ).resolves.toMatchObject({ paidPermit: { recipientCount: 1 } });
    expect(tx.students.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          tenant_id: TENANT,
          organization_id: { in: [SCHOOL] },
        }),
      }),
    );
  });

  it('preserves the canonical paid-message segment bound', async () => {
    const { prisma, tx } = harness();
    tx.$queryRaw.mockResolvedValueOnce([
      {
        id: COMMUNICATION,
        type: 'sms',
        subject: 'Governed message',
        body: 'x'.repeat(SAVED_SMS_MESSAGE_LIMIT + 1),
        status: 'draft',
      },
    ]);

    await expect(
      claimCommunicationDispatch(prisma, TENANT, COMMUNICATION, ACTOR),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(tx.communication_recipients.findMany).not.toHaveBeenCalled();
    expect(tx.communications.updateMany).not.toHaveBeenCalled();
  });

  it('fails WhatsApp closed because it has no atomic pre-effect reservation', async () => {
    const { prisma, tx, rawStatements } = harness({ channel: 'whatsapp' });

    await expect(
      claimCommunicationDispatch(prisma, TENANT, COMMUNICATION, ACTOR),
    ).rejects.toBeInstanceOf(ServiceUnavailableException);
    expect(tx.communication_recipients.findMany).not.toHaveBeenCalled();
    expect(rawStatements).toHaveLength(1);
    expect(tx.communications.updateMany).not.toHaveBeenCalled();
  });

  it('FR-021 refuses every WhatsApp claim with the disabled code before any effect', async () => {
    const { prisma, tx, rawStatements } = harness({ channel: 'whatsapp' });

    await expect(
      claimCommunicationDispatch(prisma, TENANT, COMMUNICATION, ACTOR),
    ).rejects.toMatchObject({
      response: { code: WHATSAPP_DISPATCH_DISABLED },
    });
    expect(rawStatements).toHaveLength(1);
    expect(tx.communication_recipients.findMany).not.toHaveBeenCalled();
    expect(tx.communications.updateMany).not.toHaveBeenCalled();
  });

  it('P5-36: refuses WhatsApp even if the bound adapter were to resolve', async () => {
    const { prisma, tx } = harness({ channel: 'whatsapp' });
    const spy = jest
      .spyOn(whatsApp, 'whatsAppDispatchAdapterFor')
      .mockReturnValue({
        dispatch: () => Promise.resolve({ providerMessageId: 'x' }),
      });

    await expect(
      claimCommunicationDispatch(prisma, TENANT, COMMUNICATION, ACTOR),
    ).rejects.toMatchObject({
      response: { code: WHATSAPP_DISPATCH_DISABLED },
    });
    expect(tx.communications.updateMany).not.toHaveBeenCalled();
    spy.mockRestore();
  });

  it.each(['email', 'in_app'])(
    'preserves %s without imposing paid entitlement or quota checks',
    async (channel) => {
      const { prisma, tx, rawStatements } = harness({ channel });

      const claim = await claimCommunicationDispatch(
        prisma,
        TENANT,
        COMMUNICATION,
        {
          userId: ACTOR_ID,
          organizationScope: ACTOR.organizationScope,
        },
      );

      expect(claim.paidPermit).toBeUndefined();
      expect(tx.communication_recipients.findMany).not.toHaveBeenCalled();
      expect(tx.communication_role_permissions.findMany).not.toHaveBeenCalled();
      expect(rawStatements).toHaveLength(1);
      expect(tx.communications.updateMany).toHaveBeenCalledTimes(1);
    },
  );

  it('holds the DRAFT lock across recipient governance so attach cannot change the reserved set', async () => {
    const governanceStarted = deferred();
    const continueGovernance = deferred();
    const lockReleased = deferred();
    const { tx } = harness();
    let locked = false;
    let status = 'draft';
    tx.$queryRaw.mockImplementation(async (statement: unknown) => {
      const text = sqlText(statement);
      if (text.includes('FROM public.communications AS communication')) {
        locked = true;
        return [
          {
            id: COMMUNICATION,
            type: 'sms',
            subject: 'Governed message',
            body: 'Body',
            status,
          },
        ];
      }
      if (text.includes('INSERT INTO public.rate_limit')) return [{ count: 3 }];
      if (text.includes('INSERT INTO public.usage_counters')) {
        return [{ entitled: true, limit_value: 500, reserved: true }];
      }
      return [];
    });
    tx.communication_recipients.findMany.mockImplementation(async () => {
      governanceStarted.resolve();
      await continueGovernance.promise;
      return recipients(3);
    });
    tx.communications.updateMany.mockImplementation(async () => {
      status = 'queued';
      return { count: 1 };
    });
    const prisma = {
      $transaction: jest.fn(async (work: (client: unknown) => unknown) => {
        try {
          return await work(tx);
        } finally {
          locked = false;
          lockReleased.resolve();
        }
      }),
    } as unknown as PrismaService;

    const claim = claimCommunicationDispatch(
      prisma,
      TENANT,
      COMMUNICATION,
      ACTOR,
    );
    await governanceStarted.promise;
    let attachAccepted: boolean | undefined;
    const competingAttach = (async () => {
      if (locked) await lockReleased.promise;
      attachAccepted = status === 'draft';
    })();
    await Promise.resolve();
    expect(attachAccepted).toBeUndefined();

    continueGovernance.resolve();
    await expect(claim).resolves.toMatchObject({
      paidPermit: { recipientCount: 3 },
    });
    await competingAttach;
    expect(attachAccepted).toBe(false);
  });
});

function deferred() {
  let resolve!: () => void;
  const promise = new Promise<void>((done) => {
    resolve = done;
  });
  return { promise, resolve };
}
