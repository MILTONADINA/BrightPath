import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import type {
  PricingAuthorityPort,
  PricingSqlPort,
} from './platform-pricing.port';
import type {
  AcceptedQuote,
  PricingQuote,
  PublicPrices,
} from './platform-pricing.types';

const unavailable = (reason: string) =>
  new DomainException(ErrorCode.OFFER_UNAVAILABLE, 'No price is available', {
    reason,
  });

/** The database refuses to price without an approved, priced country. */
async function priced<T>(
  sql: PricingSqlPort,
  statement: string,
  parameters: readonly unknown[],
): Promise<T> {
  try {
    return await sql.document<T>(statement, parameters);
  } catch (error) {
    if (error instanceof Error && error.message === 'Pricing unavailable') {
      throw unavailable('pricing_unavailable');
    }
    throw error;
  }
}

/**
 * G11 practice candidate. Intentionally unregistered: an integration owner must
 * supply authority, canonical HTTP DTOs/catalogue bindings and module wiring.
 * All money math, immutable persistence and publication audits live in SQL.
 * No pricing/trial constant or process-local cache can outlive a version.
 * It has no publication path: a version exists only through the two-operator
 * approval (PriceListService), and only approved versions are read (FR-033).
 */
export class PlatformPricingService {
  constructor(
    private readonly sql: PricingSqlPort,
    private readonly authority: PricingAuthorityPort,
    private readonly now: () => Date = () => new Date(),
  ) {}

  /** Same public data for portal and marketing; no operator identity exposed. */
  async publicPrices(): Promise<PublicPrices> {
    const found = await this.sql.document<PublicPrices>(
      'SELECT public.platform_pricing_public_prices($1) AS document',
      [this.now()],
    );
    if (found.price_list && found.region_map && found.trial_terms) return found;
    throw unavailable('no_approved_price_version');
  }

  /** Estimate only. Acceptance always reloads country, enrolments and period. */
  quote(country: string, activeStudents: string): Promise<PricingQuote> {
    return priced(
      this.sql,
      'SELECT public.platform_pricing_quote($1,$2::numeric,$3) AS document',
      [country, activeStudents, this.now()],
    );
  }

  async schoolQuote(
    actorId: string,
    requestedSchoolId: string,
  ): Promise<PricingQuote> {
    const scope = await this.authority.school(actorId, requestedSchoolId);
    return priced(
      this.sql,
      "SELECT COALESCE(public.platform_pricing_accepted($1,$2,$5)->'quote', public.platform_pricing_quote($3,$4::numeric,$5)) AS document",
      [
        scope.tenantId,
        scope.schoolId,
        scope.country,
        scope.activeStudents,
        scope.periodStartsAt,
      ],
    );
  }

  async accept(
    actorId: string,
    requestedSchoolId: string,
    expected: PricingQuote,
  ): Promise<AcceptedQuote> {
    const scope = await this.authority.school(actorId, requestedSchoolId);
    return priced(
      this.sql,
      'SELECT public.platform_pricing_accept($1,$2,$3,$4::numeric,$5,$6,$7::jsonb,$8) AS document',
      [
        scope.tenantId,
        scope.schoolId,
        scope.country,
        scope.activeStudents,
        scope.periodStartsAt,
        scope.periodEndsAt,
        JSON.stringify(expected),
        actorId,
      ],
    );
  }

  async accepted(
    actorId: string,
    requestedSchoolId: string,
  ): Promise<AcceptedQuote | null> {
    const scope = await this.authority.school(actorId, requestedSchoolId);
    return this.sql.document(
      'SELECT public.platform_pricing_accepted($1,$2,$3) AS document',
      [scope.tenantId, scope.schoolId, scope.periodStartsAt],
    );
  }
}
