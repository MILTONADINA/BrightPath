import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { writeControlAudit } from '../cohort-profiles/control-plane-audit.helper';
import { PrismaService } from '../prisma/prisma.service';
import type { OfflineBoundaryListQueryDto } from './dto/offline-boundary-admin.dto';
import {
  OFFLINE_NAMEABLE_OPERATIONS,
  type OfflineNameableOperationId,
  versionKey,
} from './offline-nameable-operations';

const CONFLICT = {
  code: 'OFFLINE.BOUNDARY.CONFLICT',
  message: 'A version of this operation is already open or already withdrawn',
};
const RESOURCE_TYPE = 'surface_offline_boundary';

/**
 * Feature 27 FR-014 control-plane writer (no tenant data). One row is one
 * version; the compiled release profile still bounds every row, so a row never
 * admits a journey by itself.
 */
@Injectable()
export class OfflineBoundaryAdminService {
  constructor(private readonly prisma: PrismaService) {}

  options() {
    return { operations: [...OFFLINE_NAMEABLE_OPERATIONS] };
  }

  async publish(actorId: string, operationId: OfflineNameableOperationId) {
    const operation = OFFLINE_NAMEABLE_OPERATIONS.find(
      (o) => o.catalogue_operation_id === operationId,
    );
    if (!operation) {
      throw new BadRequestException('Operation cannot be named offline');
    }
    const { label: _label, ...fixed } = operation;
    return this.prisma.$transaction(
      async (tx) => {
        const open = await tx.surface_offline_boundary.findFirst({
          where: { ...versionKey(operation), effective_to: null },
          select: { id: true },
        });
        if (open) throw new ConflictException(CONFLICT);
        const row = await tx.surface_offline_boundary.create({
          data: {
            ...fixed,
            ...versionKey(operation),
            effective_from: new Date(),
            effective_to: null,
          },
        });
        await writeControlAudit(tx, {
          action: 'offline.boundary.version.published',
          resource_type: RESOURCE_TYPE,
          resource_id: row.id,
          outcome_code: 'PUBLISHED',
          actor_id: actorId,
          details: { catalogue_operation_id: operationId },
        });
        return row;
      },
      { isolationLevel: 'Serializable' },
    );
  }

  async list(query: OfflineBoundaryListQueryDto) {
    const limit = Math.min(query.limit ?? 25, 100);
    const rows = await this.prisma.surface_offline_boundary.findMany({
      where: query.cursor ? { id: { gt: query.cursor } } : {},
      orderBy: { id: 'asc' },
      take: limit + 1,
    });
    const now = new Date();
    const items = rows.slice(0, limit).map((row) => ({
      ...row,
      state:
        row.effective_to && row.effective_to <= now
          ? ('WITHDRAWN' as const)
          : ('PUBLISHED' as const),
    }));
    return {
      items,
      next_cursor: rows.length > limit ? items[items.length - 1].id : null,
      pagination: 'LIVE_KEYSET' as const,
    };
  }

  /** Ends every open version of the operation at the server time. */
  async withdraw(actorId: string, id: string) {
    return this.prisma.$transaction(async (tx) => {
      const row = await tx.surface_offline_boundary.findUnique({
        where: { id },
      });
      if (!row) throw new NotFoundException('Record not found');
      const key = {
        profile_id: row.profile_id,
        surface: row.surface,
        journey_id: row.journey_id,
        catalogue_operation_id: row.catalogue_operation_id,
      };
      const open = await tx.surface_offline_boundary.findMany({
        where: { ...key, effective_to: null },
        orderBy: { effective_from: 'desc' },
        take: 100,
        select: { id: true, effective_from: true },
      });
      if (!open.some((version) => version.id === id)) {
        throw new ConflictException(CONFLICT);
      }
      // The window check needs an end after every start it closes.
      const effectiveTo = new Date(
        Math.max(Date.now(), open[0].effective_from.getTime() + 1),
      );
      await tx.surface_offline_boundary.updateMany({
        where: { ...key, effective_to: null },
        data: { effective_to: effectiveTo },
      });
      await writeControlAudit(tx, {
        action: 'offline.boundary.version.withdrawn',
        resource_type: RESOURCE_TYPE,
        resource_id: id,
        outcome_code: 'WITHDRAWN',
        actor_id: actorId,
        details: { catalogue_operation_id: row.catalogue_operation_id },
      });
      return { ...row, effective_to: effectiveTo, state: 'WITHDRAWN' as const };
    });
  }
}
