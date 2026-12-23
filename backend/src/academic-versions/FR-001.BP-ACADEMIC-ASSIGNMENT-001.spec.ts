import { ForbiddenException } from '@nestjs/common';
import { AcademicAssignmentVersionService } from './academic-assignment-version.service';
import { ErrorCode } from '../common/errors/error-codes';
import { academicIntentDigest } from './academic-version-common.helper';
import { resolveGrantedAttendanceCohort } from '../attendance/attendance-grant-cohort.helper';
import { loadEffectiveTeachingAssignments } from '../teacher/teacher-effective-assignment.helper';
import type { SchoolCapabilityGrant } from '../auth/role-grants/school-capability-grants.helper';
import {
  ACTOR,
  INTENT,
  SCHOOL,
  SCHOOL_SCOPE,
  TENANT,
  prismaDouble,
} from './academic-versions-fixture.spec-helper';

jest.mock('../teacher/teacher-effective-assignment.helper', () => ({
  loadEffectiveTeachingAssignments: jest.fn(),
}));

const STAFF = '77777777-7777-4777-8777-777777777777';
const COHORT_V = '66666666-6666-4666-8666-666666666666';
const CLASS_ID = '12121212-1212-4212-8212-121212121212';
const current = {
  id: 'a1',
  assignment_key: 'key',
  version_no: 1,
  staff_id: STAFF,
  cohort_version_id: COHORT_V,
  subject_code: 'MATH',
  effective_from: new Date('2027-01-06T00:00:00Z'),
  effective_to: null,
  status: 'published',
  published_at: new Date(),
  intent_id: null,
  intent_digest: null,
};

describe('BP-ACADEMIC-ASSIGNMENT-001 FR-001 removal and concurrent assignment never rewrite prior work', () => {
  it('BP-ACADEMIC-ASSIGNMENT-001 FR-001: removing an assignment supersedes only the reviewed row and appends the end-dated version', async () => {
    const updateMany = jest.fn().mockResolvedValue({ count: 1 });
    const create = jest
      .fn()
      .mockImplementation(({ data }) =>
        Promise.resolve({ ...current, ...data, id: 'a2' }),
      );
    const prisma = prismaDouble({
      academic_assignment_versions: {
        findFirst: jest
          .fn()
          .mockResolvedValueOnce(null)
          .mockResolvedValue(current),
        updateMany,
        create,
      },
    });
    await new AcademicAssignmentVersionService(prisma).end(
      ACTOR,
      TENANT,
      SCHOOL_SCOPE,
      'key',
      {
        intent_id: INTENT,
        base_version_no: 1,
        effective_to: '2027-02-01',
      },
    );
    // Only the status of the predecessor changes; nothing else about prior work is rewritten.
    expect(updateMany).toHaveBeenCalledWith({
      where: {
        id: 'a1',
        tenant_id: TENANT,
        organization_id: SCHOOL,
        status: 'published',
      },
      data: { status: 'superseded' },
    });
    expect(create.mock.calls[0][0].data).toMatchObject({
      tenant_id: TENANT,
      organization_id: SCHOOL,
      assignment_key: 'key',
      version_no: 2,
      effective_from: new Date('2027-01-06T00:00:00.000Z'),
      effective_to: new Date('2027-02-01T00:00:00.000Z'),
    });
    expect((prisma as any).academic_assignment_versions.delete).toBeUndefined();
  });

  it('BP-ACADEMIC-ASSIGNMENT-001 FR-001: a removal reviewed against a concurrently changed assignment is stale and writes nothing', async () => {
    const create = jest.fn();
    const updateMany = jest.fn();
    const prisma = prismaDouble({
      academic_assignment_versions: {
        findFirst: jest
          .fn()
          .mockResolvedValueOnce(null)
          .mockResolvedValue({ ...current, version_no: 2 }),
        create,
        updateMany,
      },
    });
    await expect(
      new AcademicAssignmentVersionService(prisma).end(
        ACTOR,
        TENANT,
        SCHOOL_SCOPE,
        'key',
        {
          intent_id: INTENT,
          base_version_no: 1,
          effective_to: '2027-02-01',
        },
      ),
    ).rejects.toMatchObject({
      response: expect.objectContaining({ code: 'ACADEMIC_VERSION_STALE' }),
    });
    expect(create).not.toHaveBeenCalled();
    expect(updateMany).not.toHaveBeenCalled();
  });

  it('BP-ACADEMIC-ASSIGNMENT-001 FR-001: a removal ending before it starts is refused before any write', async () => {
    const create = jest.fn();
    const prisma = prismaDouble({
      academic_assignment_versions: {
        findFirst: jest
          .fn()
          .mockResolvedValueOnce(null)
          .mockResolvedValue(current),
        create,
      },
    });
    await expect(
      new AcademicAssignmentVersionService(prisma).end(
        ACTOR,
        TENANT,
        SCHOOL_SCOPE,
        'key',
        {
          intent_id: INTENT,
          base_version_no: 1,
          effective_to: '2027-01-01',
        },
      ),
    ).rejects.toMatchObject({
      response: { code: ErrorCode.ACADEMIC_ASSIGNMENT_RANGE_INVALID },
    });
    expect(create).not.toHaveBeenCalled();
  });

  it('BP-ACADEMIC-ASSIGNMENT-001 FR-001: two concurrent assignments with one intent leave the one winner, no second row', async () => {
    const dto = {
      intent_id: INTENT,
      staff_id: STAFF,
      cohort_version_id: COHORT_V,
      subject_code: 'MATH',
      effective_from: '2027-01-06',
    };
    const winner = {
      ...current,
      id: 'winner',
      intent_id: INTENT,
      intent_digest: academicIntentDigest(dto),
    };
    const create = jest
      .fn()
      .mockRejectedValue(
        new Error('could not serialize access due to concurrent update'),
      );
    const findFirst = jest
      .fn()
      .mockResolvedValueOnce(null)
      .mockResolvedValue(winner);
    const prisma = prismaDouble({
      academic_cohort_versions: {
        findFirst: jest
          .fn()
          .mockResolvedValue({ status: 'published', cohort_key: 'k1' }),
      },
      staff: {
        findFirst: jest.fn().mockResolvedValue({
          hire_date: new Date('2020-01-01T00:00:00Z'),
          termination_date: null,
          resignation_date: null,
          contract_end_date: null,
        }),
      },
      academic_assignment_versions: { findFirst, create },
    });
    const view = await new AcademicAssignmentVersionService(prisma).publish(
      ACTOR,
      TENANT,
      SCHOOL_SCOPE,
      dto,
    );
    expect(create).toHaveBeenCalledTimes(1);
    expect(view).toMatchObject({
      id: 'winner',
      version_no: 1,
      staff_id: STAFF,
      subject_code: 'MATH',
    });
    expect(findFirst.mock.calls[1][0].where).toEqual({
      tenant_id: TENANT,
      organization_id: SCHOOL,
      intent_id: INTENT,
    });
  });
});

