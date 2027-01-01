import {
  ConflictException,
  ForbiddenException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { AuthoritySourceResolver } from '../auth/role-grants/authority-source.resolver';
import { Prisma } from '@prisma/client';
import { beforeAnyWrite } from '../common/errors/no-effect.helper';
import {
  releaseOnRefusal,
  RuleRefusal,
} from '../common/errors/rolled-back-refusal.helper';
import { elevationRequired } from '../auth/web-ceremonies/ceremony-errors.helper';
import type { Request } from 'express';
import {
  TENANCY_LIFECYCLE_STEP_UP,
  type TenancyLifecycleStepUpPort,
} from './tenancy-lifecycle-authority.port';
import { toMinorUnits } from '../finance-adjustments/finance-adjustments-money.helper';
import { PrismaService } from '../prisma/prisma.service';
import type {
  FeatureDraftDto,
  FeatureQueryDto,
  FeatureVersionDto,
  FeatureVersionPageDto,
} from './dto/feature-catalogue.dto';

export const FEATURE_CATALOGUE_DUTIES = [
  'saas.feature_catalog.draft',
  'saas.feature_catalog.publish',
] as const;

/** One row per draft, with its publication when a second operator made one. */
const versions = Prisma.sql`
  SELECT d.id, d.feature_key AS key, d.version, d.action, d.name, d.description,
    d.base_price::text AS base_price, d.currency,
    NOT EXISTS (SELECT FROM public.plan_feature_versions newer WHERE newer.feature_key = d.feature_key
      AND newer.version > d.version) AS latest,
    d.kind, d.reason, d.drafted_by, d.drafted_at, p.published_by, p.published_at
  FROM public.plan_feature_versions d
  LEFT JOIN public.plan_feature_versions p ON p.state = 'PUBLISHED'
    AND p.feature_key = d.feature_key AND p.version = d.version
  WHERE d.state = 'DRAFT'`;

/** Feature 36 J111: writes go through the two database functions only. */
@Injectable()
export class FeatureCatalogueService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly sources: AuthoritySourceResolver,
    @Inject(TENANCY_LIFECYCLE_STEP_UP)
    private readonly elevation: TenancyLifecycleStepUpPort,
  ) {}

  async list(
    actor: string,
    query: FeatureQueryDto,
  ): Promise<FeatureVersionPageDto> {
    await this.requireReader(actor);
    const limit = Math.min(query.limit ?? 25, 100);
    const cursor = query.cursor ?? null;
    const items = await this.prisma.$queryRaw<FeatureVersionDto[]>(Prisma.sql`
      ${versions} AND (${cursor}::uuid IS NULL OR d.id > ${cursor}::uuid)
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

  /**
   * Either signed duty reads: the publisher must see the draft. A publisher's
   * first act is this read, so it is judged as their write would be; an older
   * or altered roster is still refused.
   */
  private async requireReader(actor: string) {
    for (const duty of FEATURE_CATALOGUE_DUTIES)
      if (await this.sources.holdsAsOperator(actor, duty, this.prisma, true))
        return;
    throw new ForbiddenException('LIFECYCLE.OPERATION.NOT_GRANTED');
  }

  async draft(actor: string, input: FeatureDraftDto, request?: Request) {
    // A price its currency cannot carry would break every later sum.
    if (input.base_price != null && input.currency)
      toMinorUnits(input.base_price, input.currency);
    return this.write(
      { actor, request },
      Prisma.sql`SELECT public.plan_feature_draft(
      ${actor}::uuid, ${input.intent_id}, ${input.action}, ${input.key},
      ${input.name ?? null}, ${input.description ?? null},
      ${input.kind ?? null}, ${input.reason}, ${input.base_price ?? null}::numeric, ${input.currency ?? null}) AS id`,
    );
  }

  async publish(
    actor: string,
    draftId: string,
    intent: string,
    request?: Request,
  ) {
    const draft = await this.load(this.prisma, draftId);
    if (draft.drafted_by === actor.toLowerCase()) {
      throw beforeAnyWrite(
        new ForbiddenException('SAAS.FEATURE.SECOND_OPERATOR_REQUIRED'),
      );
    }
    if (
      draft.action === 'OFFER' &&
      (draft.base_price == null || !draft.currency)
    ) {
      throw beforeAnyWrite(
        new ConflictException(`SAAS.FEATURE.PRICE_REQUIRED: ${draft.name}`),
      );
    }
    return this.write(
      { actor, request },
      Prisma.sql`SELECT public.plan_feature_publish(
        ${actor}::uuid, ${intent}, ${draftId}::uuid) AS id`,
      draftId,
    );
  }

  /** A draft answers with its own row; a publication with the draft it names. */
  private write(
    by: { actor: string; request?: Request },
    statement: Prisma.Sql,
    draftId?: string,
  ) {
    const duty = draftId
      ? 'saas.feature_catalog.publish'
      : 'saas.feature_catalog.draft';
    const work = this.prisma.$transaction(async (tx) => {
      await this.requireStillAdmitted(tx, by.actor, duty);
      const [result] = await tx.$queryRaw<{ id: string | null }[]>(statement);
      if (!result?.id) throw new RuleRefusal('SAAS.FEATURE.CONFLICT');
      // The function waits on the feature's lock: what was proven before the
      // wait does not count, so both are read again before the commit.
      await this.requireStillAdmitted(tx, by.actor, duty);
      if (
        !(await this.elevation.hasFreshElevation(
          by.actor,
          duty,
          by.request,
          tx,
        ))
      )
        throw beforeAnyWrite(elevationRequired());
      return this.load(tx, draftId ?? result.id);
    });
    return releaseOnRefusal(work, 'SAAS.FEATURE.CONFLICT');
  }

  private async requireStillAdmitted(
    tx: Prisma.TransactionClient,
    actor: string,
    capability: (typeof FEATURE_CATALOGUE_DUTIES)[number],
  ) {
    const decision = await this.sources.decide({
      capability,
      personId: actor,
      tx,
      // The guard already raised the mark. Require that exact roster in
      // the writing transaction; never start a nested mark transaction.
      records: false,
    });
    if (!decision.granted)
      throw beforeAnyWrite(
        new ForbiddenException('LIFECYCLE.OPERATION.NOT_GRANTED'),
      );
  }

  private async load(
    db: Pick<Prisma.TransactionClient, '$queryRaw'>,
    id: string,
  ) {
    const [row] = await db.$queryRaw<FeatureVersionDto[]>(
      Prisma.sql`${versions} AND d.id = ${id}::uuid`,
    );
    if (!row) throw new NotFoundException('SAAS.FEATURE.NOT_FOUND');
    return row;
  }
}
