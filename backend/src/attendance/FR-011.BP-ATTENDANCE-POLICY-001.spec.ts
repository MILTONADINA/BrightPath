import 'reflect-metadata';
import { validationFields } from './validation-fields.spec-helper';
import { Test } from '@nestjs/testing';
import { AttendancePolicyService } from './attendance-policy.service';
import {
  assertMarksEnabled,
  enabledStatusesOf,
} from './attendance-status-enablement.helper';
import { resolveAttendanceScope } from './attendance-organization-scope.helper';
import { AttendanceConfiguredCommitService } from './attendance-configured-commit.service';
import { CreatePolicyDraftDto } from './dto/attendance-policy.dto';
import { resolveGrantedAttendanceCohort } from './attendance-grant-cohort.helper';
import { WorkflowTransitionService } from '../common/workflow-contract/workflow-transition.service';
import { BrightPathValidationPipe } from '../common/validation/brightpath-validation.pipe';
import { ErrorCode } from '../common/errors/error-codes';
import { PrismaService } from '../prisma/prisma.service';
import {
  ACTOR,
  ORG,
  POLICY,
  SESSION,
  TENANT,
  commitDto,
  commitHarness,
  commitRow,
} from './attendance-commit-fixture.spec-helper';

jest.mock('./attendance-organization-scope.helper', () => ({
  ...jest.requireActual('./attendance-organization-scope.helper'),
  resolveAttendanceScope: jest.fn(),
}));
jest.mock('./attendance-grant-cohort.helper', () => ({
  ...jest.requireActual('./attendance-grant-cohort.helper'),
  resolveGrantedAttendanceCohort: jest.fn(),
}));

const INTENT = '66666666-6666-4666-8666-666666666666';
const VERSION = '55555555-5555-4555-8555-555555555555';
const TENANT_WIDE = { tenantWide: true, organizationIds: [] as string[] };
const config = (over: Record<string, unknown> = {}) => ({
  sessions: [{ id: 'morning' }, { id: 'afternoon' }],
  statuses: ['PRESENT', 'ABSENT'],
  correction_window_days: 7,
  ...over,
});
const pipe = new BrightPathValidationPipe();
const draftMeta = { type: 'body' as const, metatype: CreatePolicyDraftDto };
const row = (over: Record<string, unknown> = {}) => ({
  id: VERSION,
  version_no: 1,
  status: 'published',
  configuration: config(),
  published_by: ACTOR,
  published_at: new Date('2026-11-01T00:00:00Z'),
  created_at: new Date('2026-10-30T00:00:00Z'),
  draft_intent_id: INTENT,
  publish_intent_id: null,
  ...over,
});

