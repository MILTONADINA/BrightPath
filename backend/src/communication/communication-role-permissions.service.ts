import {
  BadRequestException,
  ForbiddenException,
  Injectable,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { UpsertRolePermissionDto } from './dto/comm-role-permission.dto';
import { CommunicationOperationalPermissionResponseDto } from './dto/communication-operational-permission-response.dto';
import {
  evaluateCommSendPermission,
  type CommMatrixRow,
} from './comm-send-permission.guard';
import {
  canonicalCommunicationChannel,
  canonicalCommunicationRole,
} from './comm-send-permission-channel.helper';
import { canonicalCommunicationProjectionRoles } from './communication-permission-projection.helper';
import { upsertCommunicationRolePermission } from './communication-role-permission-upsert.helper';

type Row = Prisma.communication_role_permissionsGetPayload<
  Record<string, never>
>;

/**
 * Per-(role, channel) communication permissions. Tenant-scoped on top of RLS.
 * Upsert is keyed by (tenant_id, role, channel) so the portal can toggle a
 * single flag without clobbering the others.
 */
@Injectable()
export class CommunicationRolePermissionsService {
  constructor(private readonly prisma: PrismaService) {}

  private static toResponse(row: Row) {
    return {
      ...row,
      created_at: row.created_at?.toISOString() ?? null,
      updated_at: row.updated_at?.toISOString() ?? null,
    };
  }

  async list(tenantId: string) {
    const rows = await this.prisma.communication_role_permissions.findMany({
      where: { tenant_id: tenantId },
      orderBy: [{ role: 'asc' }, { channel: 'asc' }],
      take: 200,
    });
    return rows.map((r) => CommunicationRolePermissionsService.toResponse(r));
  }

  /**
   * Compatibility projection for the sender audience selector. Unlike
   * `list()`, this never publishes the tenant's role-policy catalogue: only
   * rows canonically matching RolesGuard-authorized caller roles survive, and
   * configuration identity, tenancy, timestamps, and limits are not selected.
   */
  async listOperational(
    tenantId: string,
    authorizedRoles: readonly string[],
  ): Promise<CommunicationOperationalPermissionResponseDto[]> {
    if (!tenantId) {
      throw new ForbiddenException(
        'Route-authorized communication roles are required',
      );
    }
    const allowedRoles = new Set(
      canonicalCommunicationProjectionRoles(authorizedRoles),
    );
    const rows = await this.prisma.communication_role_permissions.findMany({
      where: { tenant_id: tenantId },
      select: {
        role: true,
        channel: true,
        can_send: true,
        can_broadcast: true,
        requires_approval: true,
      },
      // prisma-scan-allow-unbounded: aliases are normalized after the read and
      // every matching row participates in the guard's any-grant semantics.
    });

    const grouped = new Map<
      string,
      {
        role: string;
        channel: string;
        rows: CommMatrixRow[];
      }
    >();
    for (const row of rows) {
      const role = canonicalCommunicationRole(row.role);
      if (!role || !allowedRoles.has(role)) continue;
      const channel = canonicalCommunicationChannel(row.channel);
      if (!channel) continue;
      const key = `${role}\u0000${channel}`;
      const existing = grouped.get(key);
      const matrixRow = {
        role,
        can_send: row.can_send,
        can_broadcast: row.can_broadcast,
        requires_approval: row.requires_approval,
      };
      if (existing) existing.rows.push(matrixRow);
      else grouped.set(key, { role, channel, rows: [matrixRow] });
    }

    return [...grouped.values()]
      .map(({ role, channel, rows: roleRows }) => {
        const send = evaluateCommSendPermission(roleRows, [role], 'send');
        const broadcast = evaluateCommSendPermission(
          roleRows,
          [role],
          'broadcast',
        );
        return {
          role,
          channel,
          can_send: send.allowed,
          can_broadcast: broadcast.allowed,
          // The compatibility shape predates action-specific approval flags.
          // Publish the safe union: never claim immediate dispatch when either
          // available action would require approval under the real guard.
          requires_approval:
            (send.allowed && send.requiresApproval === true) ||
            (broadcast.allowed && broadcast.requiresApproval === true),
        };
      })
      .sort(
        (left, right) =>
          left.role.localeCompare(right.role) ||
          left.channel.localeCompare(right.channel),
      );
  }

  async upsert(tenantId: string, dto: UpsertRolePermissionDto) {
    const role = canonicalCommunicationRole(dto.role);
    const channel = canonicalCommunicationChannel(dto.channel ?? 'email');
    if (!role || !channel) {
      throw new BadRequestException(
        'Communication role and channel are required',
      );
    }
    const row = await upsertCommunicationRolePermission(
      this.prisma,
      tenantId,
      role,
      channel,
      dto,
    );
    return CommunicationRolePermissionsService.toResponse(row);
  }
}
