import {
  BadRequestException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import { lockLiveStudent } from '../common/lock-live-student.helper';
import { LinkGuardianToStudentDto } from './dto/link-guardian.dto';
import {
  linkSchool,
  requireLinkableGuardian,
} from './guardian-link-admin.guard';
import { beforeWrite } from '../common/errors/before-write.helper';
import { guardianReviewRequired } from './guardian-review-required';
import {
  guardianStudentLinkWhere,
  guardianTargetStudentWhere,
} from './guardians-access.helper';

/** Relationship writes share the student lock with parent-only boarding writes. */
export async function createGuardianStudentLink(
  prisma: PrismaService,
  linkDto: LinkGuardianToStudentDto,
  scope?: ActorOrganizationScope,
  actor?: string,
) {
  const tenantId = linkDto.tenant_id;
  if (!tenantId) {
    throw new ForbiddenException(
      'User not found or not associated with a tenant',
    );
  }
  const student = await prisma.students.findFirst({
    where: {
      id: linkDto.student_id,
      ...guardianTargetStudentWhere(tenantId, scope),
    },
    select: { id: true },
  });
  if (!student) throw new NotFoundException('Student not found');
  const guardian = await prisma.guardians.findFirst({
    where: { id: linkDto.guardian_id, tenant_id: tenantId },
    select: { id: true },
  });
  if (!guardian) throw new NotFoundException('Guardian not found');
  const existing = await prisma.student_guardians.findFirst({
    where: {
      student_id: linkDto.student_id,
      guardian_id: linkDto.guardian_id,
      tenant_id: tenantId,
    },
  });
  if (existing) {
    throw new BadRequestException('Guardian is already linked to this student');
  }

  return prisma.$transaction(async (tx) => {
    await lockLiveStudent(tx, linkDto.student_id, tenantId);
    if (actor)
      await beforeWrite(async () => {
        const school = await linkSchool(
          tx,
          tenantId,
          actor,
          linkDto.student_id,
        );
        // Serialize competing first attachments; take a fresh snapshot after waiting.
        await tx.$queryRaw`SELECT id FROM public.guardians WHERE tenant_id=${tenantId}::uuid
        AND id=${linkDto.guardian_id}::uuid FOR UPDATE`;
        await requireLinkableGuardian(
          tx,
          tenantId,
          school,
          linkDto.guardian_id,
        );
      });
    const currentStudent = await tx.students.findFirst({
      where: {
        id: linkDto.student_id,
        ...guardianTargetStudentWhere(tenantId, scope),
      },
      select: { id: true },
    });
    if (!currentStudent) throw new NotFoundException('Student not found');
    const currentGuardian = await tx.guardians.findFirst({
      where: { id: linkDto.guardian_id, tenant_id: tenantId },
      select: { id: true },
    });
    if (!currentGuardian) throw new NotFoundException('Guardian not found');
    const currentLink = await tx.student_guardians.findFirst({
      where: {
        student_id: linkDto.student_id,
        guardian_id: linkDto.guardian_id,
        tenant_id: tenantId,
      },
    });
    if (currentLink) {
      throw new BadRequestException(
        'Guardian is already linked to this student',
      );
    }
    if (linkDto.is_primary_contact) {
      await tx.student_guardians.updateMany({
        where: {
          student_id: linkDto.student_id,
          tenant_id: tenantId,
          is_primary_contact: true,
        },
        data: { is_primary_contact: false },
      });
    }
    return tx.student_guardians.create({
      data: { ...linkDto, tenant_id: tenantId, updated_at: new Date() },
    });
  });
}

/** A missing or out-of-scope link stays a 404; a real one is never removed here. */
export async function unlinkGuardianStudentLink(
  prisma: PrismaService,
  studentId: string,
  guardianId: string,
  tenantId: string,
  scope?: ActorOrganizationScope,
): Promise<never> {
  const link = await prisma.student_guardians.findFirst({
    where: {
      student_id: studentId,
      guardian_id: guardianId,
      ...guardianStudentLinkWhere(tenantId, scope),
    },
  });
  if (!link) {
    throw new NotFoundException('Link between student and guardian not found');
  }
  throw guardianReviewRequired();
}

export async function deleteGuardianStudentLink(
  prisma: PrismaService,
  linkId: string,
  tenantId: string,
  scope?: ActorOrganizationScope,
): Promise<never> {
  const link = await prisma.student_guardians.findFirst({
    where: { id: linkId, ...guardianStudentLinkWhere(tenantId, scope) },
  });
  if (!link) throw new NotFoundException('Guardian-student link not found');
  throw guardianReviewRequired();
}

export async function updateGuardianStudentLink(
  prisma: PrismaService,
  linkId: string,
  tenantId: string,
  updateData: Partial<LinkGuardianToStudentDto>,
  scope?: ActorOrganizationScope,
) {
  const link = await prisma.student_guardians.findFirst({
    where: { id: linkId, ...guardianStudentLinkWhere(tenantId, scope) },
  });
  if (!link) throw new NotFoundException('Guardian-student link not found');
  return prisma.$transaction(async (tx) => {
    await lockLiveStudent(tx, link.student_id, tenantId);
    const current = await tx.student_guardians.findFirst({
      where: { id: linkId, ...guardianStudentLinkWhere(tenantId, scope) },
    });
    if (!current)
      throw new NotFoundException('Guardian-student link not found');
    const custody = updateData.custody_rights;
    if (
      (updateData.can_pickup === false && current.can_pickup) ||
      (custody !== undefined && custody !== current.custody_rights)
    )
      throw guardianReviewRequired();
    if (updateData.is_primary_contact) {
      await tx.student_guardians.updateMany({
        where: {
          student_id: current.student_id,
          tenant_id: tenantId,
          is_primary_contact: true,
          id: { not: linkId },
        },
        data: { is_primary_contact: false },
      });
    }
    return tx.student_guardians.update({
      where: { id: linkId },
      data: { ...updateData, updated_at: new Date() },
    });
  });
}
