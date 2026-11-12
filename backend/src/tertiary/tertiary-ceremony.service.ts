import { Injectable } from '@nestjs/common';
import { AuditService } from '../audit/audit.service';
import { PrismaService } from '../prisma/prisma.service';
import { TertiaryPublishCeremonyDto } from './dto/tertiary-graduation.dto';
import { auditTertiary, createIdempotent } from './tertiary-db.helper';
import {
  resolveTertiaryCtx,
  scopeWhere,
  type TertiaryActor,
  type TertiaryCtx,
} from './tertiary-scope.helper';

const SELECT = {
  id: true,
  ceremony_key: true,
  version_no: true,
  audience: true,
  capacity: true,
  interval_start: true,
  interval_end: true,
  status: true,
} as const;

/**
 * Ceremony versions (FR-014, US-84.10): a published version fixes the audience,
 * capacity and school-local interval. Publishing a changed version supersedes
 * the previous one and CANCELS its reservations with a retained event - none is
 * silently carried over to the new interval.
 */
@Injectable()
export class TertiaryCeremonyService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  async publish(actor: TertiaryActor, dto: TertiaryPublishCeremonyDto) {
    const ctx = await resolveTertiaryCtx(
      this.prisma,
      actor,
      dto.organization_id,
    );
    const { row, replayed } = await createIdempotent({
      find: () =>
        this.prisma.tertiary_ceremonies.findFirst({
          where: { ...scopeWhere(ctx), intent_id: dto.intent_id },
          select: SELECT,
        }),
      expected: {
        ceremony_key: dto.ceremony_key,
        audience: dto.audience,
        capacity: dto.capacity,
        interval_start: dto.interval_start,
        interval_end: dto.interval_end,
      },
      create: () => this.append(ctx, dto),
    });
    return {
      id: row.id,
      ceremony_key: row.ceremony_key,
      version_no: row.version_no,
      audience: row.audience,
      capacity: row.capacity,
      interval_start: row.interval_start.toISOString(),
      interval_end: row.interval_end.toISOString(),
      status: row.status,
      replayed,
    };
  }

  private append(ctx: TertiaryCtx, dto: TertiaryPublishCeremonyDto) {
    return this.prisma.$transaction(async (tx) => {
      const latest = await tx.tertiary_ceremonies.findFirst({
        where: { ceremony_key: dto.ceremony_key, ...scopeWhere(ctx) },
        orderBy: { version_no: 'desc' },
        select: { id: true, version_no: true, status: true, capacity: true },
      });
      if (latest?.status === 'published') {
        await tx.tertiary_ceremonies.update({
          where: { id: latest.id, ...scopeWhere(ctx) },
          data: { status: 'superseded' },
        });
        // Reservations never exceed capacity, so this read is bounded.
        const reserved = await tx.tertiary_ceremony_registrations.findMany({
          where: {
            ceremony_id: latest.id,
            ...scopeWhere(ctx),
            state: 'RESERVED',
          },
          select: { id: true },
          take: latest.capacity + 1,
        });
        if (reserved.length > 0) {
          await tx.tertiary_ceremony_registrations.updateMany({
            where: {
              ceremony_id: latest.id,
              ...scopeWhere(ctx),
              state: 'RESERVED',
            },
            data: { state: 'CANCELLED' },
          });
          await tx.tertiary_ceremony_registration_events.createMany({
            data: reserved.map((r) => ({
              ...scopeWhere(ctx),
              registration_id: r.id,
              event: 'CANCELLED',
              reason: 'ceremony_version_changed',
              actor_id: ctx.actorId,
              intent_id: `ceremony-version-change:${r.id}`,
            })),
          });
        }
      }
      const created = await tx.tertiary_ceremonies.create({
        data: {
          ...scopeWhere(ctx),
          ceremony_key: dto.ceremony_key,
          version_no: (latest?.version_no ?? 0) + 1,
          title: dto.title,
          audience: dto.audience,
          capacity: dto.capacity,
          interval_start: dto.interval_start,
          interval_end: dto.interval_end,
          reserved_count: 0,
          status: 'published',
          published_by: ctx.actorId,
          intent_id: dto.intent_id,
        },
        select: SELECT,
      });
      await auditTertiary(
        this.audit,
        ctx,
        tx,
        'tertiary_ceremony',
        created.id,
        {
          version_no: created.version_no,
        },
      );
      return created;
    });
  }
}
