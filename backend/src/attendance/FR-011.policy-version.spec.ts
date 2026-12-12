// Row FR-011 (BP-ATTENDANCE-POLICY-001, BP-ATTENDANCE-POLICY-AC-001; FR-012,
// LB-07-ATTENDANCE, Blueprint Reconciliation C11).
// A school publishes or supersedes its attendance policy as one version. A
// duplicate or ill-formed configured_session_id, an invalid status, a
// default-present setting, an in-use version change and a rollback are refused
// or preserve the prior aggregate interpretation; disabled bulk and status
// operations stay absent from the API.
import { Prisma } from '@prisma/client';
import { Test, TestingModule } from '@nestjs/testing';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { AttendancePolicyService } from './attendance-policy.service';
import { PrismaService } from '../prisma/prisma.service';
import { WorkflowTransitionService } from '../common/workflow-contract/workflow-transition.service';
import { ErrorCode } from '../common/errors/error-codes';
import { resolveAttendanceScope } from './attendance-organization-scope.helper';
import { policyConfigurationPlain } from './attendance-policy.helper';
import { assertMarksEnabled } from './attendance-status-enablement.helper';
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
const DRAFT_INTENT = '66666666-6666-4666-8666-666666666666';
const PUBLISH_INTENT = '77777777-7777-4777-8777-777777777777';

const STRICT = { whitelist: true, forbidNonWhitelisted: true };

const draftPlain = (configuration: Record<string, unknown>) => ({
  intent_id: DRAFT_INTENT,
  configuration,
});

const validateDraft = (configuration: Record<string, unknown>) =>
  validate(
    plainToInstance(CreatePolicyDraftDto, draftPlain(configuration)),
    STRICT,
  );

const policyRow = (overrides: Record<string, unknown> = {}) => ({
  id: VERSION,
  version_no: 2,
  status: 'draft',
  configuration: {
    sessions: [{ id: 'morning' }, { id: 'afternoon' }],
    statuses: ['PRESENT', 'ABSENT'],
  },
  published_by: null,
  published_at: null,
  created_at: new Date('2026-11-10T06:00:00Z'),
  draft_intent_id: DRAFT_INTENT,
  publish_intent_id: null,
  ...overrides,
});

