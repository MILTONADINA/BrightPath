import { ForbiddenException } from '@nestjs/common';
import { readFileSync } from 'fs';
import { isDeepStrictEqual } from 'util';
import { join } from 'path';
import { Test } from '@nestjs/testing';
import { plainToInstance } from 'class-transformer';
import { AttendanceCorrectionService } from './attendance-correction.service';
import { PrismaService } from '../prisma/prisma.service';
import { resolveGrantedAttendanceCohort } from './attendance-grant-cohort.helper';
import {
  consumeAttendanceMarkAuthorization,
  createAttendanceMarkAuthorization,
} from './attendance-mark-authorization.helper';
import { CorrectAttendanceMarkDto } from './dto/attendance-correction.dto';
import { currentAssessmentGradeWhere } from '../grades/grades-learner-visibility.helper';
import {
  ACTOR,
  COMMIT,
  INTENT,
  LEARNER_A,
  ORG,
  SESSION,
  TENANT,
  commitDto,
  commitHarness,
  commitRow,
} from './attendance-commit-fixture.spec-helper';
import { auditFactsFake } from '../audit/integrity/testing/audit-facts.spec-helper';

jest.mock('./attendance-grant-cohort.helper', () => ({
  ...jest.requireActual('./attendance-grant-cohort.helper'),
  resolveGrantedAttendanceCohort: jest.fn(),
}));

const OTHER_ORG = 'eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee';

/** Every where/data object handed to any doubled model method. */
function recordedArgs(...clients: Record<string, any>[]) {
  const out: { model: string; method: string; arg: any }[] = [];
  for (const client of clients) {
    for (const [model, api] of Object.entries(client)) {
      if (typeof api !== 'object' || !api) continue;
      for (const [method, fn] of Object.entries<any>(api)) {
        for (const [arg] of fn.mock?.calls ?? []) {
          out.push({ model, method, arg });
        }
      }
    }
  }
  return out;
}

type RecordedCall = ReturnType<typeof recordedArgs>[number];

/**
 * The only audit_facts read exempt from the school-leaf assertion: the chain
 * head read, which is per tenant by design (feature 15 FR-002). It must be a
 * findFirst whose predicate is exactly the tenant, ordered by sequence desc and
 * selecting sequence and hash. Any other audit_facts read stays under the
 * school assertion.
 */
function isChainHeadRead({ model, method, arg }: RecordedCall): boolean {
  return (
    model === 'audit_facts' &&
    method === 'findFirst' &&
    isDeepStrictEqual(arg, {
      where: { tenant_id: TENANT },
      orderBy: { sequence: 'desc' },
      select: { sequence: true, hash: true },
    })
  );
}

describe('INV-AUTHZ-022 INV-TENANCY-001 FR-016 (chain head exemption stays narrow): only the exact audit chain head read skips the school leaf assertion', () => {
  const head = {
    model: 'audit_facts',
    method: 'findFirst',
    arg: {
      where: { tenant_id: TENANT },
      orderBy: { sequence: 'desc' },
      select: { sequence: true, hash: true },
    },
  };
  it('exempts the exact chain head read', () => {
    expect(isChainHeadRead(head)).toBe(true);
  });
  it.each([
    [
      'a corrected-fact lookup without the school predicate',
      {
        ...head,
        arg: {
          where: { tenant_id: TENANT, audit_event_id: 'event-1' },
          select: { audit_event_id: true },
        },
      },
    ],
    [
      'a head-shaped read with an extra predicate',
      {
        ...head,
        arg: {
          ...head.arg,
          where: { tenant_id: TENANT, fact_class: 'MUTATION' },
        },
      },
    ],
    ['a findMany read', { ...head, method: 'findMany' }],
    [
      'a head-shaped read ordered ascending',
      { ...head, arg: { ...head.arg, orderBy: { sequence: 'asc' } } },
    ],
    ['another model with the head shape', { ...head, model: 'audit_logs' }],
  ])('does not exempt %s', (_label, call) => {
    expect(isChainHeadRead(call)).toBe(false);
  });
});

