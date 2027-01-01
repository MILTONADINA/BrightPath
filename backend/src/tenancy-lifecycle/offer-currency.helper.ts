import { Prisma } from '@prisma/client';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { beforeAnyWrite } from '../common/errors/no-effect.helper';
import { toMinorUnits } from '../finance-adjustments/finance-adjustments-money.helper';

export type CatalogueReader = Pick<
  Prisma.TransactionClient,
  'plan_feature_catalog'
>;
interface OfferCurrency {
  currency: string;
  entitlements: unknown;
  /** Keys pinned to a published version, in the offer's currency by trigger. */
  feature_versions?: unknown;
  /** The typed amount of a draft: no finer than its currency's unit. */
  price_amount?: unknown;
}

/** The entitlement names an offer switches on; an explicit false is none. */
export function switchedOn(entitlements: unknown): string[] {
  return entitlements && typeof entitlements === 'object'
    ? Object.entries(entitlements)
        .filter(([, value]) => value !== false)
        .map(([key]) => key)
    : [];
}

/**
 * J111: whether an offer names a feature published in another currency. A
 * switch the catalogue does not know has no price and no currency of its own.
 */
export async function mixesCurrencies(
  db: CatalogueReader,
  offer: OfferCurrency,
): Promise<boolean> {
  const pinned = (offer.feature_versions ?? {}) as Record<string, unknown>;
  const keys = switchedOn(offer.entitlements).filter(
    (key) => !Object.prototype.hasOwnProperty.call(pinned, key),
  );
  if (keys.length === 0) return false;
  const foreign = await db.plan_feature_catalog.findFirst({
    where: { key: { in: keys }, currency: { not: offer.currency } },
    select: { id: true },
  });
  return foreign !== null;
}

/** Draft and approval; the database trigger holds for every other writer. */
export async function requireOneCurrency(
  db: CatalogueReader,
  offer: OfferCurrency,
): Promise<void> {
  if (typeof offer.price_amount === 'string' && offer.currency)
    toMinorUnits(offer.price_amount, offer.currency);
  if (await mixesCurrencies(db, offer))
    throw beforeAnyWrite(
      new DomainException(
        ErrorCode.VALIDATION_FIELD_INVALID,
        'Every feature of an offer is priced in the currency of the offer',
        { reason: 'CURRENCY_MIXED' },
      ),
    );
}
