import { Injectable } from '@nestjs/common';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import { attendanceSchoolScope } from '../attendance/attendance-configured-session-read.helper';
import { PrismaService } from '../prisma/prisma.service';
import { listClassTeachers } from './class-teacher-list.helper';
import {
  writeClassTeacher,
  type ClassTeacherActor,
} from './class-teacher-write.helper';
import type {
  ClassTeacherAssignDto,
  ClassTeacherListQueryDto,
} from './dto/class-teacher.dto';

export interface ClassTeacherCaller {
  actorId: string;
  tenantId: string;
  scope: ActorOrganizationScope;
}

/** Feature 31 FR-001.c, at the school the academic writes use. */
@Injectable()
export class ClassTeacherService {
  constructor(private readonly prisma: PrismaService) {}

  private async at(caller: ClassTeacherCaller): Promise<ClassTeacherActor> {
    const { actorId, tenantId, scope } = caller;
    const organizationId = await attendanceSchoolScope(
      this.prisma,
      actorId,
      tenantId,
      scope,
    );
    return { actorId, tenantId, organizationId };
  }

  async list(caller: ClassTeacherCaller, query: ClassTeacherListQueryDto) {
    return listClassTeachers(this.prisma, await this.at(caller), query);
  }

  async assign(
    caller: ClassTeacherCaller,
    sectionId: string,
    dto: ClassTeacherAssignDto,
  ) {
    return writeClassTeacher(
      this.prisma,
      await this.at(caller),
      sectionId,
      { id: dto.staff_id },
      {
        id: dto.intent_id,
        operation: 'CLASS_TEACHER_ASSIGN',
        effect: { section_id: sectionId, staff_id: dto.staff_id },
      },
    );
  }

  async clear(caller: ClassTeacherCaller, sectionId: string, intentId: string) {
    return writeClassTeacher(
      this.prisma,
      await this.at(caller),
      sectionId,
      null,
      {
        id: intentId,
        operation: 'CLASS_TEACHER_CLEAR',
        effect: { section_id: sectionId },
      },
    );
  }
}
