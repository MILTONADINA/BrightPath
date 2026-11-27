import {
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { operationalSchoolWhere } from '../common/operational-school-scope.helper';
import { PrismaService } from '../prisma/prisma.service';
import { assertInviterCanGrant } from '../onboarding/invitation-role-ceiling';
import { SCHOOL_IMPORT_AUTHORIZING_ROLES } from '../onboarding/inviter-authorizing-roles';
import { StudentsService } from './students.service';
import { ImportStudentRowDto } from './dto/import-student-row.dto';
import type { StudentBulkImportEffectIdentity } from './student-bulk-import-effect.helper';
import { reconcileStudentBulkImportEffect } from './student-bulk-import-effect.helper';

@Injectable()
export class StudentsImportRowService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly students: StudentsService,
  ) {}

  async assertTarget(
    actorUserId: string,
    organizationId: string,
  ): Promise<{ tenantId: string }> {
    const actor = await this.prisma.profiles.findUnique({
      where: { id: actorUserId },
      select: { tenant_id: true },
    });
    if (!actor?.tenant_id) {
      throw new ForbiddenException('Caller tenant is required');
    }
    const organization = await this.prisma.organizations.findFirst({
      where: operationalSchoolWhere(actor.tenant_id, organizationId),
      select: { id: true },
    });
    if (!organization) {
      throw new NotFoundException('Import organization not found in tenant');
    }
    await assertInviterCanGrant(
      this.prisma,
      actor.tenant_id,
      actorUserId,
      'student',
      organization.id,
      SCHOOL_IMPORT_AUTHORIZING_ROLES,
    );
    return { tenantId: actor.tenant_id };
  }

  async create(
    dto: ImportStudentRowDto,
    actorUserId: string,
    bulkImportEffect?: StudentBulkImportEffectIdentity,
  ) {
    if (bulkImportEffect) {
      const replay = await this.prisma.$transaction((tx) =>
        reconcileStudentBulkImportEffect(tx, bulkImportEffect),
      );
      if (replay) return replay;
    }
    await this.assertTarget(actorUserId, dto.organization_id);
    const { organization_id, ...student } = dto;
    try {
      return await this.students.createInOrganization(
        student,
        actorUserId,
        organization_id,
        bulkImportEffect,
      );
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2002'
      ) {
        throw new ConflictException(
          'Student import conflicts with an existing record',
        );
      }
      throw error;
    }
  }
}
