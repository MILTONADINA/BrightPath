import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CreateGuardianDto } from './dto/create-guardian.dto';
import { UpdateGuardianDto } from './dto/update-guardian.dto';
import { LinkGuardianToStudentDto } from './dto/link-guardian.dto';
import { Prisma } from '@prisma/client';
import { GuardiansLinksService } from './guardians-links.service';
import {
  GUARDIAN_DETAIL_SELECT,
  GUARDIAN_SAFE_SELECT,
} from './guardians.selects';
import { resolveGuardianListScope } from './guardians-org-scope.helper';

@Injectable()
export class GuardiansService {
  constructor(
    private prisma: PrismaService,
    private linksService: GuardiansLinksService,
  ) {}

  async create(createGuardianDto: CreateGuardianDto, tenantId: string) {
    // Explicit allowlist — only real guardians columns reach Prisma. No
    // `...dto` spread, so a phantom DTO field (e.g. the old organization_id)
    // can never 500. The DTO's tenant_id is ignored in favour of the scoped
    // tenantId param.
    const data: Prisma.guardiansUncheckedCreateInput = {
      tenant_id: tenantId,
      first_name: createGuardianDto.first_name,
      last_name: createGuardianDto.last_name,
      phone_primary: createGuardianDto.phone_primary,
      user_id: createGuardianDto.user_id,
      title: createGuardianDto.title,
      phone_secondary: createGuardianDto.phone_secondary,
      email: createGuardianDto.email,
      address: createGuardianDto.address,
      city: createGuardianDto.city,
      postal_code: createGuardianDto.postal_code,
      occupation: createGuardianDto.occupation,
      employer: createGuardianDto.employer,
      work_phone: createGuardianDto.work_phone,
      national_id: createGuardianDto.national_id,
      photo_url: createGuardianDto.photo_url,
      preferred_language: createGuardianDto.preferred_language,
      preferred_contact_method: createGuardianDto.preferred_contact_method,
      sms_opt_in: createGuardianDto.sms_opt_in,
      email_opt_in: createGuardianDto.email_opt_in,
      updated_at: new Date(),
    };
    return this.prisma.guardians.create({ data });
  }

  // INV-TENANCY-003: the organization argument is APPLIED, not discarded.
  async findAll(tenantId: string, organizationId?: string) {
    const scope = await resolveGuardianListScope(
      this.prisma,
      tenantId,
      organizationId,
    );
    return this.prisma.guardians.findMany({
      // R76 #7: explicit select (no national_id/employer/work_phone leak).
      ...scope,
      orderBy: { created_at: 'desc' },
      take: 100,
    });
  }

  async findOne(id: string, tenantId: string) {
    const guardian = await this.prisma.guardians.findFirst({
      where: { id, tenant_id: tenantId },
      // R76 #7: explicit select (no national_id/occupation/employer/work_phone).
      select: GUARDIAN_DETAIL_SELECT,
    });

    if (!guardian) {
      throw new NotFoundException(`Guardian with ID ${id} not found`);
    }

    return guardian;
  }

  async findByPhone(phone: string, tenantId: string) {
    return this.prisma.guardians.findFirst({
      where: { phone_primary: phone, tenant_id: tenantId },
      // R76 #7: explicit select (no national_id/occupation/employer/work_phone).
      select: GUARDIAN_SAFE_SELECT,
    });
  }

  async findByStudentId(studentId: string, tenantId: string) {
    return this.prisma.guardians.findMany({
      where: {
        tenant_id: tenantId,
        student_guardians: { some: { student_id: studentId } },
      },
      // R76 #7: explicit select (no national_id/occupation/employer/work_phone).
      select: {
        ...GUARDIAN_SAFE_SELECT,
        student_guardians: {
          where: { student_id: studentId },
          select: {
            id: true,
            relationship: true,
            is_primary_contact: true,
            is_emergency_contact: true,
            student_id: true,
          },
        },
      },
      take: 100,
    });
  }

  async update(
    id: string,
    tenantId: string,
    updateGuardianDto: UpdateGuardianDto,
  ) {
    await this.findOne(id, tenantId);
    // Explicit allowlist — never let a client-supplied tenant_id/user_id reach
    // Prisma (mass-assignment / cross-tenant IDOR). Defense-in-depth even though
    // UpdateGuardianDto already omits those fields. Only set columns the body
    // actually provided so PATCH stays partial.
    const data: Prisma.guardiansUncheckedUpdateInput = {
      updated_at: new Date(),
    };
    const allowed = [
      'first_name',
      'last_name',
      'phone_primary',
      'title',
      'phone_secondary',
      'email',
      'address',
      'city',
      'postal_code',
      'occupation',
      'employer',
      'work_phone',
      'national_id',
      'photo_url',
      'preferred_language',
      'preferred_contact_method',
      'sms_opt_in',
      'email_opt_in',
    ] as const;
    for (const key of allowed) {
      if (updateGuardianDto[key] !== undefined) {
        data[key] = updateGuardianDto[key];
      }
    }
    // findOne above already tenant-verified the id; update is keyed by the
    // unique id.
    return this.prisma.guardians.update({
      where: { id },
      data,
    });
  }

  async remove(id: string, tenantId: string) {
    await this.findOne(id, tenantId);
    // R77 atomicity: the link delete + the guardian delete must be one unit —
    // a failure after the first would otherwise orphan link rows or leave the
    // guardian without its links. findOne already tenant-verified the id.
    return this.prisma.$transaction(async (tx) => {
      await tx.student_guardians.deleteMany({ where: { guardian_id: id } });
      return tx.guardians.deleteMany({ where: { id, tenant_id: tenantId } });
    });
  }

  // ── Delegated to GuardiansLinksService ──

  linkToStudent(linkDto: LinkGuardianToStudentDto) {
    return this.linksService.linkToStudent(linkDto);
  }

  unlinkFromStudent(studentId: string, guardianId: string, tenantId: string) {
    return this.linksService.unlinkFromStudent(studentId, guardianId, tenantId);
  }

  updateStudentGuardianLink(
    linkId: string,
    tenantId: string,
    updateData: Partial<LinkGuardianToStudentDto>,
  ) {
    return this.linksService.updateStudentGuardianLink(
      linkId,
      tenantId,
      updateData,
    );
  }

  findStudentsByGuardian(guardianId: string, tenantId: string) {
    return this.linksService.findStudentsByGuardian(guardianId, tenantId);
  }

  deleteLinkById(linkId: string, tenantId: string) {
    return this.linksService.deleteLinkById(linkId, tenantId);
  }
}
