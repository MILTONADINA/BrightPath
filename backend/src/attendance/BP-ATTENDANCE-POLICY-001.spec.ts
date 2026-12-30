// Row BP-ATTENDANCE-POLICY-001 (FR-011, FR-012; LB-07-ATTENDANCE).
// Guards asserted: no default policy (publish refuses without configuration), draft
// creation and publication are idempotent by intent, a published version is never
// rewritten (publishing supersedes the previous one), duplicate sessions and
// UNMARKED statuses are refused, and every read and write is scoped to tenant AND school.
import { Test, TestingModule } from '@nestjs/testing';
import { Prisma } from '@prisma/client';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { AttendancePolicyService } from './attendance-policy.service';
import { PrismaService } from '../prisma/prisma.service';
import { WorkflowTransitionService } from '../common/workflow-contract/workflow-transition.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { resolveAttendanceScope } from './attendance-organization-scope.helper';
import {
  AttendancePolicyConfigurationDto,
  CreatePolicyDraftDto,
} from './dto/attendance-policy.dto';
import { auditFactsTableFake } from '../audit/integrity/testing/audit-facts.spec-helper';

jest.mock('./attendance-organization-scope.helper', () => ({
  ...jest.requireActual('./attendance-organization-scope.helper'),
  resolveAttendanceScope: jest.fn(),
}));

const TENANT = '11111111-1111-4111-8111-111111111111';
const TENANT_WIDE = { tenantWide: true, organizationIds: [] as string[] };
const ORG = '22222222-2222-4222-8222-222222222222';
const ACTOR = '44444444-4444-4444-8444-444444444444';
const VERSION = '55555555-5555-4555-8555-555555555555';
const INTENT = '66666666-6666-4666-8666-666666666666';
const OTHER_INTENT = '77777777-7777-4777-8777-777777777777';

const config = (overrides: Record<string, unknown> = {}) =>
  plainToInstance(AttendancePolicyConfigurationDto, {
    sessions: [{ id: 'morning' }, { id: 'afternoon' }],
    statuses: ['PRESENT', 'ABSENT', 'EXCUSED'],
    ...overrides,
  });

const draftDto = (configuration?: AttendancePolicyConfigurationDto) =>
  Object.assign(new CreatePolicyDraftDto(), {
    intent_id: INTENT,
    configuration,
  });

const policyRow = (overrides: Record<string, unknown> = {}) => ({
  id: VERSION,
  version_no: 1,
  status: 'draft',
  configuration: { sessions: [{ id: 'morning' }], statuses: ['PRESENT'] },
  published_by: null,
  published_at: null,
  created_at: new Date('2026-11-10T06:00:00Z'),
  draft_intent_id: INTENT,
  publish_intent_id: null,
  ...overrides,
});

