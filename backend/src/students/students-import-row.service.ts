import {
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { assertInviterCanGrant } from '../onboarding/invitation-role-ceiling';
import { StudentsService } from './students.service';
import { ImportStudentRowDto } from './dto/import-student-row.dto';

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
      where: { id: organizationId, tenant_id: actor.tenant_id },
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
    );
    return { tenantId: actor.tenant_id };
  }

  async create(dto: ImportStudentRowDto, actorUserId: string) {
    await this.assertTarget(actorUserId, dto.organization_id);
    const { organization_id, ...student } = dto;
    return this.students.createInOrganization(
      student,
      actorUserId,
      organization_id,
    );
  }
}
