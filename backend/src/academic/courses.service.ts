import {
  Injectable,
  NotFoundException,
  ForbiddenException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { Prisma } from '@prisma/client';
import { deleteCourseSafely } from './academic-delete-guard';
import { updateCourseWithProgramLink } from './course-program-link.helper';
import {
  assertProgramInActorScope,
  COURSE_READ_ROLES,
  resolveProgramCourseWhere,
} from './course-program-organization-scope.helper';
import { listCoursesPage, type CoursesPageQuery } from './courses-page.helper';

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
      await assertProgramInActorScope(
        this.prisma,
        user.tenant_id,
        userId,
        program_id,
        ['admin'],
      );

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

  async findAll(userId: string, query: CoursesPageQuery | string = {}) {
    const normalizedQuery =
      typeof query === 'string' ? { programId: query } : query;
    const result = await listCoursesPage(this.prisma, userId, normalizedQuery);
    // Preserve the established bare-array contract unless the caller opts into
    // authoritative pagination by sending page/limit.
    return normalizedQuery.page === undefined &&
      normalizedQuery.limit === undefined
      ? result.data
      : result;
  }

  async findOne(id: string, tenantId: string, actorUserId: string) {
    const programCourseWhere = await resolveProgramCourseWhere(
      this.prisma,
      tenantId,
      actorUserId,
      COURSE_READ_ROLES,
    );
    const course = await this.prisma.courses.findFirst({
      where: { id, tenant_id: tenantId },
      include: {
        program_courses: {
          where: programCourseWhere,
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
    actorUserId: string,
  ) {
    await this.findOne(id, tenantId, actorUserId);
    const { program_id, ...courseData } = data;

    if (program_id) {
      await assertProgramInActorScope(
        this.prisma,
        tenantId,
        actorUserId,
        program_id,
        ['admin'],
      );

      return updateCourseWithProgramLink(this.prisma, {
        courseId: id,
        programId: program_id,
        tenantId,
        courseData,
      });
    }

    return this.prisma.courses.update({
      where: { id, tenant_id: tenantId },
      data: courseData,
    });
  }

  async remove(id: string, tenantId: string) {
    const course = await this.prisma.courses.findFirst({
      where: { id, tenant_id: tenantId },
      select: { id: true },
    });
    if (!course) throw new NotFoundException('Course not found');
    return deleteCourseSafely(this.prisma, id, tenantId);
  }
}