describe('BP-ATTENDANCE-POLICY-001 attendance policy versions', () => {
  let service: AttendancePolicyService;
  const prisma = {
    attendance_policy_versions: {
      findFirst: jest.fn(),
      findFirstOrThrow: jest.fn(),
      findMany: jest.fn(),
      create: jest.fn(),
    },
    $executeRaw: jest.fn(),
    // Feature 94: publish and its TransitionRecord share one transaction.
    transition_records: {
      findFirst: jest.fn().mockResolvedValue(null),
      create: jest.fn().mockResolvedValue({ id: 'transition-record-1' }),
    },
    $transaction: jest.fn(),
    audit_logs: { create: jest.fn().mockResolvedValue({ id: 'audit-1' }) },
    ...auditFactsTableFake(),
    schools: { findFirst: jest.fn().mockResolvedValue({ id: 'school-1' }) },
  };

  beforeEach(async () => {
    jest.clearAllMocks();
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AttendancePolicyService,
        { provide: PrismaService, useValue: prisma },
        WorkflowTransitionService,
      ],
    }).compile();
    prisma.$transaction.mockImplementation(
      (fn: (tx: typeof prisma) => Promise<unknown>) => fn(prisma),
    );
    service = module.get(AttendancePolicyService);
    (resolveAttendanceScope as jest.Mock).mockResolvedValue({
      tenantId: TENANT,
      organizationId: ORG,
    });
    prisma.attendance_policy_versions.findFirst.mockResolvedValue(null);
    prisma.attendance_policy_versions.create.mockResolvedValue(policyRow());
  });

  it('drafts a version with the school configuration and no default', async () => {
    await service.createDraft(ACTOR, TENANT, TENANT_WIDE, draftDto(config()));

    const data = prisma.attendance_policy_versions.create.mock.calls[0][0].data;
    expect(data).toMatchObject({
      tenant_id: TENANT,
      organization_id: ORG,
      status: 'draft',
      version_no: 1,
      draft_intent_id: INTENT,
    });
    expect(data.configuration).toEqual({
      sessions: [{ id: 'morning' }, { id: 'afternoon' }],
      statuses: ['PRESENT', 'ABSENT', 'EXCUSED'],
    });
  });

  it('stores no configuration when the school supplies none, so publication refuses', async () => {
    await service.createDraft(ACTOR, TENANT, TENANT_WIDE, draftDto(undefined));

    const data = prisma.attendance_policy_versions.create.mock.calls[0][0].data;
    expect(data.configuration).toBe(Prisma.DbNull);
  });

  it('refuses UNMARKED and an empty session list at the DTO boundary', async () => {
    const unmarked = await validate(config({ statuses: ['UNMARKED'] }));
    expect(unmarked.some((e) => e.property === 'statuses')).toBe(true);

    const noSessions = await validate(config({ sessions: [] }));
    expect(noSessions.some((e) => e.property === 'sessions')).toBe(true);

    const badWindow = await validate(config({ correction_window_days: 366 }));
    expect(badWindow.some((e) => e.property === 'correction_window_days')).toBe(
      true,
    );
  });

  it('replays the same draft intent as the same version, with no second draft', async () => {
    prisma.attendance_policy_versions.findFirst.mockResolvedValueOnce(
      policyRow({
        configuration: {
          statuses: ['PRESENT', 'ABSENT', 'EXCUSED'],
          sessions: [{ id: 'morning' }, { id: 'afternoon' }],
        },
      }),
    );

    const view = await service.createDraft(
      ACTOR,
      TENANT,
      TENANT_WIDE,
      draftDto(config()),
    );

    expect(view.id).toBe(VERSION);
    expect(prisma.attendance_policy_versions.create).not.toHaveBeenCalled();
  });

  it('refuses a draft intent reused with a different configuration as ATTENDANCE_INTENT_CONFLICT', async () => {
    prisma.attendance_policy_versions.findFirst.mockResolvedValueOnce(
      policyRow(),
    );

    await expect(
      service.createDraft(ACTOR, TENANT, TENANT_WIDE, draftDto(config())),
    ).rejects.toMatchObject({
      code: ErrorCode.ATTENDANCE_INTENT_CONFLICT,
    });
    expect(prisma.attendance_policy_versions.create).not.toHaveBeenCalled();
  });

  it('scopes every draft lookup to the caller tenant AND school', async () => {
    await service.createDraft(ACTOR, TENANT, TENANT_WIDE, draftDto(config()));

    expect(prisma.attendance_policy_versions.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          tenant_id: TENANT,
          organization_id: ORG,
        }),
      }),
    );
  });

  it('publishes through the database function with the intent and returns the published version', async () => {
    prisma.attendance_policy_versions.findFirst
      .mockResolvedValueOnce(policyRow())
      .mockResolvedValueOnce(
        policyRow({
          status: 'published',
          published_by: ACTOR,
          published_at: new Date('2026-11-10T07:00:00Z'),
          publish_intent_id: OTHER_INTENT,
        }),
      );
    prisma.$executeRaw.mockResolvedValueOnce(1);

    const view = await service.publish(ACTOR, TENANT, TENANT_WIDE, VERSION, {
      intent_id: OTHER_INTENT,
    });

    // The publish call, then the audit chain lock (feature 15 FR-003).
    expect(prisma.$executeRaw).toHaveBeenCalledTimes(2);
    const values = prisma.$executeRaw.mock.calls[0].slice(1);
    expect(values).toEqual(
      expect.arrayContaining([TENANT, ORG, VERSION, ACTOR, OTHER_INTENT]),
    );
    expect(view.status).toBe('published');
  });

  it('refuses publication without configuration as ATTENDANCE_POLICY_NOT_CONFIGURED (no default policy)', async () => {
    prisma.attendance_policy_versions.findFirst.mockResolvedValueOnce(
      policyRow({ configuration: null }),
    );
    prisma.$executeRaw.mockRejectedValueOnce(
      new Error('attendance.policy_not_configured'),
    );

    await expect(
      service.publish(ACTOR, TENANT, TENANT_WIDE, VERSION, {
        intent_id: OTHER_INTENT,
      }),
    ).rejects.toMatchObject({
      code: ErrorCode.ATTENDANCE_POLICY_NOT_CONFIGURED,
    });
  });

  it('refuses to publish a version that is not a draft', async () => {
    prisma.attendance_policy_versions.findFirst.mockResolvedValueOnce(
      policyRow({ status: 'superseded', publish_intent_id: OTHER_INTENT }),
    );

    await expect(
      service.publish(ACTOR, TENANT, TENANT_WIDE, VERSION, {
        intent_id: INTENT,
      }),
    ).rejects.toMatchObject({
      code: ErrorCode.ATTENDANCE_POLICY_NOT_DRAFT,
    });
    expect(prisma.$executeRaw).not.toHaveBeenCalled();
  });

  it('replays the same publish intent as the version it already published, with no second publication', async () => {
    prisma.attendance_policy_versions.findFirst.mockResolvedValueOnce(
      policyRow({ status: 'superseded', publish_intent_id: OTHER_INTENT }),
    );

    const view = await service.publish(ACTOR, TENANT, TENANT_WIDE, VERSION, {
      intent_id: OTHER_INTENT,
    });

    expect(view.id).toBe(VERSION);
    expect(prisma.$executeRaw).not.toHaveBeenCalled();
  });

  it('scopes the current published policy to the caller tenant AND school, and refuses when none is published', async () => {
    prisma.attendance_policy_versions.findFirst.mockResolvedValueOnce(null);

    await expect(
      service.current(ACTOR, TENANT, TENANT_WIDE),
    ).rejects.toBeInstanceOf(DomainException);
    await expect(
      service.current(ACTOR, TENANT, TENANT_WIDE),
    ).rejects.toMatchObject({
      code: ErrorCode.ATTENDANCE_POLICY_NOT_CONFIGURED,
    });
    expect(
      prisma.attendance_policy_versions.findFirst,
    ).toHaveBeenLastCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          tenant_id: TENANT,
          organization_id: ORG,
          status: 'published',
        }),
      }),
    );
  });

  it('lists versions newest first, probing one extra row to bound the page', async () => {
    prisma.attendance_policy_versions.findMany.mockResolvedValueOnce([
      policyRow({ version_no: 3 }),
      policyRow({ version_no: 2 }),
    ]);

    const page = await service.list(ACTOR, TENANT, TENANT_WIDE, { limit: 1 });

    expect(prisma.attendance_policy_versions.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          tenant_id: TENANT,
          organization_id: ORG,
        }),
        take: 2,
      }),
    );
    expect(page.meta).toEqual({ limit: 1, hasMore: true, nextCursor: '3' });
    expect(page.data).toHaveLength(1);
  });
});
