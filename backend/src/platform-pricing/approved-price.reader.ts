import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { PrismaService } from '../prisma/prisma.service';
import type { PublicPrices } from './platform-pricing.types';
import {
  pricingDocument,
  type PricingConnection,
} from './price-list-outcome.helper';
import type { ApprovedPrices, PriceListInForce } from './price-list.types';

/**
 * FR-033 billing reader: only approved versions in force at the database's
 * transaction time. The clock is never a caller's argument.
 */
@Injectable()
export class ApprovedPriceReader {
  constructor(private readonly prisma: PrismaService) {}

  /** `connection` lets a caller read inside its own transaction. */
  async find(
    connection: PricingConnection = this.prisma,
  ): Promise<PriceListInForce> {
    const found = await pricingDocument<PublicPrices>(
      connection,
      Prisma.sql`SELECT public.platform_price_in_force() AS document`,
    );
    const { price_list, region_map, trial_terms } = found;
    if (price_list && region_map && trial_terms) {
      return { status: 'available', price_list, region_map, trial_terms };
    }
    return { status: 'unavailable', price_list, region_map, trial_terms };
  }

  /** Refuses with a stable code; never a default price. */
  async require(
    connection: PricingConnection = this.prisma,
  ): Promise<ApprovedPrices> {
    const found = await this.find(connection);
    if (found.status === 'available') {
      const { price_list, region_map, trial_terms } = found;
      return { price_list, region_map, trial_terms };
    }
    throw new DomainException(
      ErrorCode.OFFER_UNAVAILABLE,
      'No approved price list is in force',
      { reason: 'no_approved_price_version' },
    );
  }
}
