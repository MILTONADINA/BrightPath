import {
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { beforeWrite } from '../common/errors/before-write.helper';
import { PrismaService } from '../prisma/prisma.service';
import {
  PlanCatalogueAuthority,
  type PlanDutyCapability,
} from './plan-catalogue-authority';
import type {
  PlanFeatureCatalogDraftDto,
  PlanFeatureCatalogPageDto,
  PlanFeatureCatalogQueryDto,
  PlanFeatureCatalogVersionDto,
} from './dto/plan-feature-catalog.dto';

// Global control plane: no tenant or school rows to predicate.
const projection = Prisma.sql`
  SELECT d.id, d.feature_key, d.name, d.description, d.is_active, d.reason,
    d.drafted_by, to_jsonb(d.drafted_at) AS drafted_at, d.published_by,
    to_jsonb(d.published_at) AS published_at,
    NOT EXISTS (SELECT FROM public.plan_feature_drafts n
      WHERE n.feature_key = d.feature_key AND n.drafted_at > d.drafted_at) AS newest
  FROM public.plan_feature_drafts d`;

const conflict = () => new ConflictException('SAAS.FEATURE_CATALOG.CONFLICT');

@Injectable()
export class PlanFeatureCatalogService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly authority: PlanCatalogueAuthority,
  ) {}

  async list(
    actor: string,
    query: PlanFeatureCatalogQueryDto,
  ): Promise<PlanFeatureCatalogPageDto> {
    await this.authority.assert(actor, 'saas.catalog.manage');
    const limit = Math.min(query.limit ?? 25, 100);
    const cursor = query.cursor ?? null;
    const rows = await this.prisma.$queryRaw<
      PlanFeatureCatalogVersionDto[]
    >(Prisma.sql`
      ${projection} WHERE ${cursor}::uuid IS NULL OR d.id > ${cursor}::uuid
      ORDER BY d.id LIMIT ${limit + 1}`);
    return {
      operator_id: actor,
      items: rows.slice(0, limit),
      next_cursor: rows.length > limit ? rows[limit - 1].id : null,
      pagination: 'LIVE_KEYSET',
    };
  }

  async draft(
    actor: string,
    input: PlanFeatureCatalogDraftDto,
    sessionId?: string | null,
  ) {
    await beforeWrite(() =>
      this.authority.assert(actor, 'saas.catalog.manage', true),
    );
    return this.write(
      actor,
      'saas.catalog.manage',
      sessionId,
      Prisma.sql`SELECT public.plan_feature_draft(
        ${actor}::uuid, ${input.intent_id}, ${input.feature_key}, ${input.name},
        ${input.description ?? null}, ${input.is_active}, ${input.reason}) AS id`,
    );
  }

  async publish(
    actor: string,
    id: string,
    intent: string,
    sessionId?: string | null,
  ) {
    await beforeWrite(async () => {
      await this.authority.assert(actor, 'saas.catalog.approve', true);
      const draft = await this.load(this.prisma, id);
      if (draft.drafted_by === actor.toLowerCase()) {
        throw new ForbiddenException(
          'SAAS.FEATURE_CATALOG.SECOND_OPERATOR_REQUIRED',
        );
      }
    });
    return this.write(
      actor,
      'saas.catalog.approve',
      sessionId,
      Prisma.sql`SELECT public.plan_feature_publish(
        ${actor}::uuid, ${intent}, ${id}::uuid) AS id`,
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
          hashtextextended('plan-feature-catalog', 0))`);
        await this.authority.assertStill(tx, actor, capability, sessionId);
        const [result] = await tx.$queryRaw<{ id: string | null }[]>(statement);
        if (!result?.id) throw conflict();
        return this.load(tx, result.id);
      }),
    );
  }

  private async load(
    db: Pick<Prisma.TransactionClient, '$queryRaw'>,
    id: string,
  ) {
    const [row] = await db.$queryRaw<PlanFeatureCatalogVersionDto[]>(Prisma.sql`
      ${projection} WHERE d.id = ${id}::uuid`);
    if (!row) throw new NotFoundException('SAAS.FEATURE_CATALOG.NOT_FOUND');
    return row;
  }
}
