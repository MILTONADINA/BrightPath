import { ConflictException } from '@nestjs/common';
import { Prisma, PrismaClient } from '@prisma/client';
import type { UpsertRolePermissionDto } from './dto/comm-role-permission.dto';
import { communicationMatrixRowsForIdentity } from './comm-send-permission-channel.helper';
import { bumpTenantAuthority } from '../tenancy-lifecycle/authority-generation-bump.helper';

type PermissionRow = Prisma.communication_role_permissionsGetPayload<
  Record<string, never>
>;

const SERIALIZABLE_ATTEMPTS = 3;

function updateFields(
  dto: UpsertRolePermissionDto,
): Prisma.communication_role_permissionsUncheckedUpdateInput {
  const fields: Prisma.communication_role_permissionsUncheckedUpdateInput = {
    updated_at: new Date(),
  };
  if (dto.can_send !== undefined) fields.can_send = dto.can_send;
  if (dto.can_broadcast !== undefined) fields.can_broadcast = dto.can_broadcast;
  if (dto.requires_approval !== undefined)
    fields.requires_approval = dto.requires_approval;
  if (dto.daily_limit !== undefined) fields.daily_limit = dto.daily_limit;
  return fields;
}

function canonicalResponse(
  row: PermissionRow,
  tenantId: string,
  role: string,
  channel: string,
): PermissionRow {
  return { ...row, tenant_id: tenantId, role, channel };
}

/**
 * Reconcile every equivalent row visible at this transaction's linearization
 * point. Serializable + bounded P2034 replay makes the read/write decision one
 * current-writer operation; it does not replace a future data migration or a
 * database canonical-key constraint for independently deployed legacy writers.
 */
export async function upsertCommunicationRolePermission(
  prisma: Pick<PrismaClient, '$transaction'>,
  tenantId: string,
  role: string,
  channel: string,
  dto: UpsertRolePermissionDto,
): Promise<PermissionRow> {
  const fields = updateFields(dto);
  let attempts = 0;
  for (;;) {
    try {
      return await prisma.$transaction(
        async (tx) => {
          const candidates = await tx.communication_role_permissions.findMany({
            // INV-AUTHZ-027: raw equality misses whitespace/case and aliases.
            where: { tenant_id: tenantId },
            orderBy: { id: 'asc' },
            // prisma-scan-allow-unbounded: every equivalent legacy policy
            // row present in this snapshot must receive the same update.
          });
          const existing = communicationMatrixRowsForIdentity(
            candidates,
            role,
            channel,
          );
          if (existing.length === 0) {
            const created = await tx.communication_role_permissions.create({
              data: {
                tenant_id: tenantId,
                role,
                channel,
                can_send: dto.can_send ?? false,
                can_broadcast: dto.can_broadcast ?? false,
                requires_approval: dto.requires_approval ?? false,
                daily_limit: dto.daily_limit ?? null,
              },
            });
            return canonicalResponse(created, tenantId, role, channel);
          }

          const updated: PermissionRow[] = [];
          for (const candidate of existing) {
            updated.push(
              await tx.communication_role_permissions.update({
                // Backend Prisma bypasses RLS: bind tenancy on every mutation.
                where: { id: candidate.id, tenant_id: tenantId },
                data: fields,
              }),
            );
          }
          // FR-003: a role permission change applies to every holder of the
          // role, who cannot be enumerated here, so bump the tenant.
          await bumpTenantAuthority(tx, {
            tenantId,
            reason: 'PROFILE_PERMISSION',
            actorUserId: null,
          });
          const representative =
            updated.find(
              (row) => row.role === role && row.channel === channel,
            ) ?? updated[0];
          return canonicalResponse(representative, tenantId, role, channel);
        },
        { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
      );
    } catch (error) {
      attempts += 1;
      const retryable =
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2034';
      if (!retryable) throw error;
      if (attempts >= SERIALIZABLE_ATTEMPTS) {
        throw new ConflictException(
          'Communication permission changed concurrently; retry the request',
        );
      }
    }
  }
}
