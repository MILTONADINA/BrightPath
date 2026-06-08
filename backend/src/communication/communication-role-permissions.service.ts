import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { UpsertRolePermissionDto } from './dto/comm-role-permission.dto';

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

  async upsert(tenantId: string, dto: UpsertRolePermissionDto) {
    const channel = dto.channel ?? 'email';
    const existing = await this.prisma.communication_role_permissions.findFirst(
      {
        where: { tenant_id: tenantId, role: dto.role, channel },
        select: { id: true },
      },
    );
    const fields: Prisma.communication_role_permissionsUncheckedUpdateInput = {
      updated_at: new Date(),
    };
    if (dto.can_send !== undefined) fields.can_send = dto.can_send;
    if (dto.can_broadcast !== undefined)
      fields.can_broadcast = dto.can_broadcast;
    if (dto.requires_approval !== undefined)
      fields.requires_approval = dto.requires_approval;
    if (dto.daily_limit !== undefined) fields.daily_limit = dto.daily_limit;

    const row = existing
      ? await this.prisma.communication_role_permissions.update({
          where: { id: existing.id },
          data: fields,
        })
      : await this.prisma.communication_role_permissions.create({
          data: {
            tenant_id: tenantId,
            role: dto.role,
            channel,
            can_send: dto.can_send ?? false,
            can_broadcast: dto.can_broadcast ?? false,
            requires_approval: dto.requires_approval ?? false,
            daily_limit: dto.daily_limit ?? null,
          },
        });
    return CommunicationRolePermissionsService.toResponse(row);
  }
}
