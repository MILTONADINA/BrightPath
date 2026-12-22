import type {
  PricingAuthorityPort,
  PricingSqlPort,
} from './platform-pricing.port';
import type {
  AcceptedQuote,
  PricingKind,
  PricingQuote,
  PublicPrices,
  PublishedVersion,
} from './platform-pricing.types';

/**
 * G11 practice candidate. Intentionally unregistered: an integration owner must
 * supply authority, canonical HTTP DTOs/catalogue bindings and module wiring.
 * All money math, immutable persistence and publication audits live in SQL.
 * No pricing/trial constant or process-local cache can outlive a version.
 */
export class PlatformPricingService {
  constructor(
    private readonly sql: PricingSqlPort,
    private readonly authority: PricingAuthorityPort,
    private readonly now: () => Date = () => new Date(),
  ) {}

  /** Same public data for portal and marketing; no operator identity exposed. */
  publicPrices(): Promise<PublicPrices> {
    return this.sql.document(
      'SELECT public.platform_pricing_public_prices($1) AS document',
      [this.now()],
    );
  }

  /** Estimate only. Acceptance always reloads country, enrolments and period. */
  quote(country: string, activeStudents: string): Promise<PricingQuote> {
    return this.sql.document(
      'SELECT public.platform_pricing_quote($1,$2::numeric,$3) AS document',
      [country, activeStudents, this.now()],
    );
  }

  async schoolQuote(
    actorId: string,
    requestedSchoolId: string,
  ): Promise<PricingQuote> {
    const scope = await this.authority.school(actorId, requestedSchoolId);
    return this.sql.document(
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
    return this.sql.document(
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

  /** The only mutation of catalogue data is an audited new publication. */
  async publish(
    actorId: string,
    kind: PricingKind,
    effectiveAt: Date,
    payload: object,
  ): Promise<PublishedVersion> {
    await this.authority.assertPublisher(actorId, kind);
    return this.sql.document(
      'SELECT public.platform_pricing_publish($1,$2,$3::jsonb,$4) AS document',
      [kind, effectiveAt, JSON.stringify(payload), actorId],
    );
  }
}
