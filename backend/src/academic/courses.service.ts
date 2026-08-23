import {
  Injectable,
  NotFoundException,
  ForbiddenException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { Prisma } from '@prisma/client';
import { deleteCourseSafely } from './academic-delete-guard';
import { updateCourseWithProgramLink } from './course-program-link.helper';

@Injectable()
export class CoursesService {
  constructor(private prisma: PrismaService) {}

  async create(
    userId: string,
    data: Prisma.coursesUncheckedCreateInput & { program_id?: string },
  ) {
    const user = await this.prisma.profiles.findUnique({
      where: { id: userId },
      select: { tenant_id: true },
    });

    if (!user || !user.tenant_id) {
      throw new ForbiddenException(
        'User not found or not associated with a tenant',
      );
    }

    const { program_id, ...courseData } = data;

    const createInput: Prisma.coursesCreateInput = {
      course_code: courseData.course_code,
      course_name: courseData.course_name,
      credit_hours: courseData.credit_hours,
      level: courseData.level,
      description: courseData.description,
      theory_hours: courseData.theory_hours,
      practical_hours: courseData.practical_hours,
      is_elective: courseData.is_elective,
      is_active: courseData.is_active,
      tenants: { connect: { id: user.tenant_id } },
    };

    if (program_id) {
      const program = await this.prisma.programs.findFirst({
        where: { id: program_id, tenant_id: user.tenant_id },
        select: { id: true },
      });
      if (!program) {
        throw new NotFoundException('Program not found');
      }

      createInput.program_courses = {
        create: {
          program_id: program_id,
          year_level: 1,
          semester: 1,
          tenant_id: user.tenant_id,
        },
      };
    }

    return this.prisma.courses.create({
      data: createInput,
    });
  }

  async findAll(userId: string, programId?: string) {
    const user = await this.prisma.profiles.findUnique({
      where: { id: userId },
      select: { tenant_id: true },
    });

    if (!user || !user.tenant_id) {
      throw new ForbiddenException(
        'User not found or not associated with a tenant',
      );
    }

    const where: Prisma.coursesWhereInput = {
      tenant_id: user.tenant_id,
    };

    if (programId) {
      where.program_courses = {
        some: { program_id: programId },
      };
    }

    const courses = await this.prisma.courses.findMany({
      where,
      orderBy: {
        course_code: 'asc',
      },
      include: {
        program_courses: {
          include: {
            programs: {
              select: { id: true, program_name: true },
            },
          },
        },
      },
      take: 100,
    });

    // Flatten logic to match frontend expectations (CourseWithDetails)
    return courses.map((course) => {
      // Map program_name to name to match legacy frontend expectation
      const programs = course.program_courses.map((pc) => ({
        id: pc.programs.id,
        name: pc.programs.program_name,
      }));

      // Return the first program as 'programs' property (legacy behavior)
      return {
        ...course,
        programs: programs[0] || null,
      };
    });
  }

  async findOne(id: string, tenantId: string) {
    const course = await this.prisma.courses.findFirst({
      where: { id, tenant_id: tenantId },
      include: {
        program_courses: {
          include: {
            programs: true,
          },
        },
      },
    });
    if (!course) {
      throw new NotFoundException('Course not found');
    }
    return course;
  }

  async update(
    id: string,
    tenantId: string,
    data: Prisma.coursesUncheckedUpdateInput & { program_id?: string },
  ) {
    await this.findOne(id, tenantId);
    const { program_id, ...courseData } = data;

    if (program_id) {
      const program = await this.prisma.programs.findFirst({
        where: { id: program_id, tenant_id: tenantId },
        select: { id: true },
      });
      if (!program) {
        throw new NotFoundException('Program not found');
      }

      // INV-CONC-004: ensure ONLY the link this request names; never delete the
      // course's links to programmes the payload never mentioned, and never
      // overwrite a surviving link's authored year/semester/core placement.
      return updateCourseWithProgramLink(this.prisma, {
        courseId: id,
        programId: program_id,
        tenantId,
        courseData,
      });
    }

    return this.prisma.courses.update({
      where: { id },
      data: courseData,
    });
  }

  async remove(id: string, tenantId: string) {
    await this.findOne(id, tenantId);
    return deleteCourseSafely(this.prisma, id, tenantId);
  }
}
