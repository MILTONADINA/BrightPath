import { NotFoundException } from '@nestjs/common';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import type { MedicalRecordsEncryptionService } from '../medical-records/medical-records-encryption.service';
import type { PrismaService } from '../prisma/prisma.service';
import type { CreateStudentDto } from './dto/create-student.dto';
import { StudentsCreateHelpersService } from './students-create-helpers.service';
import { StudentsEnrollOpsService } from './students-enroll-ops.service';
import type { StudentsMutationsService } from './students-mutations.service';

/**
 * INV-TENANCY-013 / ADR-006 reproduction: two schools in ONE tenant. The Prisma
 * mocks filter real fixtures by the real `where`, so a missing school predicate
 * shows up as a cross-school write succeeding, not as a shape assertion.
 */
type Row = Record<string, unknown>;
const T = 'tenant-1';
const SCHOOL_A = 'school-a';
const SCHOOL_B = 'school-b';

const db: Record<string, Row[]> = {
  profiles: [{ id: 'admin-a', tenant_id: T }],
  organizations: [{ id: SCHOOL_A, tenant_id: T }],
  students: [
    {
      id: 'stu-a',
      profile_id: 'prof-a',
      tenant_id: T,
      organization_id: SCHOOL_A,
      deleted_at: null,
    },
    {
      id: 'stu-b',
      profile_id: 'prof-b',
      tenant_id: T,
      organization_id: SCHOOL_B,
      deleted_at: null,
    },
  ],
  classes: [
    {
      id: 'class-a',
      tenant_id: T,
      organization_id: SCHOOL_A,
      grade_level_id: 'g',
      academic_year_id: 'ay',
    },
    {
      id: 'class-b',
      tenant_id: T,
      organization_id: SCHOOL_B,
      grade_level_id: 'g',
      academic_year_id: 'ay',
    },
  ],
  class_sections: [
    {
      id: 'sec-a',
      class_id: 'class-a',
      tenant_id: T,
      is_active: true,
      grade_level_id: 'g',
      capacity: null,
    },
    {
      id: 'sec-b',
      class_id: 'class-b',
      tenant_id: T,
      is_active: true,
      grade_level_id: 'g',
      capacity: null,
    },
    {
      id: 'sec-orphan',
      class_id: null,
      tenant_id: T,
      is_active: true,
      grade_level_id: 'g',
      capacity: null,
    },
  ],
  academic_years: [{ id: 'ay', tenant_id: T }],
};

function matches(row: Row, where: Row = {}): boolean {
  return Object.entries(where).every(([key, cond]) => {
    if (key === 'classes') {
      const is = (cond as { is: Row }).is;
      const parent = db.classes.find((c) => c.id === row.class_id);
      return parent !== undefined && matches(parent, is);
    }
    if (cond !== null && typeof cond === 'object' && 'in' in (cond as Row)) {
      return (cond as { in: unknown[] }).in.includes(row[key]);
    }
    if (cond !== null && typeof cond === 'object') return true; // status/is filters irrelevant here
    return row[key] === cond;
  });
}

function table(name: string) {
  return {
    findFirst: jest.fn(
      async ({ where }: { where?: Row }) =>
        db[name].find((row) => matches(row, where)) ?? null,
    ),
    findUnique: jest.fn(
      async ({ where }: { where?: Row }) =>
        db[name].find((row) => matches(row, where)) ?? null,
    ),
  };
}

function prismaMock() {
  const enrollments = {
    findFirst: jest.fn().mockResolvedValue(null),
    count: jest.fn().mockResolvedValue(0),
    updateMany: jest.fn().mockResolvedValue({ count: 0 }),
    create: jest.fn(async ({ data }: { data: Row }) => ({
      id: 'enr-new',
      ...data,
    })),
  };
  const prisma: Row = {
    profiles: table('profiles'),
    organizations: table('organizations'),
    students: {
      ...table('students'),
      updateMany: jest.fn().mockResolvedValue({ count: 1 }),
    },
    classes: table('classes'),
    class_sections: table('class_sections'),
    academic_years: table('academic_years'),
    grade_levels: table('classes'),
    tenants: {
      findUnique: jest.fn().mockResolvedValue({ timezone: 'Africa/Nairobi' }),
    },
    student_enrollments: enrollments,
    $queryRaw: jest.fn().mockResolvedValue([{ id: 'locked' }]),
    $executeRaw: jest.fn().mockResolvedValue(1),
  };
  prisma.$transaction = jest.fn((cb: (tx: unknown) => unknown) => cb(prisma));
  return { prisma, enrollments };
}

