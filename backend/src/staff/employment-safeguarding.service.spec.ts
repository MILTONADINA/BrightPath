import { Prisma } from '@prisma/client';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { EmploymentSafeguardingService } from './employment-safeguarding.service';
import { EmploymentComplaintService } from './employment-complaint.service';
import { EMPLOYMENT_COMPLAINT_CATEGORIES } from './employment-complaint.rules';
import {
  EmploymentSafeguardingEscalationDto,
  EmploymentSafeguardingReportDto,
} from './dto/employment-safeguarding.dto';
import { SAFEGUARDING_RECORD_EFFECT } from './employment-safeguarding.rules';
import { rolesForEmploymentCapability } from '../common/capabilities/employment.capabilities';
import { CreateEmploymentComplaintDto } from './dto/employment-complaint.dto';
import { ActorOrganizationScope } from '../common/organization-scope.helper';

const TENANT = '11111111-1111-4111-8111-111111111111';
const ORG = '22222222-2222-4222-8222-222222222222';
const REPORTER_USER = '33333333-0000-4333-8333-333333333333';
const REPORTER_STAFF = '33333333-3333-4333-8333-333333333333';
const LEAD = '44444444-4444-4444-8444-444444444444';
const REPORT = 'a1111111-1111-4111-8111-111111111111';
const INTENT = '77777777-7777-4777-8777-777777777777';
const SCOPE: ActorOrganizationScope = {
  tenantWide: false,
  organizationIds: [ORG],
};

function build(
  opts: {
    roles?: unknown[];
    reportReplay?: unknown;
    escalationReplay?: unknown;
  } = {},
) {
  const tx = {
    staff: {
      findFirst: jest.fn(({ where }) =>
        Promise.resolve(
          where.user_id === REPORTER_USER
            ? { id: REPORTER_STAFF, organization_id: ORG }
            : null,
        ),
      ),
    },
    user_roles: {
      findMany: jest
        .fn()
        .mockResolvedValue(
          opts.roles ?? [{ role: 'admin', organization_id: ORG }],
        ),
    },
    employment_safeguarding_reports: {
      findFirst: jest.fn(({ where }) =>
        Promise.resolve(
          where.id === REPORT
            ? {
                id: REPORT,
                organization_id: ORG,
                reporter_user_id: REPORTER_USER,
                reporter_staff_id: REPORTER_STAFF,
              }
            : (opts.reportReplay ?? null),
        ),
      ),
      create: jest.fn(({ data }) => Promise.resolve({ id: REPORT, ...data })),
      findMany: jest.fn().mockResolvedValue([
        { id: REPORT, created_at: new Date('2026-11-01T00:00:00Z') },
        {
          id: 'a2222222-2222-4222-8222-222222222222',
          created_at: new Date('2026-10-01T00:00:00Z'),
        },
      ]),
      count: jest.fn().mockResolvedValue(2),
    },
    employment_safeguarding_escalations: {
      findFirst: jest.fn().mockResolvedValue(opts.escalationReplay ?? null),
      create: jest.fn(({ data }) =>
        Promise.resolve({ id: 'escalation-1', ...data }),
      ),
      findMany: jest.fn().mockResolvedValue([{ report_id: REPORT }]),
    },
    audit_logs: { create: jest.fn().mockResolvedValue({}) },
  };
  const prisma: any = {
    ...tx,
    $transaction: jest.fn((cb: (t: unknown) => unknown) => cb(tx)),
  };
  return { service: new EmploymentSafeguardingService(prisma), tx };
}

const reportDto = () =>
  Object.assign(new EmploymentSafeguardingReportDto(), {
    intent_id: INTENT,
    summary_short: 'Concern raised about a supervision arrangement',
    urgency: 'urgent',
  });

const escalationDto = (over: Record<string, unknown> = {}) =>
  Object.assign(new EmploymentSafeguardingEscalationDto(), {
    intent_id: INTENT,
    route_ref: 'designated-lead-call-1',
    reason_ref: 'reason-1',
    ...over,
  });

