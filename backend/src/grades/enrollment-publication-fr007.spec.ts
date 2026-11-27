import {
  NotFoundException,
  UnprocessableEntityException,
} from '@nestjs/common';
import { EnrollmentPublicationService } from './enrollment-publication.service';
import { EnrollmentPublicationController } from './enrollment-publication.controller';
import { PublishEnrollmentDto } from './dto/enrollment-publication.dto';
import { assertStudentCourseEnrollmentScope } from '../academic/student-course-enrollment-scope.helper';

jest.mock('../academic/student-course-enrollment-scope.helper', () => ({
  assertStudentCourseEnrollmentScope: jest.fn(),
}));

/**
 * FR-007 (BP-BLUEPRINT-0582-001): only published course results enter a GPA
 * projection. Publication is one-way, audited in the same transaction, scoped to the
 * tenant and the actor's schools (ADR-006), and an unpublished graded row is excluded.
 */

const INTENT = 'a1b2c3d4-e5f6-4a7b-8c9d-0e1f2a3b4c5d';
const TENANT = 'tenant-A';
const USER = 'registrar-1';
const STUDENT = 'stu-1';
const ENROLLMENT = '5d4c3b2a-1f0e-4d9c-8b7a-6f5e4d3c2b1a';
const ROLES = ['REGISTRAR'];

const dto = () => ({ intent_id: INTENT }) as PublishEnrollmentDto;

function setup(
  row: Record<string, unknown> | null = {
    id: ENROLLMENT,
    grade: 'A',
    published_at: null,
    publish_intent_id: null,
  },
) {
  const published = {
    id: ENROLLMENT,
    grade: 'A',
    published_at: new Date('2026-11-10T10:00:00.000Z'),
    publish_intent_id: INTENT,
  };
  const tx = {
    student_course_enrollments: {
      updateMany: jest.fn().mockResolvedValue({ count: 1 }),
      findFirst: jest.fn().mockResolvedValue(published),
    },
  };
  const prisma = {
    student_course_enrollments: {
      findFirst: jest.fn().mockResolvedValue(row),
      updateMany: tx.student_course_enrollments.updateMany,
    },
    $transaction: jest.fn((fn: (t: typeof tx) => Promise<unknown>) => fn(tx)),
  };
  const audit = { logAwait: jest.fn().mockResolvedValue(undefined) };
  const service = new EnrollmentPublicationService(
    prisma as never,
    audit as never,
  );
  return { service, prisma, tx, audit };
}

beforeEach(() => jest.clearAllMocks());

describe('FR-007 course results enter a projection only once published', () => {
  it('FR-007 publishes a graded result in one transaction with audit and tenant predicate', async () => {
    const { service, tx, audit } = setup();
    const result = await service.publish(
      TENANT,
      USER,
      ROLES,
      ENROLLMENT,
      dto(),
    );
    expect(result).toMatchObject({ id: ENROLLMENT, publish_intent_id: INTENT });
    expect(tx.student_course_enrollments.updateMany).toHaveBeenCalledWith({
      where: { id: ENROLLMENT, tenant_id: TENANT, published_at: null },
      data: expect.objectContaining({
        published_by: USER,
        publish_intent_id: INTENT,
      }),
    });
    expect(audit.logAwait).toHaveBeenCalledWith(
      expect.objectContaining({
        tenantId: TENANT,
        action: 'UPDATE',
        resourceType: 'StudentCourseEnrollment',
        changes: expect.objectContaining({ operation: 'publish' }),
      }),
      { tx: expect.anything() },
    );
  });

  it('FR-007 refuses to publish a result without a grade and writes nothing', async () => {
    const { service, tx, audit } = setup({
      id: ENROLLMENT,
      grade: null,
      published_at: null,
      publish_intent_id: null,
    });
    const error = await service
      .publish(TENANT, USER, ROLES, ENROLLMENT, dto())
      .catch((e: unknown) => e);
    expect(error).toBeInstanceOf(UnprocessableEntityException);
    expect((error as UnprocessableEntityException).getResponse()).toMatchObject(
      { code: 'GRADES.ENROLLMENT.NO_GRADE' },
    );
    expect(tx.student_course_enrollments.updateMany).not.toHaveBeenCalled();
    expect(audit.logAwait).not.toHaveBeenCalled();
  });

  it('FR-007 returns an already-published result unchanged and writes nothing on replay', async () => {
    const publishedAt = new Date('2026-11-10T10:00:00.000Z');
    const { service, tx, audit } = setup({
      id: ENROLLMENT,
      grade: 'A',
      published_at: publishedAt,
      publish_intent_id: INTENT,
    });
    const result = await service.publish(
      TENANT,
      USER,
      ROLES,
      ENROLLMENT,
      dto(),
    );
    expect(result).toMatchObject({ published_at: publishedAt });
    expect(tx.student_course_enrollments.updateMany).not.toHaveBeenCalled();
    expect(audit.logAwait).not.toHaveBeenCalled();
  });

  it('FR-007 checks school scope (ADR-006) before reading or writing a sibling-school result', async () => {
    const { service, prisma } = setup();
    (assertStudentCourseEnrollmentScope as jest.Mock).mockRejectedValueOnce(
      new NotFoundException('Course enrollment not found'),
    );
    await expect(
      service.publish(TENANT, USER, ROLES, ENROLLMENT, dto()),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(prisma.student_course_enrollments.findFirst).not.toHaveBeenCalled();
    expect(prisma.student_course_enrollments.updateMany).not.toHaveBeenCalled();
  });

  it('FR-007 route: the publish endpoint passes tenant, actor, roles and the enrollment to the service', async () => {
    const service = { publish: jest.fn().mockResolvedValue({}) };
    const controller = new EnrollmentPublicationController(service as never);
    await controller.publish(ENROLLMENT, dto(), {
      user: { tenant_id: TENANT, sub: USER },
      authorizedRoles: ROLES,
    } as never);
    expect(service.publish).toHaveBeenCalledWith(
      TENANT,
      USER,
      ROLES,
      ENROLLMENT,
      expect.objectContaining({ intent_id: INTENT }),
    );
  });
});

describe('FR-007 unpublished graded rows are excluded from the projection read', () => {
  it('FR-007 the publishedOnly read returns only published rows of the student in the tenant', async () => {
    const rows = [
      {
        id: 'c-1',
        grade: 'A',
        published_at: new Date(),
        tenant_id: TENANT,
        student_id: STUDENT,
      },
      {
        id: 'c-2',
        grade: 'B',
        published_at: null,
        tenant_id: TENANT,
        student_id: STUDENT,
      },
      {
        id: 'c-3',
        grade: 'A',
        published_at: new Date(),
        tenant_id: 'tenant-B',
        student_id: STUDENT,
      },
    ];
    const findMany = jest.fn(({ where }: { where: Record<string, unknown> }) =>
      Promise.resolve(
        rows.filter(
          (r) =>
            r.tenant_id === where.tenant_id &&
            r.student_id === where.student_id &&
            (where.published_at === undefined || r.published_at !== null),
        ),
      ),
    );
    const prisma = { student_course_enrollments: { findMany } };
    const actual = await jest
      .requireActual<typeof import('./grades-complete-read.helper')>(
        './grades-complete-read.helper',
      )
      .loadCompleteGpaRows(prisma as never, TENANT, STUDENT, {
        publishedOnly: true,
      });
    expect(actual.map((r: { id: string }) => r.id)).toEqual(['c-1']);
    expect(findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ published_at: { not: null } }),
      }),
    );
  });
});
