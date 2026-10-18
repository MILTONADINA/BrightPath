import { BadRequestException, Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import {
  CurrencyRateQueryDto,
  LatestCurrencyRatesQueryDto,
  UpsertCurrencyRateDto,
} from './dto/currency-rate.dto';
import { utcCalendarDate, utcCalendarDay } from '../common/utc-calendar-day';

/** One stored reference rate, as the platform screens render it. */
export interface LatestCurrencyRate {
  from: string;
  to: string;
  /** `Decimal(10,6)` — kept as a STRING so no digit is lost in transit. */
  rate: string;
  effective_date: string;
}

function exactRate(value: string): Prisma.Decimal {
  try {
    const rate = new Prisma.Decimal(value);
    if (!rate.isFinite()) throw new Error();
    return rate;
  } catch {
    throw new BadRequestException('rate must be an exact decimal string');
  }
}

function referenceDate(value: string, label: string): Date {
  try {
    return utcCalendarDate(value, label);
  } catch {
    throw new BadRequestException(`${label} must be a valid YYYY-MM-DD date`);
  }
}

/**
 * Platform-level currency reference data. Returns the most-recent rate whose
 * effective_date is on/before the requested date for the from/to pair. The
 * portal degrades to hardcoded approximations on a null/404, so a missing pair
 * returns { rate: null } rather than throwing.
 */
@Injectable()
export class BillingCurrencyRatesService {
  constructor(private readonly prisma: PrismaService) {}

  async getRate(q: CurrencyRateQueryDto): Promise<{ rate: string | null }> {
    const from = q.from.toUpperCase();
    const to = q.to.toUpperCase();
    if (from === to) return { rate: '1' };

    const where: Prisma.currency_ratesWhereInput = {
      from_currency: from,
      to_currency: to,
    };
    if (q.date) {
      where.effective_date = {
        lte: referenceDate(q.date, 'date'),
      };
    }

    const row = await this.prisma.currency_rates.findFirst({
      where,
      orderBy: { effective_date: 'desc' },
      select: { rate: true },
    });

    return { rate: row ? String(row.rate) : null };
  }

  /**
   * The most-recent stored rate for EVERY base currency into `to`, one row per
   * base — `DISTINCT ON` picks the newest effective_date per pair.
   *
   * This exists because the platform's Currency & Localization screen used to
   * seed nine hand-typed `rate_to_usd` values into component state and persist
   * them to `platform_settings`, a second copy that diverged from the
   * `currency_rates` table the platform actually converts revenue with
   * (PlatformRevenueFxService). One source, read here.
   */
  async listLatest(
    q: LatestCurrencyRatesQueryDto,
  ): Promise<LatestCurrencyRate[]> {
    const to = q.to.toUpperCase();
    // effective_date is @db.Date (a calendar day): bound the lookup so a
    // future-dated rate cannot be shown as today's.
    const cutoff = referenceDate(q.date ?? utcCalendarDay(), 'date');
    const rows = await this.prisma.$queryRaw<
      Array<{
        from_currency: string;
        rate: Prisma.Decimal;
        effective_date: Date;
      }>
    >(Prisma.sql`
      SELECT DISTINCT ON (from_currency)
             from_currency, rate, effective_date
      FROM currency_rates
      WHERE to_currency = ${to}
        AND effective_date <= ${cutoff}
      ORDER BY from_currency, effective_date DESC
    `);
    return rows.map((r) => ({
      from: r.from_currency,
      to,
      rate: String(r.rate),
      effective_date: r.effective_date.toISOString().slice(0, 10),
    }));
  }

  /**
   * Record a reference rate for today (or an explicit effective date).
   *
   * `@@unique([from_currency, to_currency, effective_date])` makes this a true
   * upsert: re-saving the same day corrects that day's rate instead of stacking
   * a second row the DISTINCT ON above would have to arbitrate.
   */
  async upsert(dto: UpsertCurrencyRateDto): Promise<LatestCurrencyRate> {
    const from = dto.from.toUpperCase();
    const to = dto.to.toUpperCase();
    if (from === to) {
      throw new BadRequestException('from and to must differ');
    }
    const rate = exactRate(dto.rate);
    if (rate.lte(0)) {
      throw new BadRequestException('rate must be greater than zero');
    }
    // R120-30: server-side backstop for the same bound the DTO regex now
    // carries, for any caller that reaches this service without the pipe (an
    // internal call, a future controller). currency_rates.rate is
    // DECIMAL(10,6) — anything >= 10000 overflows the column and surfaces as a
    // 500, because the Prisma error mapper has no P2020/22003 case.
    if (rate.gte(10_000)) {
      throw new BadRequestException(
        'rate must be less than 10000 (currency_rates.rate is DECIMAL(10,6))',
      );
    }
    const effective = referenceDate(
      dto.effective_date ?? utcCalendarDay(),
      'effective_date',
    );
    const row = await this.prisma.currency_rates.upsert({
      where: {
        from_currency_to_currency_effective_date: {
          from_currency: from,
          to_currency: to,
          effective_date: effective,
        },
      },
      // The string goes straight to the Decimal column — never through a float.
      create: {
        from_currency: from,
        to_currency: to,
        rate: dto.rate,
        effective_date: effective,
      },
      update: { rate: dto.rate, updated_at: new Date() },
      select: {
        from_currency: true,
        to_currency: true,
        rate: true,
        effective_date: true,
      },
    });
    return {
      from: row.from_currency,
      to: row.to_currency,
      rate: String(row.rate),
      effective_date: row.effective_date.toISOString().slice(0, 10),
    };
  }
}