describe('FR-016 a safeguarding report is recorded separately and contacts no external authority', () => {
  it('records the report in its own table with a value-free audit row', async () => {
    const { service, tx } = build();
    const result = await service.submit(TENANT, reportDto(), REPORTER_USER);
    expect(result).toEqual({
      report: { id: REPORT, status: 'received' },
      effect: SAFEGUARDING_RECORD_EFFECT,
    });
    expect(
      tx.employment_safeguarding_reports.create.mock.calls[0][0].data,
    ).toMatchObject({
      tenant_id: TENANT,
      organization_id: ORG,
      reporter_staff_id: REPORTER_STAFF,
      urgency: 'urgent',
    });
    const audit = JSON.stringify(tx.audit_logs.create.mock.calls[0][0]);
    expect(audit).not.toContain('supervision arrangement');
    expect(
      tx.employment_safeguarding_escalations.create,
    ).not.toHaveBeenCalled();
  });

  it('an urgent report creates no escalation: escalation is a separate human act', async () => {
    const { service, tx } = build();
    await service.submit(TENANT, reportDto(), REPORTER_USER);
    expect(
      tx.employment_safeguarding_escalations.create,
    ).not.toHaveBeenCalled();
    expect(SAFEGUARDING_RECORD_EFFECT).toEqual({
      externalAuthorityContacted: false,
      providerCalled: false,
      complaintCreated: false,
    });
  });

  it('filing a complaint under any category never creates a safeguarding record or contact', async () => {
    expect(Array.from(EMPLOYMENT_COMPLAINT_CATEGORIES).length).toBeGreaterThan(
      0,
    );
    for (const category of EMPLOYMENT_COMPLAINT_CATEGORIES) {
      // The complaint transaction exposes no safeguarding, escalation or provider surface:
      // any attempt to write one would call a missing method and fail.
      const tx = {
        staff: {
          findFirst: jest
            .fn()
            .mockResolvedValue({ id: REPORTER_STAFF, organization_id: ORG }),
        },
        employment_complaints: {
          findFirst: jest.fn().mockResolvedValue(null),
          create: jest.fn(({ data }) =>
            Promise.resolve({ id: 'complaint-1', ...data }),
          ),
        },
        audit_logs: { create: jest.fn().mockResolvedValue({}) },
      };
      const prisma: any = {
        $transaction: jest.fn((cb: (t: unknown) => unknown) => cb(tx)),
      };
      const complaints = new EmploymentComplaintService(prisma);
      const dto = Object.assign(new CreateEmploymentComplaintDto(), {
        intent_id: INTENT,
        category,
        allegation_ref: 'allegation-1',
      });
      await expect(
        complaints.submit(TENANT, dto, REPORTER_USER),
      ).resolves.toMatchObject({ category });
      expect(Object.keys(tx)).not.toContain(
        'employment_safeguarding_escalations',
      );
    }
  });

  it('records a separately authorized escalation with explicit custody and no contact', async () => {
    const { service, tx } = build();
    const result = await service.escalate(
      REPORT,
      TENANT,
      SCOPE,
      escalationDto({
        evidence_custody_ref: 'custody-1',
        evidence_custodian_user_id: LEAD,
      }),
      LEAD,
    );
    expect(result.effect).toEqual(SAFEGUARDING_RECORD_EFFECT);
    expect(
      tx.employment_safeguarding_escalations.create.mock.calls[0][0].data,
    ).toMatchObject({
      tenant_id: TENANT,
      organization_id: ORG,
      report_id: REPORT,
      escalated_by: LEAD,
      evidence_custody_ref: 'custody-1',
      evidence_custodian_user_id: LEAD,
    });
    expect(tx.employment_safeguarding_reports.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          id: REPORT,
          tenant_id: TENANT,
          organization_id: { in: [ORG] },
        },
      }),
    );
  });

  it('refuses custody with only one of its two fields', async () => {
    const { service, tx } = build();
    let code: string | undefined;
    try {
      await service.escalate(
        REPORT,
        TENANT,
        SCOPE,
        escalationDto({ evidence_custody_ref: 'c' }),
        LEAD,
      );
    } catch (error: any) {
      code = error.getResponse().code;
    }
    expect(code).toBe('VALIDATION.FIELD_INVALID');
    expect(
      tx.employment_safeguarding_escalations.create,
    ).not.toHaveBeenCalled();
  });

  it('refuses the reporter escalating their own report and a stale escalation authority', async () => {
    await expect(
      build().service.escalate(
        REPORT,
        TENANT,
        SCOPE,
        escalationDto(),
        REPORTER_USER,
      ),
    ).rejects.toMatchObject({
      response: { code: 'EMPLOYMENT.ACTOR.CONFLICTED' },
    });
    const stale = build({ roles: [{ role: 'teacher', organization_id: ORG }] });
    await expect(
      stale.service.escalate(REPORT, TENANT, SCOPE, escalationDto(), LEAD),
    ).rejects.toMatchObject({
      response: { code: 'OPERATION.NOT_PERMITTED' },
    });
    expect(
      stale.tx.employment_safeguarding_escalations.create,
    ).not.toHaveBeenCalled();
  });

  it('escalation is a separately granted capability, not report intake', () => {
    expect(
      rolesForEmploymentCapability('employment.safeguarding.escalate').length,
    ).toBeGreaterThan(0);
    expect(
      rolesForEmploymentCapability('employment.safeguarding.unknown'),
    ).toEqual([]);
  });
});

