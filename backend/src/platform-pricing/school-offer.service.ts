import { Inject, Injectable, Optional } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import type { Request } from 'express';
import { PrismaService } from '../prisma/prisma.service';
import {
  DenyAllPriceListAuthority,
  PRICE_LIST_AUTHORITY,
  type PriceListAuthorityPort,
} from './price-list-authority';
import { pricingWriteUnderLock } from './price-list-outcome.helper';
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
    request?: Request,
  ): Promise<SchoolOfferView> {
    await this.authority.assert(actorId, 'saas.catalog.manage', request);
    // Copied field by field: nothing else a caller sends reaches the database.
    const stated = JSON.stringify({
      valid_from: input.valid_from,
      valid_to: input.valid_to,
      entitlement_ends_at: input.entitlement_ends_at,
      tax_code: input.tax_code,
      tax_rate: input.tax_rate,
      entitlements: input.entitlements,
      terms_ref: input.terms_ref,
    });
    return pricingWriteUnderLock(
      this.prisma,
      'offers',
      (tx) =>
        this.authority.assert(
          actorId,
          'saas.catalog.manage',
          request,
          undefined,
          tx,
        ),
      Prisma.sql`SELECT public.platform_school_offer_draft(${schoolId}::uuid, ${actorId}::uuid, ${input.intent_id}, ${stated}::jsonb) AS document`,
    );
  }

  async approve(
    actorId: string,
    offerId: string,
    intentId: string,
    request?: Request,
  ): Promise<SchoolOfferView> {
    await this.authority.assert(actorId, 'saas.catalog.approve', request);
    return pricingWriteUnderLock(
      this.prisma,
      'offers',
      (tx) =>
        this.authority.assert(
          actorId,
          'saas.catalog.approve',
          request,
          undefined,
          tx,
        ),
      Prisma.sql`SELECT public.platform_school_offer_approve(${offerId}::uuid, ${actorId}::uuid, ${intentId}) AS document`,
    );
  }
}
