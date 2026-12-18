import { readFileSync } from 'fs';
import { join } from 'path';
import { plainToInstance } from 'class-transformer';
import { Test } from '@nestjs/testing';
import { AttendanceCorrectionService } from './attendance-correction.service';
import { PrismaService } from '../prisma/prisma.service';
import { CorrectAttendanceMarkDto } from './dto/attendance-correction.dto';
import { currentAssessmentGradeWhere } from '../grades/grades-learner-visibility.helper';
import {
  consumeAttendanceMarkAuthorization,
  createAttendanceMarkAuthorization,
} from './attendance-mark-authorization.helper';
import {
  ACTOR,
  COMMIT,
  INTENT,
  LEARNER_A,
  ORG,
  POLICY,
  SESSION,
  TENANT,
  commitRow,
} from './attendance-commit-fixture.spec-helper';
import { auditFactsFake } from '../audit/integrity/testing/audit-facts.spec-helper';

const COHORT = '33333333-3333-4333-8333-333333333333';

/** Every where/data object handed to any doubled model method. */
function recordedArgs(client: Record<string, any>) {
  const out: { model: string; method: string; arg: any }[] = [];
  for (const [model, api] of Object.entries(client)) {
    if (typeof api !== 'object' || !api) continue;
    for (const [method, fn] of Object.entries<any>(api)) {
      for (const [arg] of fn.mock?.calls ?? []) {
        out.push({ model, method, arg });
      }
    }
  }
  return out;
}

function assertSchoolScope(calls: ReturnType<typeof recordedArgs>) {
  for (const { model, method, arg } of calls) {
    const scope = (arg.where ?? arg.data) as Record<string, unknown>;
    expect({ model, tenant: scope.tenant_id }).toEqual({
      model,
      tenant: TENANT,
    });
    // Only the tenant-wide chain head is exempt, not arbitrary audit reads.
    if (
      model !== 'attendance_commits' &&
      model !== 'classes' &&
      !(
        model === 'audit_facts' &&
        method === 'findFirst' &&
        JSON.stringify(arg) ===
          JSON.stringify({
            where: { tenant_id: TENANT },
            orderBy: { sequence: 'desc' },
            select: { sequence: true, hash: true },
          })
      )
    ) {
      expect({
        model,
        org: model === 'audit_logs' ? scope.school_id : scope.organization_id,
      }).toEqual({
        model,
        org: model === 'audit_logs' ? 'school-1' : ORG,
      });
    }
  }
}

it('rejects an injected tenant-only non-head audit lookup', () => {
  const prisma = auditFactsFake();
  prisma.audit_facts.findFirst({
    where: { tenant_id: TENANT, audit_event_id: 'audit-1' },
    select: { audit_event_id: true },
  });
  expect(() => assertSchoolScope(recordedArgs(prisma))).toThrow();
});

/**
 * features/feature-01 FR-016 (INV-TENANCY-001, INV-AUTHZ-022) over the real
 * attendance correction service: every attendance query and write carries the
 * tenant and the school leaf. Only Prisma is doubled.
 */