describe('US-16.1 the reporter sees status only and a duplicate intake keeps one report', () => {
  it('refuses a reused intake intent whose summary or urgency differs', async () => {
    const stored = {
      id: REPORT,
      summary_short: 'other summary',
      urgency: 'routine',
    };
    const { service, tx } = build({ reportReplay: stored });
    await expect(
      service.submit(TENANT, reportDto(), REPORTER_USER),
    ).rejects.toMatchObject({
      response: { code: 'EMPLOYMENT.INTENT.CONFLICT' },
    });
    expect(tx.employment_safeguarding_reports.create).not.toHaveBeenCalled();
  });

  it('returns the stored escalation when the same intent is replayed', async () => {
    const stored = { id: 'escalation-1', report_id: REPORT, intent_id: INTENT };
    const { service, tx } = build({ escalationReplay: stored });
    await expect(
      service.escalate(REPORT, TENANT, SCOPE, escalationDto(), LEAD),
    ).resolves.toMatchObject({
      escalation: stored,
      effect: SAFEGUARDING_RECORD_EFFECT,
    });
    expect(
      tx.employment_safeguarding_escalations.create,
    ).not.toHaveBeenCalled();
  });

  it('refuses an escalation intent already stored for another report', async () => {
    const { service } = build({
      escalationReplay: { report_id: 'other-report', intent_id: INTENT },
    });
    await expect(
      service.escalate(REPORT, TENANT, SCOPE, escalationDto(), LEAD),
    ).rejects.toMatchObject({
      response: { code: 'EMPLOYMENT.INTENT.CONFLICT' },
    });
  });

  it('maps a unique-constraint failure inside the transaction to an intent conflict', async () => {
    const { service } = build();
    const prisma = (
      service as unknown as { prisma: { $transaction: jest.Mock } }
    ).prisma;
    prisma.$transaction.mockRejectedValueOnce(
      new Prisma.PrismaClientKnownRequestError('Unique constraint failed', {
        code: 'P2002',
        clientVersion: 'test',
      }),
    );
    await expect(
      service.submit(TENANT, reportDto(), REPORTER_USER),
    ).rejects.toMatchObject({
      response: { code: 'EMPLOYMENT.INTENT.CONFLICT' },
    });
    prisma.$transaction.mockRejectedValueOnce(new Error('db down'));
    await expect(
      service.submit(TENANT, reportDto(), REPORTER_USER),
    ).rejects.toThrow('db down');
  });

  it('replays the same intake intent without a second write', async () => {
    const stored = {
      id: REPORT,
      summary_short: reportDto().summary_short,
      urgency: 'urgent',
    };
    const { service, tx } = build({ reportReplay: stored });
    await expect(
      service.submit(TENANT, reportDto(), REPORTER_USER),
    ).resolves.toMatchObject({
      report: { id: REPORT, status: 'received' },
    });
    expect(tx.employment_safeguarding_reports.create).not.toHaveBeenCalled();
  });

  it("lists only the reporter's own reports as id and status, keyset-paginated", async () => {
    const { service, tx } = build();
    const page = await service.listMine(TENANT, { limit: 1 }, REPORTER_USER);
    expect(page.data).toEqual([{ id: REPORT, status: 'escalated' }]);
    expect(page.meta.hasMore).toBe(true);
    const args = tx.employment_safeguarding_reports.findMany.mock.calls[0][0];
    expect(args.where).toEqual({
      tenant_id: TENANT,
      organization_id: ORG,
      reporter_staff_id: REPORTER_STAFF,
    });
    expect(args.take).toBe(2);
  });

  it('a report body cannot carry a complaint category or external-contact flag', async () => {
    const dto = plainToInstance(EmploymentSafeguardingReportDto, {
      ...reportDto(),
      category: 'conduct_concern',
      notify_authority: true,
    });
    const errors = await validate(dto, {
      whitelist: true,
      forbidNonWhitelisted: true,
    });
    expect(errors.map((e) => e.property).sort()).toEqual([
      'category',
      'notify_authority',
    ]);
  });
});
