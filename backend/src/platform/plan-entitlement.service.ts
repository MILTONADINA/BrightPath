import {
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { beforeAnyWrite } from '../common/errors/no-effect.helper';
import {
  releaseOnRefusal,
  RuleRefusal,
} from '../common/errors/rolled-back-refusal.helper';
import {
  requireStillAdmitted,
  type PlanWriter,
} from './plan-entitlement-admission.helper';
import { OperatorGrantPriceListAuthority } from '../platform-pricing/price-list-authority';
import { PrismaService } from '../prisma/prisma.service';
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
    to_jsonb(e.created_at) AS published_at,
    EXISTS (SELECT FROM public.plan_entitlement_drafts n WHERE n.plan_tier = d.plan_tier
      AND n.feature_key = d.feature_key AND n.drafted_at > d.drafted_at) AS superseded
  FROM public.plan_entitlement_drafts d
  LEFT JOIN public.plan_entitlements e ON e.draft_id = d.id`;

@Injectable()
export class PlanEntitlementService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly authority: OperatorGrantPriceListAuthority,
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
    await this.authority.assert(actor, 'saas.catalog.manage');
    const limit = Math.min(query.limit ?? 25, 100);
    const cursor = query.cursor ?? null;
    const source =
      query.kind === 'plan'
        ? Prisma.sql`SELECT id, name, tier AS value FROM public.plan_definitions
          WHERE status = 'active' AND length(tier) <= 100 AND btrim(tier) <> ''`
        : Prisma.sql`SELECT id, name, key AS value FROM public.plan_feature_catalog
          WHERE is_active AND price_minor IS NOT NULL AND currency IS NOT NULL AND key ~ '^[A-Za-z0-9][A-Za-z0-9_.:-]{0,99}$'`;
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
    await this.authority.assert(actor, 'saas.catalog.manage');
    return this.write(
      { actor, sessionId, capability: 'saas.catalog.manage' },
      input.feature_key,
      Prisma.sql`SELECT public.plan_entitlement_draft(
      ${actor}::uuid, ${input.intent_id}, ${input.plan_tier}, ${input.feature_key},
      ${input.is_enabled}, ${input.limit_value ?? null}::integer,
      ${input.effective_at}::timestamptz, ${input.reason}) AS id`,
    );
  }

  async publish(
    actor: string,
    id: string,
    intent: string,
    sessionId?: string | null,
  ) {
    await this.authority.assert(actor, 'saas.catalog.approve');
    const draft = await this.load(this.prisma, id);
    if (draft.drafted_by === actor.toLowerCase()) {
      throw beforeAnyWrite(
        new ForbiddenException('SAAS.ENTITLEMENT.SECOND_OPERATOR_REQUIRED'),
      );
    }
    return this.write(
      { actor, sessionId, capability: 'saas.catalog.approve' },
      draft.feature_key,
      Prisma.sql`SELECT public.plan_entitlement_publish(
      ${actor}::uuid, ${intent}, ${id}::uuid) AS id`,
    );
  }

  /**
   * Asked before a stored answer too: a replay after the price was withdrawn is
   * refused like a fresh request (J111).
   */
  async requireWritable(
    actor: string,
    target: { featureKey?: string; draftId?: string },
  ) {
    await this.authority.assert(
      actor,
      target.draftId ? 'saas.catalog.approve' : 'saas.catalog.manage',
    );
    const key = target.draftId
      ? (await this.load(this.prisma, target.draftId)).feature_key
      : target.featureKey;
    if (key) await this.requirePriced(this.prisma, key);
  }

  private async requirePriced(
    db: Pick<Prisma.TransactionClient, '$queryRaw'>,
    key: string,
  ) {
    const [feature] = await db.$queryRaw<
      { name: string; available: boolean }[]
    >(Prisma.sql`
      SELECT name, is_active AND price_minor IS NOT NULL AND currency IS NOT NULL AS available
      FROM public.plan_feature_catalog WHERE key = ${key}`);
    if (feature?.available) return;
    throw beforeAnyWrite(
      new ConflictException(
        `SAAS.FEATURE.PRICE_REQUIRED: ${feature?.name ?? key}`,
      ),
    );
  }

  private write(by: PlanWriter, key: string, statement: Prisma.Sql) {
    const work = this.prisma.$transaction(async (tx) => {
      await this.requirePriced(tx, key);
      const [result] = await tx.$queryRaw<{ id: string | null }[]>(statement);
      if (!result?.id) throw new RuleRefusal('SAAS.ENTITLEMENT.CONFLICT');
      // The function waits on its locks: the grant and this session's second
      // factor are read again after them, and a refusal rolls the row back.
      await requireStillAdmitted(tx, this.authority, by);
      return this.load(tx, result.id);
    });
    return releaseOnRefusal(work, 'SAAS.ENTITLEMENT.CONFLICT');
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
