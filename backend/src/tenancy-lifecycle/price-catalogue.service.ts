import {
  ConflictException,
  ForbiddenException,
  Injectable,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { createHash } from 'node:crypto';
import type { Request } from 'express';
import { AuthoritySourceResolver } from '../auth/role-grants/authority-source.resolver';
import { beforeAnyWrite } from '../common/errors/no-effect.helper';
import { requestGrantPrincipalId } from '../common/request-identity';
import { toMinorUnits } from '../finance-adjustments/finance-adjustments-money.helper';
import { PrismaService } from '../prisma/prisma.service';
import type {
  PriceCatalogueDraftDto,
  PriceCataloguePageDto,
  PriceCatalogueQueryDto,
  PriceCatalogueVersionDto,
} from './dto/price-catalogue.dto';
import {
  PRICE_CATALOGUE_DUTIES,
  requireLivePriceCatalogueWriter,
  type PriceCatalogueDuty,
} from './price-catalogue-authority.helper';
import {
  loadPriceCatalogueVersion,
  priceCatalogueVersions,
} from './price-catalogue-read.helper';
import { SessionElevationTenancyLifecycleStepUp } from './session-elevation-step-up.adapter';

/** What the draft says, in one fixed order: one intent keeps one content. */
function digestOf(d: PriceCatalogueDraftDto): string {
  const lines = (d.lines ?? []).map((l) => [
    l.label,
    l.min_units,
    l.max_units,
    l.amount,
    l.rate,
  ]);
  return createHash('sha256')
    .update(
      JSON.stringify([
        d.kind,
        d.action,
        d.key,
        d.name,
        d.description,
        d.unit,
        d.price,
        d.currency,
        d.reason,
        lines,
      ]),
    )
    .digest('hex');
}

/** J112 J113 J114: writes go through the two database functions only. */
@Injectable()
export class PriceCatalogueService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly sources: AuthoritySourceResolver,
    private readonly elevation: SessionElevationTenancyLifecycleStepUp,
  ) {}

  /** Either signed duty reads: the publisher must see the draft. */
  async requireReader(actor: string, db: Prisma.TransactionClient) {
    for (const duty of PRICE_CATALOGUE_DUTIES)
      if (await this.sources.holdsAsOperator(actor, duty, db, true)) return;
    throw new ForbiddenException('LIFECYCLE.OPERATION.NOT_GRANTED');
  }

  async list(
    actor: string,
    query: PriceCatalogueQueryDto,
  ): Promise<PriceCataloguePageDto> {
    await this.requireReader(actor, this.prisma);
    const limit = Math.min(query.limit ?? 25, 100);
    const cursor = query.cursor ?? null;
    const items = await this.prisma.$queryRaw<
      PriceCatalogueVersionDto[]
    >(Prisma.sql`
      ${priceCatalogueVersions} AND d.kind = ${query.kind}
        AND (${cursor}::uuid IS NULL OR d.id > ${cursor}::uuid)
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

  draft(input: PriceCatalogueDraftDto, request: Request) {
    const actor = requestGrantPrincipalId(request);
    // A price its currency cannot carry would break every later sum.
    if (input.currency)
      for (const amount of [
        input.price,
        ...(input.lines ?? []).map((l) => l.amount),
      ])
        if (amount != null)
          try {
            toMinorUnits(amount, input.currency);
          } catch (error) {
            throw beforeAnyWrite(error as Error);
          }
    const statement = Prisma.sql`SELECT public.plan_catalogue_draft(
      ${actor}::uuid, ${input.intent_id}, ${digestOf(input)}, ${input.action},
      ${input.kind}, ${input.key}, ${input.name ?? null}, ${input.description ?? null},
      ${input.unit ?? null}, ${input.price ?? null}::numeric, ${input.currency ?? null},
      ${input.reason}, ${JSON.stringify(input.lines ?? [])}::jsonb) AS id`;
    return this.write(
      'saas.price_catalog.draft',
      request,
      `${input.kind}:${input.key}`,
      statement,
    );
  }

  async publish(draftId: string, intent: string, request: Request) {
    const actor = requestGrantPrincipalId(request);
    const draft = await loadPriceCatalogueVersion(this.prisma, draftId).catch(
      (error: Error) => {
        throw beforeAnyWrite(error);
      },
    );
    if (draft.drafted_by === actor.toLowerCase())
      throw beforeAnyWrite(
        new ForbiddenException('SAAS.CATALOGUE.SECOND_OPERATOR_REQUIRED'),
      );
    return this.write(
      'saas.price_catalog.publish',
      request,
      `${draft.kind}:${draft.key}`,
      Prisma.sql`SELECT public.plan_catalogue_publish(
        ${actor}::uuid, ${intent}, ${draftId}::uuid) AS id`,
      draftId,
    );
  }

  /** A draft answers with its own row; a publication with the draft it names. */
  private write(
    duty: PriceCatalogueDuty,
    request: Request,
    record: string,
    statement: Prisma.Sql,
    draftId?: string,
  ) {
    return this.prisma.$transaction(async (tx) => {
      // The function's own lock, taken first so the proof is read after it.
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(
        hashtextextended(${`plan-catalogue:${record}`}, 0))`;
      await requireLivePriceCatalogueWriter(
        { sources: this.sources, elevation: this.elevation },
        duty,
        request,
        tx,
      );
      let rows: { id: string | null }[];
      try {
        rows = await tx.$queryRaw<{ id: string | null }[]>(statement);
      } catch (error) {
        if (!String((error as Error).message).includes('SAAS.CATALOGUE.SHAPE'))
          throw error;
        throw beforeAnyWrite(new ConflictException('SAAS.CATALOGUE.SHAPE'));
      }
      const id = rows[0]?.id;
      // NULL is the function's refusal before it wrote anything.
      if (!id)
        throw beforeAnyWrite(new ConflictException('SAAS.CATALOGUE.CONFLICT'));
      return loadPriceCatalogueVersion(tx, draftId ?? id);
    });
  }
}