const SCHOOL_A_ADMIN: ActorOrganizationScope = {
  tenantWide: false,
  organizationIds: [SCHOOL_A],
};

describe('student class placement is school-scoped (INV-TENANCY-013)', () => {
  describe('PATCH /students/:profileId/class (assignToClass)', () => {
    function service() {
      const { prisma, enrollments } = prismaMock();
      const svc = new StudentsEnrollOpsService(
        prisma as unknown as PrismaService,
        {} as StudentsMutationsService,
      );
      return { svc, enrollments };
    }

    it('refuses a school-A admin moving a school-B student, writing nothing', async () => {
      const { svc, enrollments } = service();
      await expect(
        svc.assignToClass('prof-b', 'class-b', 'admin-a', SCHOOL_A_ADMIN),
      ).rejects.toBeInstanceOf(NotFoundException);
      expect(enrollments.create).not.toHaveBeenCalled();
      expect(enrollments.updateMany).not.toHaveBeenCalled();
    });

    it('refuses moving a school-A student into a school-B class', async () => {
      const { svc, enrollments } = service();
      await expect(
        svc.assignToClass('prof-a', 'class-b', 'admin-a', SCHOOL_A_ADMIN),
      ).rejects.toBeInstanceOf(NotFoundException);
      expect(enrollments.create).not.toHaveBeenCalled();
    });

    it('fails closed when the route published no school scope', async () => {
      const { svc, enrollments } = service();
      await expect(
        svc.assignToClass('prof-a', 'class-a', 'admin-a', {
          tenantWide: false,
          organizationIds: [],
        }),
      ).rejects.toBeInstanceOf(NotFoundException);
      expect(enrollments.create).not.toHaveBeenCalled();
    });

    it('still places a school-A student into a school-A class', async () => {
      const { svc, enrollments } = service();
      await svc.assignToClass('prof-a', 'class-a', 'admin-a', SCHOOL_A_ADMIN);
      expect(enrollments.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            student_id: 'stu-a',
            class_section_id: 'sec-a',
          }),
        }),
      );
    });
  });

  describe('POST /students initial enrolment (attachEnrollment)', () => {
    function helpers() {
      const { prisma, enrollments } = prismaMock();
      const svc = new StudentsCreateHelpersService(
        {} as MedicalRecordsEncryptionService,
        prisma as unknown as PrismaService,
      );
      return { svc, prisma, enrollments };
    }
    const dto = (class_section_id: string) =>
      ({ class_section_id, academic_year_id: 'ay' }) as CreateStudentDto;

    it('refuses enrolling a new school-A student into a school-B section', async () => {
      const { svc, prisma, enrollments } = helpers();
      await expect(
        svc.attachEnrollment(
          prisma as never,
          'stu-new',
          dto('sec-b'),
          T,
          SCHOOL_A,
        ),
      ).rejects.toBeInstanceOf(NotFoundException);
      expect(enrollments.create).not.toHaveBeenCalled();
    });

    it('refuses a section that belongs to no school', async () => {
      const { svc, prisma, enrollments } = helpers();
      await expect(
        svc.attachEnrollment(
          prisma as never,
          'stu-new',
          dto('sec-orphan'),
          T,
          SCHOOL_A,
        ),
      ).rejects.toBeInstanceOf(NotFoundException);
      expect(enrollments.create).not.toHaveBeenCalled();
    });

    it('enrols into a section of the student school', async () => {
      const { svc, prisma, enrollments } = helpers();
      await svc.attachEnrollment(
        prisma as never,
        'stu-new',
        dto('sec-a'),
        T,
        SCHOOL_A,
      );
      expect(enrollments.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            class_section_id: 'sec-a',
            grade_level_id: 'g',
          }),
        }),
      );
    });
  });
});