describe('BP-ATTENDANCE-POLICY-001 FR-011 a school publishes or supersedes its policy as one version', () => {
  it.each([
    [
      'a duplicate configured_session_id',
      config({ sessions: [{ id: 'morning' }, { id: 'morning' }] }),
      'configuration.sessions:arrayUnique',
    ],
    [
      'an upper-case configured_session_id',
      config({ sessions: [{ id: 'Morning' }] }),
      'configuration.sessions.0.id:matches',
    ],
    [
      'a configured_session_id starting with a digit',
      config({ sessions: [{ id: '1st' }] }),
      'configuration.sessions.0.id:matches',
    ],
    [
      'a 65 character configured_session_id',
      config({ sessions: [{ id: `a${'b'.repeat(64)}` }] }),
      'configuration.sessions.0.id:matches',
    ],
    [
      'no session kind',
      config({ sessions: [] }),
      'configuration.sessions:arrayMinSize',
    ],
    [
      'the UNMARKED status as an enabled status',
      config({ statuses: ['PRESENT', 'UNMARKED'] }),
      'configuration.statuses:isIn',
    ],
    [
      'an unknown status',
      config({ statuses: ['LATE'] }),
      'configuration.statuses:isIn',
    ],
    [
      'a repeated status',
      config({ statuses: ['PRESENT', 'PRESENT'] }),
      'configuration.statuses:arrayUnique',
    ],
    [
      'no enabled status',
      config({ statuses: [] }),
      'configuration.statuses:arrayMinSize',
    ],
    [
      'a negative correction window',
      config({ correction_window_days: -1 }),
      'configuration.correction_window_days:min',
    ],
    [
      'a correction window over a year',
      config({ correction_window_days: 366 }),
      'configuration.correction_window_days:max',
    ],
    [
      'an optional bulk rule',
      config({ bulk: { enabled: true } }),
      'configuration.bulk:whitelistValidation',
    ],
    [
      'a default-present rule',
      config({ default_status: 'PRESENT' }),
      'configuration.default_status:whitelistValidation',
    ],
  ])(
    'BP-ATTENDANCE-POLICY-001 FR-011: %s is refused at the boundary and no version is drafted',
    async (_label, configuration, expected) => {
      expect(
        await validationFields(
          pipe.transform({ intent_id: INTENT, configuration }, draftMeta),
        ),
      ).toEqual([expected]);
    },
  );

  it('BP-ATTENDANCE-POLICY-001 FR-011: a well-formed school configuration is accepted exactly as supplied', async () => {
    const out = (await pipe.transform(
      { intent_id: INTENT, configuration: config() },
      draftMeta,
    )) as CreatePolicyDraftDto;
    expect(out.configuration?.statuses).toEqual(['PRESENT', 'ABSENT']);
    expect(out.configuration?.sessions.map((s) => s.id)).toEqual([
      'morning',
      'afternoon',
    ]);
  });

  describe('through the real policy service', () => {
    const prisma = {
      attendance_policy_versions: {
        findFirst: jest.fn(),
        findMany: jest.fn(),
        create: jest.fn(),
        update: jest.fn(),
        updateMany: jest.fn(),
        delete: jest.fn(),
      },
      attendance_sessions: { update: jest.fn(), updateMany: jest.fn() },
      attendance_commits: { update: jest.fn(), updateMany: jest.fn() },
      $executeRaw: jest.fn(),
      transition_records: {
        findFirst: jest.fn().mockResolvedValue(null),
        create: jest.fn().mockResolvedValue({ id: 't1' }),
      },
      $transaction: jest.fn(),
    };
    let service: AttendancePolicyService;
    beforeEach(async () => {
      jest.clearAllMocks();
      service = (
        await Test.createTestingModule({
          providers: [
            AttendancePolicyService,
            { provide: PrismaService, useValue: prisma },
            WorkflowTransitionService,
          ],
        }).compile()
      ).get(AttendancePolicyService);
      prisma.$transaction.mockImplementation(
        (fn: (tx: typeof prisma) => unknown) => fn(prisma),
      );
      (resolveAttendanceScope as jest.Mock).mockResolvedValue({
        tenantId: TENANT,
        organizationId: ORG,
      });
    });

    it('BP-ATTENDANCE-POLICY-001 FR-011: superseding drafts the next version and never edits the published one in use', async () => {
      prisma.attendance_policy_versions.findFirst
        .mockResolvedValueOnce(null) // no replay of this intent
        .mockResolvedValueOnce({ version_no: 4 }); // latest version of the school
      prisma.attendance_policy_versions.create.mockResolvedValue(
        row({
          version_no: 5,
          status: 'draft',
          published_by: null,
          published_at: null,
        }),
      );
      const dto = Object.assign(new CreatePolicyDraftDto(), {
        intent_id: INTENT,
        configuration: config({ statuses: ['PRESENT', 'ABSENT', 'EXCUSED'] }),
      });
      const view = await service.createDraft(ACTOR, TENANT, TENANT_WIDE, dto);
      const data =
        prisma.attendance_policy_versions.create.mock.calls[0][0].data;
      expect(data).toMatchObject({
        tenant_id: TENANT,
        organization_id: ORG,
        version_no: 5,
        status: 'draft',
        draft_intent_id: INTENT,
      });
      expect(data.configuration.statuses).toEqual([
        'PRESENT',
        'ABSENT',
        'EXCUSED',
      ]);
      expect(view).toMatchObject({ version_no: 5, status: 'draft' });
      expect(prisma.attendance_policy_versions.update).not.toHaveBeenCalled();
      expect(
        prisma.attendance_policy_versions.updateMany,
      ).not.toHaveBeenCalled();
      expect(prisma.attendance_policy_versions.delete).not.toHaveBeenCalled();
      // Drafting touches no session or commit, so prior aggregates keep their interpretation.
      expect(prisma.attendance_sessions.update).not.toHaveBeenCalled();
      expect(prisma.attendance_commits.update).not.toHaveBeenCalled();
    });

    it('BP-ATTENDANCE-POLICY-001 FR-011: a version of a sibling school or another tenant cannot be published (not found, no transition)', async () => {
      prisma.attendance_policy_versions.findFirst.mockResolvedValue(null);
      await expect(
        service.publish(ACTOR, TENANT, TENANT_WIDE, VERSION, {
          intent_id: '77777777-7777-4777-8777-777777777777',
        }),
      ).rejects.toMatchObject({ code: ErrorCode.ATTENDANCE_POLICY_NOT_FOUND });
      expect(
        prisma.attendance_policy_versions.findFirst.mock.calls[0][0].where,
      ).toMatchObject({ id: VERSION, tenant_id: TENANT, organization_id: ORG });
      expect(prisma.$transaction).not.toHaveBeenCalled();
    });
  });

  describe('an in-use version change preserves how prior aggregates are read', () => {
    const h = commitHarness();
    let commits: AttendanceConfiguredCommitService;
    beforeEach(async () => {
      h.reset();
      (resolveGrantedAttendanceCohort as jest.Mock).mockResolvedValue(ORG);
      commits = await h.build();
    });

    it('BP-ATTENDANCE-POLICY-001 FR-011: after the school publishes a newer version, a commit on a session opened under the old one is a policy conflict naming both', async () => {
      const NEWER = '55555555-5555-4555-8555-000000000009';
      h.prisma.attendance_policy_versions.findFirst.mockResolvedValue({
        id: NEWER,
        configuration: config(),
      });
      await expect(
        commits.commit(ACTOR, TENANT, [], SESSION, commitDto()),
      ).rejects.toMatchObject({
        code: ErrorCode.ATTENDANCE_POLICY_CONFLICT,
        details: {
          session_policy_version_id: POLICY,
          current_policy_version_id: NEWER,
        },
      });
      expect(h.prisma.$transaction).not.toHaveBeenCalled();
    });

    it('BP-ATTENDANCE-POLICY-001 FR-011: a stored commit replays under its own bound policy even after the policy moved on', async () => {
      h.prisma.attendance_policy_versions.findFirst.mockResolvedValue({
        id: '55555555-5555-4555-8555-000000000009',
        configuration: config(),
      });
      h.prisma.attendance_commits.findFirst.mockResolvedValue(commitRow());
      const view = await commits.commit(
        ACTOR,
        TENANT,
        [],
        SESSION,
        commitDto(),
      );
      expect(view).toMatchObject({
        policy_version_id: POLICY,
        status: 'committed',
      });
      expect(
        h.prisma.attendance_policy_versions.findFirst,
      ).not.toHaveBeenCalled();
    });
  });

  it('BP-ATTENDANCE-POLICY-001 FR-011: a status the policy does not enable stays absent, and a policy with no status list enables none', () => {
    expect(enabledStatusesOf(null)).toEqual([]);
    expect(
      enabledStatusesOf({ sessions: [{ id: 'morning' }] } as never),
    ).toEqual([]);
    expect(enabledStatusesOf(config() as never)).toEqual(['PRESENT', 'ABSENT']);
    expect(() =>
      assertMarksEnabled(config() as never, [{ status: 'EXCUSED' }]),
    ).toThrow(
      expect.objectContaining({
        code: ErrorCode.ATTENDANCE_STATUS_NOT_ENABLED,
      }),
    );
    expect(() => assertMarksEnabled(null, [{ status: 'PRESENT' }])).toThrow(
      expect.objectContaining({
        code: ErrorCode.ATTENDANCE_STATUS_NOT_ENABLED,
      }),
    );
    expect(() =>
      assertMarksEnabled(config() as never, [
        { status: 'PRESENT' },
        { status: 'ABSENT' },
      ]),
    ).not.toThrow();
  });
});
