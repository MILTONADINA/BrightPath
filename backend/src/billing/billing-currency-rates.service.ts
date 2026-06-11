import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { CurrencyRateQueryDto } from './dto/currency-rate.dto';

/**
 * Platform-level currency reference data. Returns the most-recent rate whose
 * effective_date is on/before the requested date for the from/to pair. The
 * portal degrades to hardcoded approximations on a null/404, so a missing pair
 * returns { rate: null } rather than throwing.
 */
@Injectable()
export class BillingCurrencyRatesService {
  constructor(private readonly prisma: PrismaService) {}

  async getRate(q: CurrencyRateQueryDto): Promise<{ rate: number | null }> {
    const from = q.from.toUpperCase();
    const to = q.to.toUpperCase();
    if (from === to) return { rate: 1 };

    const where: Prisma.currency_ratesWhereInput = {
      from_currency: from,
      to_currency: to,
    };
    if (q.date) where.effective_date = { lte: new Date(q.date) };

    const row = await this.prisma.currency_rates.findFirst({
      where,
      orderBy: { effective_date: 'desc' },
      select: { rate: true },
    });

    return { rate: row ? Number(row.rate) : null };
  }
}
