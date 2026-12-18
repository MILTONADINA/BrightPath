import {
  BadRequestException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import { lockLiveStudent } from '../common/lock-live-student.helper';
import { LinkGuardianToStudentDto } from './dto/link-guardian.dto';
import { bumpGuardianRelationshipEnd } from './guardian-authority-bump.helper';
import {
  guardianStudentLinkWhere,
  guardianTargetStudentWhere,
} from './guardians-access.helper';

/** Relationship writes share the student lock with parent-only boarding writes. */
export async function createGuardianStudentLink(
  prisma: PrismaService,
  linkDto: LinkGuardianToStudentDto,
  scope?: ActorOrganizationScope,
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

export async function unlinkGuardianStudentLink(
  prisma: PrismaService,
  studentId: string,
  guardianId: string,
  tenantId: string,
  scope?: ActorOrganizationScope,
) {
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
  return prisma.$transaction(async (tx) => {
    await lockLiveStudent(tx, studentId, tenantId);
    const current = await tx.student_guardians.findFirst({
      where: {
        id: link.id,
        student_id: studentId,
        guardian_id: guardianId,
        ...guardianStudentLinkWhere(tenantId, scope),
      },
      select: { id: true },
    });
    if (!current) {
      throw new NotFoundException(
        'Link between student and guardian not found',
      );
    }
    const removed = await tx.student_guardians.deleteMany({
      where: { id: current.id, tenant_id: tenantId },
    });
    await bumpGuardianRelationshipEnd(tx, tenantId, guardianId);
    return removed;
  });
}

export async function deleteGuardianStudentLink(
  prisma: PrismaService,
  linkId: string,
  tenantId: string,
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
      select: { id: true },
    });
    if (!current)
      throw new NotFoundException('Guardian-student link not found');
    const removed = await tx.student_guardians.deleteMany({
      where: { id: current.id, tenant_id: tenantId },
    });
    await bumpGuardianRelationshipEnd(tx, tenantId, link.guardian_id);
    return removed;
  });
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
      where: { id: current.id, tenant_id: tenantId },
      data: { ...updateData, updated_at: new Date() },
    });
  });
}
