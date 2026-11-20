import { plainToInstance } from 'class-transformer';
import { Test } from '@nestjs/testing';
import { AttendanceCorrectionService } from './attendance-correction.service';
import { PrismaService } from '../prisma/prisma.service';
import { CorrectAttendanceMarkDto } from './dto/attendance-correction.dto';
import { currentAssessmentGradeWhere } from '../grades/grades-learner-visibility.helper';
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

/**
 * features/feature-01 FR-016 (INV-TENANCY-001, INV-AUTHZ-022) over the real
 * attendance correction service: every attendance query and write carries the
 * tenant and the school leaf. Only Prisma is doubled.
 */
describe('feature 01 FR-016 row proof', () => {
  it('INV-TENANCY-001 FR-016 NOT_PROVEN (the grade half has no school leaf: grades and assessments carry no organization_id column, so "the live grade tables need the leaf before new operations are enabled" is undecided without a schema change in supabase/migrations, outside backend/**): an attendance correction resolves commit, session, class, policy and mark inside the tenant and school, and appends with both predicates', async () => {
    const prisma = {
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
    for (const { model, arg } of calls) {
      const scope = (arg.where ?? arg.data) as Record<string, unknown>;
      expect({ model, tenant: scope.tenant_id }).toEqual({
        model,
        tenant: TENANT,
      });
      // attendance_commits is keyed by (id, tenant) and carries the leaf on
      // the row itself; `classes` is the lookup that RESOLVES the leaf, so it
      // is tenant-predicated and returns the school. Every other read and
      // write names both predicates explicitly.
      if (model !== 'attendance_commits' && model !== 'classes') {
        expect({ model, org: scope.organization_id }).toEqual({
          model,
          org: ORG,
        });
      }
    }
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
  });
});
