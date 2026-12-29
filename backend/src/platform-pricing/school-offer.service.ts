import { Inject, Injectable, Optional } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import {
  DenyAllPriceListAuthority,
  PRICE_LIST_AUTHORITY,
  type PriceListAuthorityPort,
} from './price-list-authority';
import { pricingWrite } from './price-list-outcome.helper';
import type { SchoolOfferView } from './price-list.types';

/** Terms the drafter states; price, currency and count are never accepted. */
export interface SchoolOfferInput {
  valid_from: string;
  valid_to: string;
  entitlement_ends_at: string;
  tax_code: string;
  tax_rate: string;
  entitlements: Record<string, unknown>;
  terms_ref: string;
  intent_id: string;
}

/** FR-034: the authorised path by which an approved offer can exist. */
@Injectable()
export class SchoolOfferService {
  constructor(
    private readonly prisma: PrismaService,
    @Optional()
    @Inject(PRICE_LIST_AUTHORITY)
    private readonly authority: PriceListAuthorityPort = new DenyAllPriceListAuthority(),
  ) {}

  async draft(
    actorId: string,
    schoolId: string,
    input: SchoolOfferInput,
  ): Promise<SchoolOfferView> {
    await this.authority.assert(actorId, 'saas.catalog.manage');
    // Copied field by field: nothing else a caller sends reaches the database.
    const request = JSON.stringify({
      valid_from: input.valid_from,
      valid_to: input.valid_to,
      entitlement_ends_at: input.entitlement_ends_at,
      tax_code: input.tax_code,
      tax_rate: input.tax_rate,
      entitlements: input.entitlements,
      terms_ref: input.terms_ref,
    });
    return this.published(
      Prisma.sql`SELECT public.platform_school_offer_draft(${schoolId}::uuid, ${actorId}::uuid, ${input.intent_id}, ${request}::jsonb) AS document`,
    );
  }

  async approve(
    actorId: string,
    offerId: string,
    intentId: string,
  ): Promise<SchoolOfferView> {
    await this.authority.assert(actorId, 'saas.catalog.approve');
    return this.published(
      Prisma.sql`SELECT public.platform_school_offer_approve(${offerId}::uuid, ${actorId}::uuid, ${intentId}) AS document`,
    );
  }

  /** The offer's money is published from its stored column, in its own scope. */
  private async published(statement: Prisma.Sql): Promise<SchoolOfferView> {
    const view = await pricingWrite<SchoolOfferView>(this.prisma, statement);
    const stored = await this.prisma.platform_school_offers.findFirstOrThrow({
      where: {
        offer_id: view.offer_id,
        tenant_id: view.tenant_id,
        school_id: view.school_id,
      },
      select: { amount_minor: true },
    });
    return { ...view, amount_minor: stored.amount_minor.toFixed(0) };
  }
}