describe('feature 01 FR-016 NOT_PROVEN (attendance half only; the grade predicate carries no school leaf, see FR-016.feature-01-scope.spec.ts) row proof', () => {
  it('INV-AUTHZ-022 INV-TENANCY-001 FR-016 NOT_PROVEN (the row also covers grades, whose live model has no organization_id leaf; see FR-016.feature-01-scope.spec.ts) (school leaf on the configured attendance path; the legacy attendance_records/attendance_entries half is proven in FR-016.legacy-attendance-leaf.spec.ts): an attendance correction resolves commit, session, class, policy and mark inside the tenant and school, appends with both predicates, and consumes one frozen authorization snapshot', async () => {
    const prisma = {
      audit_logs: { create: jest.fn().mockResolvedValue({ id: 'audit-1' }) },
      ...auditFactsFake(),
      schools: { findFirst: jest.fn().mockResolvedValue({ id: 'school-1' }) },
      $transaction: jest.fn(async (work: (tx: object) => Promise<unknown>) =>
        work(prisma),
      ),
      attendance_commits: {
        findFirst: jest
          .fn()
          .mockResolvedValue(
            commitRow({ committed_at: new Date(), policy_version_id: POLICY }),
          ),
      },
      attendance_sessions: {
        findFirst: jest.fn().mockResolvedValue({ cohort_id: COHORT }),
      },
      classes: {
        findFirst: jest
          .fn()
          .mockResolvedValue({ organization_id: ORG, class_teacher_id: null }),
      },
      attendance_policy_versions: {
        findFirst: jest.fn().mockResolvedValue({
          configuration: {
            correction_window_days: 7,
            statuses: ['PRESENT', 'ABSENT'],
          },
        }),
      },
      attendance_commit_marks: {
        findFirst: jest.fn().mockResolvedValue({ learner_id: LEARNER_A }),
      },
      attendance_corrections: {
        findFirst: jest.fn().mockResolvedValue(null),
        create: jest.fn().mockResolvedValue({
          id: COMMIT,
          commit_id: COMMIT,
          learner_id: LEARNER_A,
          intent_id: INTENT,
          version_no: 2,
          status: 'ABSENT',
          reason: 'late reconciliation',
          policy_version_id: POLICY,
          corrected_by: ACTOR,
          corrected_at: new Date(),
        }),
      },
    };
    const module = await Test.createTestingModule({
      providers: [
        AttendanceCorrectionService,
        { provide: PrismaService, useValue: prisma },
      ],
    }).compile();
    const service = module.get(AttendanceCorrectionService);

    const view = await service.correct(
      ACTOR,
      TENANT,
      [
        {
          organizationId: ORG,
          role: 'school_administrator',
          capability: INTENT as never,
        },
      ],
      COMMIT,
      plainToInstance(CorrectAttendanceMarkDto, {
        intent_id: INTENT,
        learner_id: LEARNER_A,
        status: 'ABSENT',
        reason: 'late reconciliation',
        base_version_no: 1,
      }),
    );
    expect(view).toMatchObject({ version_no: 2 });

    const calls = recordedArgs(prisma);
    expect(calls.length).toBeGreaterThanOrEqual(6);
    assertSchoolScope(calls);
    expect(
      prisma.attendance_corrections.create.mock.calls[0][0].data,
    ).toMatchObject({
      tenant_id: TENANT,
      organization_id: ORG,
      commit_id: COMMIT,
    });

    // The grade half of the row: the current-assessment predicate carries the
    // tenant and the assessment but no school leaf.
    expect(currentAssessmentGradeWhere(SESSION, TENANT)).toMatchObject({
      tenant_id: TENANT,
      assessment_id: SESSION,
    });
    expect(
      Object.keys(currentAssessmentGradeWhere(SESSION, TENANT)),
    ).not.toContain('organization_id');
    const schema = readFileSync(
      join(__dirname, '../../prisma/schema.prisma'),
      'utf8',
    );
    const grades = schema.match(/model grades \{[^}]*\}/)?.[0] ?? '';
    expect(grades).toContain('tenant_id');
    // The grades model now carries the school leaf (migration 20261123190000).
    expect(grades).toContain('organization_id');

    // INV-AUTHZ-022: the attendance half consumes one frozen request snapshot.
    const snapshot = createAttendanceMarkAuthorization({
      userId: ACTOR,
      tenantId: TENANT,
      authorizedRoleRows: [{ role: 'teacher', organization_id: ORG }],
      organizationScope: { tenantWide: false, organizationIds: [ORG] },
    });
    expect(Object.isFrozen(snapshot)).toBe(true);
    expect(Object.isFrozen(snapshot.organizationScope.organizationIds)).toBe(
      true,
    );
    expect(consumeAttendanceMarkAuthorization(snapshot)).toBe(snapshot);
    expect(() =>
      consumeAttendanceMarkAuthorization({
        ...snapshot,
        organizationScope: { tenantWide: true, organizationIds: [] },
      } as never),
    ).toThrow();
  });
});