describe('FR-011 attendance policy is one published version', () => {
  const prisma = {
    attendance_policy_versions: {
      findFirst: jest.fn(),
      findMany: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
      updateMany: jest.fn(),
    },
    attendance_sessions: { update: jest.fn(), updateMany: jest.fn() },
    attendance_commits: { update: jest.fn(), updateMany: jest.fn() },
    $executeRaw: jest.fn(),
    // Feature 94 (US-94.3): publish and its TransitionRecord share one transaction.
    transition_records: {
      findFirst: jest.fn().mockResolvedValue(null),
      create: jest.fn().mockResolvedValue({ id: 'transition-record-1' }),
    },
    $transaction: jest.fn(),
    audit_logs: { create: jest.fn().mockResolvedValue({ id: 'audit-1' }) },
    ...auditFactsTableFake(),
    schools: { findFirst: jest.fn().mockResolvedValue({ id: 'school-1' }) },
  };
  let service: AttendancePolicyService;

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
  });

  it('publishes and supersedes in one database call, rewriting no session or commit', async () => {
    prisma.attendance_policy_versions.findFirst
      .mockResolvedValueOnce(policyRow())
      .mockResolvedValueOnce(
        policyRow({
          status: 'published',
          published_by: ACTOR,
          published_at: new Date('2026-11-10T07:00:00Z'),
          publish_intent_id: PUBLISH_INTENT,
        }),
      );
    prisma.$executeRaw.mockResolvedValueOnce(1);

    const view = await service.publish(ACTOR, TENANT, TENANT_WIDE, VERSION, {
      intent_id: PUBLISH_INTENT,
    });

    expect(view.status).toBe('published');
    // The publish call, then the audit chain lock (feature 15 FR-003).
    expect(prisma.$executeRaw).toHaveBeenCalledTimes(2);
    expect(prisma.$executeRaw.mock.calls[0][0].join('')).toContain(
      'attendance_policy_publish',
    );
    // Sessions keep the policy_version_id they were opened against.
    expect(prisma.attendance_sessions.update).not.toHaveBeenCalled();
    expect(prisma.attendance_sessions.updateMany).not.toHaveBeenCalled();
    expect(prisma.attendance_commits.updateMany).not.toHaveBeenCalled();
    expect(prisma.attendance_policy_versions.update).not.toHaveBeenCalled();
  });

  it('refuses a duplicate configured_session_id in a draft at the DTO boundary', async () => {
    const errors = await validateDraft({
      sessions: [{ id: 'morning' }, { id: 'morning' }],
      statuses: ['PRESENT'],
    });
    expect(errors.length).toBeGreaterThan(0);
  });

  it('refuses a duplicate configured_session_id at publication as ATTENDANCE_POLICY_INVALID', async () => {
    prisma.attendance_policy_versions.findFirst.mockResolvedValueOnce(
      policyRow({
        configuration: {
          sessions: [{ id: 'morning' }, { id: 'morning' }],
          statuses: ['PRESENT'],
        },
      }),
    );
    prisma.$executeRaw.mockRejectedValueOnce(
      new Error('attendance.policy_session_duplicate'),
    );

    await expect(
      service.publish(ACTOR, TENANT, TENANT_WIDE, VERSION, {
        intent_id: PUBLISH_INTENT,
      }),
    ).rejects.toMatchObject({ code: ErrorCode.ATTENDANCE_POLICY_INVALID });
  });

  it('refuses an ill-formed configured_session_id', async () => {
    for (const id of ['Morning', '1st', '', 'a'.repeat(65), 'with space']) {
      const errors = await validateDraft({
        sessions: [{ id }],
        statuses: ['PRESENT'],
      });
      expect(errors.length).toBeGreaterThan(0);
    }
  });

  it('refuses UNMARKED and unknown statuses, and an invalid stored status at publication', async () => {
    for (const status of ['UNMARKED', 'LATE', 'present']) {
      const errors = await validateDraft({
        sessions: [{ id: 'morning' }],
        statuses: [status],
      });
      expect(errors.length).toBeGreaterThan(0);
    }
    prisma.attendance_policy_versions.findFirst.mockResolvedValueOnce(
      policyRow(),
    );
    prisma.$executeRaw.mockRejectedValueOnce(
      new Error('attendance.policy_status_invalid'),
    );
    await expect(
      service.publish(ACTOR, TENANT, TENANT_WIDE, VERSION, {
        intent_id: PUBLISH_INTENT,
      }),
    ).rejects.toMatchObject({ code: ErrorCode.ATTENDANCE_POLICY_INVALID });
  });

  it('has no default-present setting: such a key is refused and never stored', async () => {
    const errors = await validateDraft({
      sessions: [{ id: 'morning' }],
      statuses: ['PRESENT', 'ABSENT'],
      default_status: 'PRESENT',
    });
    expect(errors.length).toBeGreaterThan(0);

    const stored = policyConfigurationPlain(
      plainToInstance(AttendancePolicyConfigurationDto, {
        sessions: [{ id: 'morning' }],
        statuses: ['PRESENT'],
      }),
    );
    expect(Object.keys(stored ?? {}).sort()).toEqual(['sessions', 'statuses']);
  });

  it('keeps bulk marking absent: a bulk setting is not part of the policy contract', async () => {
    for (const key of ['bulk', 'bulk_present', 'mark_all_present']) {
      const errors = await validateDraft({
        sessions: [{ id: 'morning' }],
        statuses: ['PRESENT'],
        [key]: true,
      });
      expect(errors.length).toBeGreaterThan(0);
    }
  });

  it('keeps a disabled status absent: a mark the policy does not enable is refused', () => {
    const configuration = {
      sessions: [{ id: 'morning' }],
      statuses: ['PRESENT', 'ABSENT'],
    };
    expect(() =>
      assertMarksEnabled(configuration, [{ status: 'EXCUSED' }]),
    ).toThrow(
      expect.objectContaining({
        code: ErrorCode.ATTENDANCE_STATUS_NOT_ENABLED,
      }),
    );
    expect(() =>
      assertMarksEnabled(configuration, [{ status: 'PRESENT' }]),
    ).not.toThrow();
  });

  it('refuses a rollback: a superseded version cannot be republished', async () => {
    prisma.attendance_policy_versions.findFirst.mockResolvedValueOnce(
      policyRow({ status: 'superseded', publish_intent_id: DRAFT_INTENT }),
    );

    await expect(
      service.publish(ACTOR, TENANT, TENANT_WIDE, VERSION, {
        intent_id: PUBLISH_INTENT,
      }),
    ).rejects.toMatchObject({ code: ErrorCode.ATTENDANCE_POLICY_NOT_DRAFT });
    expect(prisma.$executeRaw).not.toHaveBeenCalled();
  });

  it('refuses to republish the version in use as a new change', async () => {
    prisma.attendance_policy_versions.findFirst.mockResolvedValueOnce(
      policyRow({ status: 'published', publish_intent_id: DRAFT_INTENT }),
    );

    await expect(
      service.publish(ACTOR, TENANT, TENANT_WIDE, VERSION, {
        intent_id: PUBLISH_INTENT,
      }),
    ).rejects.toMatchObject({ code: ErrorCode.ATTENDANCE_POLICY_NOT_DRAFT });
    expect(prisma.$executeRaw).not.toHaveBeenCalled();
  });

  it('drafts a change as a new version number, never editing the published one', async () => {
    prisma.attendance_policy_versions.findFirst
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce({ version_no: 2 });
    prisma.attendance_policy_versions.create.mockResolvedValueOnce(
      policyRow({ version_no: 3 }),
    );

    await service.createDraft(
      ACTOR,
      TENANT,
      TENANT_WIDE,
      plainToInstance(
        CreatePolicyDraftDto,
        draftPlain({ sessions: [{ id: 'morning' }], statuses: ['PRESENT'] }),
      ),
    );

    const data = prisma.attendance_policy_versions.create.mock.calls[0][0].data;
    expect(data).toMatchObject({
      tenant_id: TENANT,
      organization_id: ORG,
      version_no: 3,
      status: 'draft',
    });
    expect(prisma.attendance_policy_versions.update).not.toHaveBeenCalled();
    expect(prisma.attendance_policy_versions.updateMany).not.toHaveBeenCalled();
  });

  it('returns the draft that won a unique-intent race', async () => {
    const winner = policyRow({
      version_no: 4,
      configuration: { sessions: [{ id: 'morning' }], statuses: ['PRESENT'] },
    });
    prisma.attendance_policy_versions.findFirst
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce({ version_no: 3 })
      .mockResolvedValueOnce(winner);
    prisma.attendance_policy_versions.create.mockRejectedValueOnce(
      new Prisma.PrismaClientKnownRequestError('dup', {
        code: 'P2002',
        clientVersion: 'test',
      }),
    );
    const view = await service.createDraft(
      ACTOR,
      TENANT,
      TENANT_WIDE,
      plainToInstance(
        CreatePolicyDraftDto,
        draftPlain({ sessions: [{ id: 'morning' }], statuses: ['PRESENT'] }),
      ),
    );
    expect(view.version_no).toBe(4);
  });

  it('conflicts when a unique race has no matching intent draft', async () => {
    prisma.attendance_policy_versions.findFirst
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce({ version_no: 3 })
      .mockResolvedValueOnce(null);
    prisma.attendance_policy_versions.create.mockRejectedValueOnce(
      new Prisma.PrismaClientKnownRequestError('dup', {
        code: 'P2002',
        clientVersion: 'test',
      }),
    );
    await expect(
      service.createDraft(
        ACTOR,
        TENANT,
        TENANT_WIDE,
        plainToInstance(
          CreatePolicyDraftDto,
          draftPlain({ sessions: [{ id: 'morning' }], statuses: ['PRESENT'] }),
        ),
      ),
    ).rejects.toMatchObject({
      code: ErrorCode.ATTENDANCE_POLICY_VERSION_CONFLICT,
    });
  });

  it('rethrows a draft failure that is not a unique violation', async () => {
    prisma.attendance_policy_versions.findFirst
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce({ version_no: 1 });
    prisma.attendance_policy_versions.create.mockRejectedValueOnce(
      new Error('db down'),
    );
    await expect(
      service.createDraft(
        ACTOR,
        TENANT,
        TENANT_WIDE,
        plainToInstance(
          CreatePolicyDraftDto,
          draftPlain({ sessions: [{ id: 'morning' }], statuses: ['PRESENT'] }),
        ),
      ),
    ).rejects.toThrow('db down');
  });

  it('refuses publish when the version disappears inside the transaction', async () => {
    prisma.attendance_policy_versions.findFirst.mockResolvedValueOnce(
      policyRow(),
    );
    prisma.$executeRaw.mockResolvedValueOnce(1);
    await expect(
      service.publish(ACTOR, TENANT, TENANT_WIDE, VERSION, {
        intent_id: PUBLISH_INTENT,
      }),
    ).rejects.toMatchObject({ code: ErrorCode.ATTENDANCE_POLICY_NOT_FOUND });
  });
});
