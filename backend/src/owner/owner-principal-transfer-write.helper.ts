import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { assertActivePrincipalMember } from '../common/principal-transfer-member.guard';
import { PrismaService } from '../prisma/prisma.service';
import { PrincipalTransferRequestDto } from './dto/principal-transfer-request.dto';
import { resolveTransferablePrincipalAssignment } from '../auth/principal-transfer-role.helper';
import {
  PENDING_MIGRATION,
  requireAppliedSchema,
} from '../common/pending-schema.helper';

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

  // The school row is authoritative. currentPrincipalId is only a stale-form
  // check; it can never select a different source principal.
  if (!school.principal_id) {
    throw new BadRequestException(
      'No current principal to transfer from; assign one first.',
    );
  }
  const current = await prisma.staff.findFirst({
    where: {
      tenant_id: tenantId,
      deleted_at: null,
      OR: [
        { profile_id: school.principal_id },
        { user_id: school.principal_id },
      ],
    },
    select: { user_id: true },
  });
  const fromPrincipalId = current?.user_id;
  if (!fromPrincipalId) {
    throw new BadRequestException('School principal is not active staff');
  }
  if (dto.currentPrincipalId && dto.currentPrincipalId !== fromPrincipalId) {
    throw new BadRequestException('Current principal no longer matches school');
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
  // for the same school/source pair.
  // If one already awaits approval, return it instead of creating a second.
  return requireAppliedSchema(
    'Principal transfer scheduling',
    PENDING_MIGRATION.SCHEDULE_PRINCIPAL_TRANSFERS,
    () =>
      prisma.$transaction(
        async (tx) => {
          await tx.$executeRaw(Prisma.sql`
            SELECT pg_advisory_xact_lock(
              hashtextextended(
                ${`${tenantId}:${school.id}:${fromPrincipalId}`},
                0
              )
            )
          `);
          const existingPending =
            await tx.principal_transfer_requests.findFirst({
              where: {
                tenant_id: tenantId,
                school_id: school.id,
                from_principal_id: fromPrincipalId,
                status: { in: ['pending', 'scheduled'] },
              },
            });
          if (existingPending) return existingPending;
          return tx.principal_transfer_requests.create({
            data: {
              tenant_id: tenantId,
              school_id: school.id,
              from_principal_id: fromPrincipalId,
              to_principal_id: dto.requestedPrincipalId,
              reason: dto.reason ?? 'Owner-initiated transfer',
              effective_date: dto.effectiveDate
                ? new Date(dto.effectiveDate)
                : new Date(),
              status: 'pending',
            },
          });
        },
        { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
      ),
  ).catch(async (error) => {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === 'P2002'
    ) {
      const winner = await prisma.principal_transfer_requests.findFirst({
        where: {
          tenant_id: tenantId,
          school_id: school.id,
          from_principal_id: fromPrincipalId,
          status: { in: ['pending', 'scheduled'] },
        },
      });
      if (winner) return winner;
      throw new ConflictException('A principal transfer is already pending');
    }
    throw error;
  });
}
