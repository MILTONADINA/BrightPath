import {
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { StudentsService } from './students.service';
import { CreateProvisionedStudentDto } from './dto/create-provisioned-student.dto';
import { StudentsImportRowService } from './students-import-row.service';

@Injectable()
export class StudentsProvisionedAccountService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly students: StudentsService,
    private readonly importRows: StudentsImportRowService,
  ) {}

  async create(dto: CreateProvisionedStudentDto, actorUserId: string) {
    const actor = await this.prisma.profiles.findUnique({
      where: { id: actorUserId },
      select: { tenant_id: true },
    });
    if (!actor?.tenant_id) {
      throw new ForbiddenException('Caller tenant is required');
    }
    await this.importRows.assertTarget(actorUserId, dto.organization_id);

    const target = await this.prisma.profiles.findFirst({
      where: {
        id: dto.profile_id,
        tenant_id: actor.tenant_id,
        organization_id: dto.organization_id,
        archived_at: null,
        status: 'active',
      },
      select: { id: true },
    });
    if (!target) {
      throw new NotFoundException(
        'Provisioned student profile not found in caller organization',
      );
    }

    const role = await this.prisma.user_roles.findFirst({
      where: {
        user_id: target.id,
        tenant_id: actor.tenant_id,
        organization_id: dto.organization_id,
        role: 'student',
      },
      select: { id: true },
    });
    if (!role) {
      throw new ForbiddenException('Provisioned identity is not a student');
    }

    const existing = await this.prisma.students.findFirst({
      where: {
        tenant_id: actor.tenant_id,
        profile_id: target.id,
        deleted_at: null,
      },
      select: { id: true },
    });
    if (existing) {
      throw new ConflictException(
        'Provisioned identity already has an active student record',
      );
    }

    const { profile_id, organization_id, ...student } = dto;
    return this.students.createProvisioned(
      student,
      actorUserId,
      profile_id,
      organization_id,
    );
  }
}
