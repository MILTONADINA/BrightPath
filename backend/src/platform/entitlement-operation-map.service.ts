import {
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { beforeWrite } from '../common/errors/before-write.helper';
import {
  PlanCatalogueAuthority,
  type PlanDutyCapability,
} from './plan-catalogue-authority';
import type {
  OperationMapChoiceQueryDto,
  OperationMapDetailDto,
  OperationMapDraftDto,
  OperationMapPageDto,
  OperationMapQueryDto,
  OperationMapSummaryDto,
} from './dto/entitlement-operation-map.dto';
import {
  isMappableOperation,
  MAPPABLE_OPERATIONS,
} from './entitlement-operation-map-choices.helper';

// Closed platform catalogue: no tenant or school rows to predicate.
const summary = Prisma.sql`
  SELECT map_version, min(state) AS state, min(source_ref) AS reason,
    count(*)::int AS entry_count, min(drafted_by::text) AS drafted_by,
    to_jsonb(min(created_at)) AS drafted_at,
    min(approved_by::text) AS approved_by,
    to_jsonb(min(approved_at)) AS approved_at
  FROM public.entitlement_operation_maps`;

const conflict = () => new ConflictException('SAAS.OPERATION_MAP.CONFLICT');

@Injectable()
export class EntitlementOperationMapService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly authority: PlanCatalogueAuthority,
  ) {}

  async list(
    actor: string,
    query: OperationMapQueryDto,
  ): Promise<OperationMapPageDto> {
    await this.authority.assert(actor, 'saas.catalog.manage');
    const limit = Math.min(query.limit ?? 25, 100);
    const cursor = query.cursor ?? null;
    const rows = await this.prisma.$queryRaw<OperationMapSummaryDto[]>(
      Prisma.sql`${summary}
        WHERE ${cursor}::integer IS NULL OR map_version < ${cursor}::integer
        GROUP BY map_version ORDER BY map_version DESC LIMIT ${limit + 1}`,
    );
    return {
      operator_id: actor,
      items: rows.slice(0, limit),
      next_cursor: rows.length > limit ? rows[limit - 1].map_version : null,
      pagination: 'LIVE_KEYSET',
    };
  }

  async choices(actor: string, query: OperationMapChoiceQueryDto) {
    await this.authority.assertMayDraft(actor);
    const limit = Math.min(query.limit ?? 25, 100);
    const after = query.cursor ?? '';
    const rows =
      query.kind === 'operation'
        ? MAPPABLE_OPERATIONS.filter((o) => o.value > after).slice(0, limit + 1)
        : await this.prisma.$queryRaw<{ value: string; name: string }[]>(
            Prisma.sql`SELECT key AS value, name FROM public.plan_feature_catalog
              WHERE is_active AND key ~ '^[a-z0-9][a-z0-9._-]{0,99}$'
                AND key > ${after}
              ORDER BY key LIMIT ${limit + 1}`,
          );
    return {
      items: rows.slice(0, limit),
      next_cursor: rows.length > limit ? rows[limit - 1].value : null,
      pagination: 'LIVE_KEYSET' as const,
    };
  }

  async read(actor: string, version: number) {
    await this.authority.assert(actor, 'saas.catalog.manage');
    return this.load(this.prisma, version);
  }

  async draft(
    actor: string,
    input: OperationMapDraftDto,
    sessionId?: string | null,
  ) {
    await beforeWrite(async () => {
      await this.authority.assert(actor, 'saas.catalog.manage', true);
      const pairs = new Set(
        input.entries.map((e) => `${e.entitlement_key} ${e.operation_id}`),
      );
      if (
        pairs.size !== input.entries.length ||
        !input.entries.every((e) => isMappableOperation(e.operation_id))
      ) {
        throw conflict();
      }
    });
    const keys = input.entries.map((e) => e.entitlement_key);
    const operations = input.entries.map((e) => e.operation_id);
    return this.write(
      actor,
      'saas.catalog.manage',
      sessionId,
      Prisma.sql`SELECT public.entitlement_operation_map_draft(
        ${actor}::uuid, ${input.intent_id}, ${input.reason},
        ${keys}::text[], ${operations}::text[]) AS version`,
    );
  }

  async publish(
    actor: string,
    version: number,
    intent: string,
    sessionId?: string | null,
  ) {
    await beforeWrite(async () => {
      await this.authority.assert(actor, 'saas.catalog.approve', true);
      const map = await this.load(this.prisma, version);
      if (map.drafted_by === actor.toLowerCase()) {
        throw new ForbiddenException(
          'SAAS.OPERATION_MAP.SECOND_OPERATOR_REQUIRED',
        );
      }
    });
    return this.write(
      actor,
      'saas.catalog.approve',
      sessionId,
      Prisma.sql`SELECT public.entitlement_operation_map_publish(
        ${actor}::uuid, ${intent}, ${version}::integer) AS version`,
    );
  }

  private write(
    actor: string,
    capability: PlanDutyCapability,
    sessionId: string | null | undefined,
    statement: Prisma.Sql,
  ) {
    // Anything thrown in here rolls the transaction back: the key is released.
    return this.prisma.$transaction((tx) =>
      beforeWrite(async () => {
        // The lock the two database writers take, so the reads below follow it.
        await tx.$executeRaw(Prisma.sql`SELECT pg_advisory_xact_lock(
          hashtextextended('entitlement-operation-map', 0))`);
        await this.authority.assertStill(tx, actor, capability, sessionId);
        const [result] =
          await tx.$queryRaw<{ version: number | null }[]>(statement);
        if (!result?.version) throw conflict();
        return this.load(tx, result.version);
      }),
    );
  }

  private async load(
    db: Pick<
      Prisma.TransactionClient,
      '$queryRaw' | 'entitlement_operation_maps'
    >,
    version: number,
  ): Promise<OperationMapDetailDto> {
    const [row] = await db.$queryRaw<OperationMapSummaryDto[]>(Prisma.sql`
      ${summary} WHERE map_version = ${version}::integer GROUP BY map_version`);
    if (!row) throw new NotFoundException('SAAS.OPERATION_MAP.NOT_FOUND');
    const entries = await db.entitlement_operation_maps.findMany({
      where: { map_version: version },
      select: { entitlement_key: true, operation_id: true },
      orderBy: [{ entitlement_key: 'asc' }, { operation_id: 'asc' }],
      take: 1000,
    });
    return { ...row, entries };
  }
}