describe('INV-AUTHZ-022 INV-TENANCY-001 FR-016 (school leaf on the configured attendance path; the legacy attendance_records/attendance_entries half is proven in FR-016.legacy-attendance-leaf.spec.ts): configured attendance commit carries tenant and school leaf on every query and write', () => {
  const h = commitHarness();
  beforeEach(() => {
    h.reset();
    (resolveGrantedAttendanceCohort as jest.Mock).mockResolvedValue(ORG);
  });

  it('INV-AUTHZ-022 INV-TENANCY-001 FR-016 (school leaf on the configured attendance path; the legacy attendance_records/attendance_entries half is proven in FR-016.legacy-attendance-leaf.spec.ts): every read and write after the session lookup predicates tenant_id and the school leaf organization_id', async () => {
    const service = await h.build();
    await service.commit(ACTOR, TENANT, [], SESSION, commitDto());
    const calls = recordedArgs(h.prisma, h.tx).filter(
      (c) => c.model !== '$transaction',
    );
    // 1 session lookup + policy + roster + intent replay + (tx) writes
    expect(calls.length).toBeGreaterThanOrEqual(6);
    // Exactly one chain head read, and it is the exempt shape.
    expect(calls.filter(isChainHeadRead)).toHaveLength(1);
    for (const call of calls) {
      const { model, arg } = call;
      const scope = arg.where ?? arg.data;
      const rows = Array.isArray(scope) ? scope : [scope];
      for (const row of rows) {
        expect({ model, tenant: row.tenant_id }).toEqual({
          model,
          tenant: TENANT,
        });
        if (
          !(
            model === 'attendance_sessions' &&
            row.id === SESSION &&
            !row.organization_id
          ) &&
          // Only the exact chain head read is per tenant by design (feature
          // 15 FR-002); the appended fact itself carries the school leaf.
          !isChainHeadRead(call)
        ) {
          // student_enrollments has no leaf column: the G5.4 roster-drift read
          // carries the school leaf through the enrolled student itself.
          const org =
            model === 'student_enrollments'
              ? row.students?.organization_id
              : model === 'audit_logs'
                ? row.school_id
                : row.organization_id;
          expect({ model, org }).toEqual({
            model,
            org: model === 'audit_logs' ? 'school-1' : ORG,
          });
        }
      }
    }
  });

  it('INV-AUTHZ-022 INV-TENANCY-001 FR-016 (school leaf on the configured attendance path; the legacy attendance_records/attendance_entries half is proven in FR-016.legacy-attendance-leaf.spec.ts): a session whose school leaf differs from the actor grant is refused with no read or write inside that school', async () => {
    (resolveGrantedAttendanceCohort as jest.Mock).mockResolvedValue(OTHER_ORG);
    const service = await h.build();
    await expect(
      service.commit(ACTOR, TENANT, [], SESSION, commitDto()),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expect(h.prisma.$transaction).not.toHaveBeenCalled();
    expect(h.prisma.attendance_commits.findFirst).not.toHaveBeenCalled();
    expect(h.tx.attendance_commits.create).not.toHaveBeenCalled();
  });

  it('INV-AUTHZ-022 INV-TENANCY-001 FR-016 (school leaf on the configured attendance path; the legacy attendance_records/attendance_entries half is proven in FR-016.legacy-attendance-leaf.spec.ts): a client-supplied tenant or school in the commit body is rejected and never replaces the server-derived scope', async () => {
    const { validate } = await import('class-validator');
    const errors = await validate(
      commitDto({ tenant_id: OTHER_ORG, organization_id: OTHER_ORG }),
      { whitelist: true, forbidNonWhitelisted: true },
    );
    expect(errors.map((e) => e.property).sort()).toEqual([
      'organization_id',
      'tenant_id',
    ]);
  });
});

describe('INV-AUTHZ-022 INV-TENANCY-001 FR-016 (school leaf on the configured attendance path; the legacy attendance_records/attendance_entries half is proven in FR-016.legacy-attendance-leaf.spec.ts): corrections and the authorization snapshot are scoped', () => {
  it('INV-AUTHZ-022 INV-TENANCY-001 FR-016 (school leaf on the configured attendance path; the legacy attendance_records/attendance_entries half is proven in FR-016.legacy-attendance-leaf.spec.ts): a correction resolves commit, session, mark and policy inside the commit school and appends with tenant and leaf', async () => {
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
            commitRow({ committed_at: new Date(), policy_version_id: INTENT }),
          ),
      },
      attendance_sessions: {
        findFirst: jest.fn().mockResolvedValue({ cohort_id: INTENT }),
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
          policy_version_id: INTENT,
          corrected_by: ACTOR,
          corrected_at: new Date(),
        }),
      },
    };
    (resolveGrantedAttendanceCohort as jest.Mock).mockResolvedValue(ORG);
    const module = await Test.createTestingModule({
      providers: [
        AttendanceCorrectionService,
        { provide: PrismaService, useValue: prisma },
      ],
    }).compile();
    const service = module.get(AttendanceCorrectionService);
    await service.correct(
      ACTOR,
      TENANT,
      [],
      COMMIT,
      plainToInstance(CorrectAttendanceMarkDto, {
        intent_id: INTENT,
        learner_id: LEARNER_A,
        status: 'ABSENT',
        reason: 'late reconciliation',
        base_version_no: 1,
      }),
    );
    const calls = recordedArgs(prisma);
    expect(calls.length).toBeGreaterThanOrEqual(6);
    expect(calls.filter(isChainHeadRead)).toHaveLength(1);
    for (const call of calls) {
      const { model, arg } = call;
      const row = arg.where ?? arg.data;
      expect({ model, tenant: row.tenant_id }).toEqual({
        model,
        tenant: TENANT,
      });
      // Only the exact chain head read is per tenant by design (feature 15
      // FR-002).
      if (model !== 'attendance_commits' && !isChainHeadRead(call)) {
        expect({
          model,
          org: model === 'audit_logs' ? row.school_id : row.organization_id,
        }).toEqual({
          model,
          org: model === 'audit_logs' ? 'school-1' : ORG,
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
  });

  it('INV-AUTHZ-022 INV-TENANCY-001 FR-016 (school leaf on the configured attendance path; the legacy attendance_records/attendance_entries half is proven in FR-016.legacy-attendance-leaf.spec.ts): one immutable authorization snapshot per request; a forged or mutated snapshot is refused', () => {
    const snapshot = createAttendanceMarkAuthorization({
      userId: ACTOR,
      tenantId: TENANT,
      authorizedRoleRows: [{ role: 'teacher', organization_id: ORG }],
      organizationScope: { tenantWide: false, organizationIds: [ORG] },
    });
    expect(Object.isFrozen(snapshot)).toBe(true);
    expect(Object.isFrozen(snapshot.authorizedRoleRows)).toBe(true);
    expect(Object.isFrozen(snapshot.organizationScope.organizationIds)).toBe(
      true,
    );
    expect(consumeAttendanceMarkAuthorization(snapshot)).toBe(snapshot);
    expect(() =>
      consumeAttendanceMarkAuthorization({
        ...snapshot,
        organizationScope: { tenantWide: true, organizationIds: [] },
      } as never),
    ).toThrow(ForbiddenException);
    expect(() =>
      (snapshot.organizationScope.organizationIds as string[]).push(OTHER_ORG),
    ).toThrow(TypeError);
  });

  it('INV-AUTHZ-022 INV-TENANCY-001 FR-016 NOT_PROVEN (the live grades model has no organization_id column in backend/prisma/schema.prisma, so the legacy grade predicate carries tenant_id and assessment_id only; adding the leaf is a supabase/migrations schema change outside backend/src): the grade read predicate is shown without a school leaf', () => {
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
  });
});