describe('BP-ACADEMIC-ASSIGNMENT-001 FR-001 attendance commit revalidates the current assignment (real resolver)', () => {
  const grant = {
    organizationId: SCHOOL,
    role: 'teacher',
    capability: 'BP-ATTENDANCE-SESSION-001',
  } as SchoolCapabilityGrant;
  const prisma = () => ({
    // The staff record must be live on the school day (feature 31 FR-041).
    tenants: { findUnique: jest.fn().mockResolvedValue({ timezone: 'UTC' }) },
    classes: {
      findFirst: jest
        .fn()
        .mockResolvedValue({ organization_id: SCHOOL, class_teacher_id: null }),
    },
    staff: { findFirst: jest.fn().mockResolvedValue({ id: 'staff-row' }) },
    class_sections: { findFirst: jest.fn().mockResolvedValue(null) },
  });

  it('BP-ACADEMIC-ASSIGNMENT-001 FR-001: a teacher whose assignment was removed is refused although the role grant is still current', async () => {
    (loadEffectiveTeachingAssignments as jest.Mock).mockResolvedValue([]);
    await expect(
      resolveGrantedAttendanceCohort(
        prisma() as never,
        ACTOR,
        TENANT,
        CLASS_ID,
        [grant],
      ),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('BP-ACADEMIC-ASSIGNMENT-001 FR-001: the same teacher is admitted while the assignment is live, scoped to tenant and school', async () => {
    (loadEffectiveTeachingAssignments as jest.Mock).mockResolvedValue([
      { parentClassId: CLASS_ID },
    ]);
    const p = prisma();
    await expect(
      resolveGrantedAttendanceCohort(p as never, ACTOR, TENANT, CLASS_ID, [
        grant,
      ]),
    ).resolves.toBe(SCHOOL);
    expect(p.classes.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({ where: { id: CLASS_ID, tenant_id: TENANT } }),
    );
    expect(loadEffectiveTeachingAssignments).toHaveBeenLastCalledWith(
      p,
      TENANT,
      ACTOR,
      {
        tenantWide: false,
        organizationIds: [SCHOOL],
      },
    );
  });
});
