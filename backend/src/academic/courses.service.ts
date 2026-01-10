import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { Prisma } from '@prisma/client';

@Injectable()
export class CoursesService {
  constructor(private prisma: PrismaService) {}

  async create(
    userId: string,
    data: Prisma.coursesUncheckedCreateInput & { program_id?: string },
  ) {
    const user = await this.prisma.public_users.findUnique({
      where: { id: userId },
      select: { tenant_id: true },
    });

    if (!user || !user.tenant_id) {
      throw new Error('User not found or not associated with a tenant');
    }

    const { program_id, ...courseData } = data;

    const createInput: Prisma.coursesCreateInput = {
      course_code: courseData.course_code,
      course_name: courseData.course_name,
      credit_hours: courseData.credit_hours,
      level: courseData.level,
      description: courseData.description,
      tenants: { connect: { id: user.tenant_id } },
    };

    if (program_id) {
      createInput.program_courses = {
        create: {
          program_id: program_id,
          year_level: 1,
          semester: 1,
        },
      };
    }

    return this.prisma.courses.create({
      data: createInput,
    });
  }

  async findAll(userId: string, programId?: string) {
    const user = await this.prisma.public_users.findUnique({
      where: { id: userId },
      select: { tenant_id: true },
    });

    if (!user || !user.tenant_id) {
      throw new Error('User not found or not associated with a tenant');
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

  findOne(id: string) {
    return this.prisma.courses.findUnique({
      where: { id },
      include: {
        program_courses: {
          include: {
            programs: true,
          },
        },
      },
    });
  }

  async update(
    id: string,
    data: Prisma.coursesUncheckedUpdateInput & { program_id?: string },
  ) {
    const { program_id, ...courseData } = data;

    if (program_id) {
      // Delete existing program links for this course (assuming 1-to-1 enforcement for legacy UI)
      await this.prisma.program_courses.deleteMany({
        where: { course_id: id },
      });

      // Create new link
      await this.prisma.program_courses.create({
        data: {
          course_id: id,
          program_id: program_id,
          year_level: 1,
          semester: 1,
        },
      });
    }

    return this.prisma.courses.update({
      where: { id },
      data: courseData,
    });
  }

  remove(id: string) {
    return this.prisma.courses.delete({ where: { id } });
  }
}
