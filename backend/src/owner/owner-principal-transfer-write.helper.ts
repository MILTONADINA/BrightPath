import {
  BadRequestException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { assertActivePrincipalMember } from '../common/principal-transfer-member.guard';
import { PrismaService } from '../prisma/prisma.service';
import { PrincipalTransferRequestDto } from './dto/principal-transfer-request.dto';
import { resolveTransferablePrincipalAssignment } from '../auth/principal-transfer-role.helper';

/** Create one tenant-safe, idempotent owner principal-transfer request. */
export async function createOwnerPrincipalTransferRequest(
  prisma: PrismaService,
  dto: PrincipalTransferRequestDto,
  tenantId: string,
) {
  if (!tenantId) throw new ForbiddenException('Tenant context required');

  const school = await prisma.schools.findFirst({
    where: { id: dto.schoolId, tenant_id: tenantId },
    select: { id: true, principal_id: true },
  });
  if (!school) throw new NotFoundException('School not found');

  // Resolve the FROM principal: explicit body value, else the school's
  // current principal_id (a profiles id) mapped back to its user_id.
  let fromPrincipalId = dto.currentPrincipalId ?? null;
  if (!fromPrincipalId && school.principal_id) {
    const current = await prisma.staff.findFirst({
      where: {
        profile_id: school.principal_id,
        tenant_id: tenantId,
        deleted_at: null,
      },
      select: { user_id: true },
    });
    fromPrincipalId = current?.user_id ?? null;
  }
  if (!fromPrincipalId) {
    throw new BadRequestException(
      'No current principal to transfer from; assign one first.',
    );
  }

  await assertActivePrincipalMember(
    prisma,
    tenantId,
    fromPrincipalId,
    'Source',
  );
  await resolveTransferablePrincipalAssignment(
    prisma,
    tenantId,
    fromPrincipalId,
  );
  await assertActivePrincipalMember(
    prisma,
    tenantId,
    dto.requestedPrincipalId,
    'Target',
  );

  // Idempotency: a double-submit must not open competing pending approvals
  // for the same source principal. There is no school column on the request,
  // so the SOURCE is keyed by (tenant_id, from_principal_id, status:'pending').
  // If one already awaits approval, return it instead of creating a second.
  const existingPending = await prisma.principal_transfer_requests.findFirst({
    where: {
      tenant_id: tenantId,
      from_principal_id: fromPrincipalId,
      status: 'pending',
    },
  });
  if (existingPending) return existingPending;

  return prisma.principal_transfer_requests.create({
    data: {
      tenant_id: tenantId,
      from_principal_id: fromPrincipalId,
      to_principal_id: dto.requestedPrincipalId,
      reason: dto.reason ?? 'Owner-initiated transfer',
      effective_date: dto.effectiveDate
        ? new Date(dto.effectiveDate)
        : new Date(),
      status: 'pending',
    },
  });
}
