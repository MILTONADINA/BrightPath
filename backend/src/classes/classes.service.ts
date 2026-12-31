import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { Prisma } from '@prisma/client';
import { ClassesGradeLevelsService } from './classes-grade-levels.service';
import {
  ClassSectionsPageQuery,
  listClassSectionsPage,
} from './classes-sections-pagination.helper';
import { listClassesForActor } from './classes-list-query.helper';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import {
  findHeldClass,
  findScopedClass,
  getScopedClassStudentCount,
  getScopedClassSubjects,
  getScopedClassTimetable,
} from './class-scoped-read.helper';
import {
  createScopedClass,
  removeScopedClass,
  updateScopedClass,
} from './class-scoped-write.helper';

@Injectable()
export class ClassesService {
  private readonly logger = new Logger(ClassesService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly gradeLevelsService: ClassesGradeLevelsService,
  ) {}

  async create(
    data: Prisma.classesUncheckedCreateInput,
    organizationScope: ActorOrganizationScope,
  ) {
    return createScopedClass(this.prisma, data, organizationScope);
  }

  async findAll(
    userId: string,
    query?: {
      academicYearId?: string;
      teacherId?: string;
      page?: number;
      limit?: number;
    },
  ) {
    return listClassesForActor(this.prisma, userId, query);
  }

  /** List the tenant's active class sections for dropdowns. */
  findAllSections(userId: string, query?: ClassSectionsPageQuery) {
    return listClassSectionsPage(this.prisma, userId, query);
  }

  getTimetable(
    classId: string,
    tenantId: string,
    organizationScope: ActorOrganizationScope,
  ) {
    return getScopedClassTimetable(
      this.prisma,
      classId,
      tenantId,
      organizationScope,
    );
  }

  findOne(
    id: string,
    tenantId: string,
    organizationScope: ActorOrganizationScope,
  ) {
    return findScopedClass(this.prisma, id, tenantId, organizationScope);
  }

  findHeld(id: string, tenantId: string, held: string[]) {
    return findHeldClass(this.prisma, id, tenantId, held);
  }

  async update(
    id: string,
    tenantId: string,
    data: Prisma.classesUncheckedUpdateInput,
    organizationScope: ActorOrganizationScope,
  ) {
    return updateScopedClass(
      this.prisma,
      id,
      tenantId,
      data,
      organizationScope,
    );
  }

  async remove(
    id: string,
    tenantId: string,
    organizationScope: ActorOrganizationScope,
  ) {
    return removeScopedClass(this.prisma, id, tenantId, organizationScope);
  }

  /**
   * List the subjects taught in a class section (join via class_subjects).
   * `classId` is the class_sections id used throughout this codebase.
   */
  getSubjects(
    classId: string,
    tenantId: string,
    organizationScope: ActorOrganizationScope,
  ) {
    return getScopedClassSubjects(
      this.prisma,
      classId,
      tenantId,
      organizationScope,
    );
  }

  getStudentCount(
    classId: string,
    tenantId: string,
    organizationScope: ActorOrganizationScope,
  ) {
    return getScopedClassStudentCount(
      this.prisma,
      this.logger,
      classId,
      tenantId,
      organizationScope,
    );
  }

  findAllGradeLevels(userId: string) {
    return this.gradeLevelsService.findAllGradeLevels(userId);
  }

  findHeldGradeLevels(userId: string, held: string[]) {
    return this.gradeLevelsService.findAllGradeLevels(userId, held);
  }

  createGradeLevel(
    userId: string,
    data: Prisma.grade_levelsUncheckedCreateInput,
    grantedSchool?: string,
  ) {
    return this.gradeLevelsService.createGradeLevel(
      userId,
      data,
      grantedSchool,
    );
  }

  updateGradeLevel(
    id: string,
    tenantId: string,
    data: Prisma.grade_levelsUncheckedUpdateInput,
    actorUserId: string,
  ) {
    return this.gradeLevelsService.updateGradeLevel(
      id,
      tenantId,
      data,
      actorUserId,
    );
  }

  removeGradeLevel(id: string, tenantId: string, actorUserId: string) {
    return this.gradeLevelsService.removeGradeLevel(id, tenantId, actorUserId);
  }
}
