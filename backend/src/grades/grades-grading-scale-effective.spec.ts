import { ForbiddenException } from '@nestjs/common';
import type { RoleScopedRequest } from '../auth/roles.guard';
import { prismaStub } from './prisma-stub.spec-helper';
import { GradesGradingScaleController } from './grades-grading-scale.controller';
import { GradesGradingScaleService } from './grades-grading-scale.service';
import { assertStudentGradeAccessScoped } from './grades-read-authorization.helper';

jest.mock('./grades-read-authorization.helper', () => ({
  ...jest.requireActual('./grades-read-authorization.helper'),
  assertStudentGradeAccessScoped: jest.fn(),
}));

/**
 * CTO-GRADE-SCALE-SCOPE-002: GET grading/scale/effective is lettered by the
 * school of the record it is read for. Four branches: a learner (allowed or
 * denied), a single-school caller, a tenant-wide caller, and a multi-school
 * caller.
 */
const TENANT = 'tenant-1';
const STUDENT = '11111111-1111-4111-8111-111111111111';
const SYSTEMS = [
  {
    organization_id: 'org-a',
    grade_ranges: [
      { letter: 'A', minScore: 80 },
      { letter: 'B', minScore: 70 },
      { letter: 'F', minScore: 0 },
    ],
  },
  {
    organization_id: 'org-b',
    grade_ranges: [
      { letter: 'A', minScore: 90 },
      { letter: 'B', minScore: 80 },
      { letter: 'F', minScore: 0 },
    ],
  },
];

/** Answers a school-scoped findMany from SYSTEMS (one default per school). */
const findMany = jest.fn(
  async ({
    where,
  }: {
    where: {
      OR?: { organization_id: string | null }[];
      organization_id?: null;
    };
  }) => {
    const scopes = where.OR
      ? where.OR.map((clause) => clause.organization_id)
      : [where.organization_id ?? null];
    return SYSTEMS.filter((s) => scopes.includes(s.organization_id)).map(
      (s) => ({ grade_ranges: s.grade_ranges }),
    );
  },
);

function request(scope?: {
  tenantWide: boolean;
  organizationIds: string[];
}): RoleScopedRequest {
  return {
    user: { sub: 'user-1', tenant_id: TENANT },
    authorizedRoles: ['teacher'],
    organizationScope: scope,
  } as RoleScopedRequest;
}

async function controllerFor() {
  const prisma = await prismaStub({ grading_systems: { findMany } });
  return new GradesGradingScaleController(
    new GradesGradingScaleService(prisma),
  );
}

describe('GET grading/scale/effective — school of the ladder (CTO-GRADE-SCALE-SCOPE-002)', () => {
  beforeEach(() => {
    findMany.mockClear();
    jest.mocked(assertStudentGradeAccessScoped).mockReset();
  });

  it('ADR-006 / CTO-GRADE-SCALE-SCOPE-002: student_id allowed reads the learner school ladder', async () => {
    jest
      .mocked(assertStudentGradeAccessScoped)
      .mockResolvedValue({ organizationId: 'org-a' });
    const controller = await controllerFor();

    const bands = await controller.getEffectiveScale(request(), {
      student_id: STUDENT,
    });

    expect(assertStudentGradeAccessScoped).toHaveBeenCalledWith(
      expect.anything(),
      TENANT,
      STUDENT,
      { userId: 'user-1', roles: ['teacher'] },
    );
    expect(bands.map((b) => b.min_score)).toEqual([80, 70, 0]);
  });

  it('ADR-006 / CTO-GRADE-SCALE-SCOPE-002: student_id denied stays denied and reads no scale', async () => {
    jest
      .mocked(assertStudentGradeAccessScoped)
      .mockRejectedValue(
        new ForbiddenException(
          'You can only read grades for students you teach or are linked to',
        ),
      );
    const controller = await controllerFor();

    await expect(
      controller.getEffectiveScale(request(), { student_id: STUDENT }),
    ).rejects.toThrow(ForbiddenException);
    expect(findMany).not.toHaveBeenCalled();
  });

  it('ADR-006 / CTO-GRADE-SCALE-SCOPE-002: a single-school caller reads that school ladder', async () => {
    const controller = await controllerFor();

    const bands = await controller.getEffectiveScale(
      request({ tenantWide: false, organizationIds: ['org-b'] }),
      {},
    );

    expect(assertStudentGradeAccessScoped).not.toHaveBeenCalled();
    expect(bands.map((b) => b.min_score)).toEqual([90, 80, 0]);
  });

  it('ADR-006 / CTO-GRADE-SCALE-SCOPE-002: a tenant-wide caller reads tenant-wide systems only', async () => {
    const controller = await controllerFor();

    const bands = await controller.getEffectiveScale(
      request({ tenantWide: true, organizationIds: [] }),
      {},
    );

    expect(bands).toEqual([]);
    expect(findMany.mock.calls[0][0].where.organization_id).toBeNull();
  });

  it('ADR-006 / CTO-GRADE-SCALE-SCOPE-002: a multi-school caller, or one with no scope, reads tenant-wide systems only', async () => {
    const controller = await controllerFor();

    await controller.getEffectiveScale(
      request({ tenantWide: false, organizationIds: ['org-a', 'org-b'] }),
      {},
    );
    await controller.getEffectiveScale(request(undefined), {});

    const scopes = findMany.mock.calls.map(
      ([args]) => args.where.organization_id,
    );
    expect(scopes.length).toBeGreaterThanOrEqual(2);
    expect(scopes.filter((scope) => scope !== null)).toEqual([]);
  });
});
