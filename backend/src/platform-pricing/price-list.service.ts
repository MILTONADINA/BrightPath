import { Inject, Injectable, Optional } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import type { Request } from 'express';
import { PrismaService } from '../prisma/prisma.service';
import { ApprovedPriceReader } from './approved-price.reader';
import type { PricingKind } from './platform-pricing.types';
import {
  DenyAllPriceListAuthority,
  PRICE_LIST_AUTHORITY,
  type PriceListAuthorityPort,
} from './price-list-authority';
import {
  pricingDocument,
  pricingWriteUnderLock,
} from './price-list-outcome.helper';
import type {
  PriceListInForce,
  PriceListPage,
  PriceListVersionView,
} from './price-list.types';

export interface PriceListDraftInput {
  kind: PricingKind;
  effective_at: string;
  intent_id: string;
  prices?: object;
  countries?: object;
  terms?: object;
}

const PAYLOAD_FIELD = {
  price_list: 'prices',
  region_map: 'countries',
  trial_terms: 'terms',
} as const;

/** FR-031/FR-032: draft, second-operator approval, list and read in force. */
@Injectable()
export class PriceListService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly reader: ApprovedPriceReader,
    @Optional()
    @Inject(PRICE_LIST_AUTHORITY)
    private readonly authority: PriceListAuthorityPort = new DenyAllPriceListAuthority(),
  ) {}

  async draft(
    actorId: string,
    input: PriceListDraftInput,
    request?: Request,
  ): Promise<PriceListVersionView> {
    await this.authority.assert(actorId, 'saas.catalog.manage', request);
    const payload = JSON.stringify(input[PAYLOAD_FIELD[input.kind]] ?? null);
    return pricingWriteUnderLock(
      this.prisma,
      'versions',
      (tx) =>
        this.authority.assert(
          actorId,
          'saas.catalog.manage',
          request,
          undefined,
          tx,
        ),
      Prisma.sql`SELECT public.platform_price_draft(${input.kind}, ${input.effective_at}::timestamptz, ${payload}::jsonb, ${actorId}::uuid, ${input.intent_id}) AS document`,
    );
  }

  async approve(
    actorId: string,
    draftId: string,
    intentId: string,
    supersedes: string[] = [],
    request?: Request,
  ): Promise<PriceListVersionView> {
    await this.authority.assert(actorId, 'saas.catalog.approve', request);
    const named = JSON.stringify(supersedes);
    return pricingWriteUnderLock(
      this.prisma,
      'versions',
      (tx) =>
        this.authority.assert(
          actorId,
          'saas.catalog.approve',
          request,
          undefined,
          tx,
        ),
      Prisma.sql`SELECT public.platform_price_approve(${draftId}::uuid, ${actorId}::uuid, ${intentId}, ARRAY(SELECT jsonb_array_elements_text(${named}::jsonb))::uuid[]) AS document`,
    );
  }

  async list(
    actorId: string,
    query: { kind: PricingKind; cursor?: string; limit?: number },
  ): Promise<PriceListPage> {
    await this.authority.assertGranted(actorId, 'saas.catalog.manage');
    const limit = Math.min(query.limit ?? 25, 100);
    const page = await pricingDocument<Omit<PriceListPage, 'pagination'>>(
      this.prisma,
      Prisma.sql`SELECT public.platform_price_versions(${query.kind}, ${query.cursor ?? null}::uuid, ${limit}::integer) AS document`,
    );
    return { pagination: 'LIVE_KEYSET', ...page };
  }

  async inForce(actorId: string): Promise<PriceListInForce> {
    await this.authority.assertGranted(actorId, 'saas.catalog.manage');
    return this.reader.find();
  }
}
