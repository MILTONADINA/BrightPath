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
  PlanEntitlementDraftDto,
  PlanEntitlementPageDto,
  PlanEntitlementQueryDto,
  PlanEntitlementVersionDto,
  PlanChoiceDto,
  PlanChoiceQueryDto,
} from './dto/plan-entitlement.dto';

// Global control plane. No tenant data or operation grants in this projection.
const projection = Prisma.sql`
  SELECT d.id, d.plan_tier, d.feature_key, d.is_enabled, d.limit_value, d.reason,
    d.price_list_version_id, to_jsonb(d.effective_at) AS effective_at, d.drafted_by,
    to_jsonb(d.drafted_at) AS drafted_at, e.version, e.published_by,
    to_jsonb(e.created_at) AS published_at
  FROM public.plan_entitlement_drafts d
  LEFT JOIN public.plan_entitlements e ON e.draft_id = d.id`;

@Injectable()
export class PlanEntitlementService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly authority: PlanCatalogueAuthority,
  ) {}

  async list(
    actor: string,
    query: PlanEntitlementQueryDto,
  ): Promise<PlanEntitlementPageDto> {
    await this.authority.assert(actor, 'saas.catalog.manage');
    const limit = Math.min(query.limit ?? 25, 100);
    const cursor = query.cursor ?? null;
    const items = await this.prisma.$queryRaw<
      PlanEntitlementVersionDto[]
    >(Prisma.sql`
      ${projection} WHERE ${cursor}::uuid IS NULL OR d.id > ${cursor}::uuid
      ORDER BY d.id LIMIT ${limit + 1}`);
    const more = items.length > limit;
    if (more) items.pop();
    return {
      operator_id: actor,
      items,
      next_cursor: more ? items[limit - 1].id : null,
      pagination: 'LIVE_KEYSET',
    };
  }

  async choices(actor: string, query: PlanChoiceQueryDto) {
    await this.authority.assertMayDraft(actor);
    const limit = Math.min(query.limit ?? 25, 100);
    const cursor = query.cursor ?? null;
    const source =
      query.kind === 'plan'
        ? Prisma.sql`SELECT id, name, tier AS value FROM public.plan_definitions
          WHERE status = 'active' AND length(tier) <= 100 AND btrim(tier) <> ''
            AND EXISTS (SELECT FROM public.plan_catalog c
              WHERE c.name = tier AND c.is_active IS DISTINCT FROM false)`
        : Prisma.sql`SELECT id, name, key AS value FROM public.plan_feature_catalog
          WHERE is_active AND key ~ '^[A-Za-z0-9][A-Za-z0-9_.:-]{0,99}$'`;
    const rows = await this.prisma.$queryRaw<
      (PlanChoiceDto & { id: string })[]
    >(Prisma.sql`
      ${source} AND (${cursor}::uuid IS NULL OR id > ${cursor}::uuid)
      ORDER BY id LIMIT ${limit + 1}`);
    return {
      items: rows.slice(0, limit).map(({ name, value }) => ({ name, value })),
      next_cursor: rows.length > limit ? rows[limit - 1].id : null,
      pagination: 'LIVE_KEYSET' as const,
    };
  }

  async read(actor: string, id: string) {
    await this.authority.assert(actor, 'saas.catalog.manage');
    return this.load(this.prisma, id);
  }

  async draft(
    actor: string,
    input: PlanEntitlementDraftDto,
    sessionId?: string | null,
  ) {
    await beforeWrite(() =>
      this.authority.assert(actor, 'saas.catalog.manage', true),
    );
    return this.write(
      actor,
      'saas.catalog.manage',
      input.intent_id,
      sessionId,
      () =>
        Promise.resolve(Prisma.sql`SELECT public.plan_entitlement_draft(
          ${actor}::uuid, ${input.intent_id}, ${input.plan_tier},
          ${input.feature_key}, ${input.is_enabled},
          ${input.limit_value ?? null}::integer,
          ${input.effective_at}::timestamptz, ${input.reason}) AS id`),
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
          'SAAS.ENTITLEMENT.SECOND_OPERATOR_REQUIRED',
        );
      }
    });
    return this.write(
      actor,
      'saas.catalog.approve',
      intent,
      sessionId,
      async (tx) => {
        // Only the newest draft of this tier and feature is published.
        const newer = await tx.$queryRaw<{ id: string }[]>(Prisma.sql`
          SELECT n.id FROM public.plan_entitlement_drafts d
          JOIN public.plan_entitlement_drafts n ON n.plan_tier = d.plan_tier
            AND n.feature_key = d.feature_key AND n.drafted_at > d.drafted_at
          WHERE d.id = ${id}::uuid LIMIT 1`);
        if (newer.length) {
          throw new ConflictException('SAAS.ENTITLEMENT.CONFLICT');
        }
        return Prisma.sql`SELECT public.plan_entitlement_publish(
          ${actor}::uuid, ${intent}, ${id}::uuid) AS id`;
      },
    );
  }

  private write(
    actor: string,
    capability: PlanDutyCapability,
    intent: string,
    sessionId: string | null | undefined,
    statement: (tx: Prisma.TransactionClient) => Promise<Prisma.Sql>,
  ) {
    // Anything thrown in here rolls the transaction back: the key is released.
    return this.prisma.$transaction((tx) =>
      beforeWrite(async () => {
        await tx.$executeRaw(Prisma.sql`SELECT pg_advisory_xact_lock(
          hashtextextended(${`entitlement:${intent}`}, 0))`);
        await this.authority.assertStill(tx, actor, capability, sessionId);
        const [result] = await tx.$queryRaw<{ id: string | null }[]>(
          await statement(tx),
        );
        if (!result?.id) {
          throw new ConflictException('SAAS.ENTITLEMENT.CONFLICT');
        }
        return this.load(tx, result.id);
      }),
    );
  }

  private async load(
    db: Pick<Prisma.TransactionClient, '$queryRaw'>,
    id: string,
  ) {
    const [row] = await db.$queryRaw<PlanEntitlementVersionDto[]>(Prisma.sql`
      ${projection} WHERE d.id = ${id}::uuid`);
    if (!row) throw new NotFoundException('SAAS.ENTITLEMENT.NOT_FOUND');
    return row;
  }
}
