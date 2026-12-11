import { randomUUID } from 'crypto';
import type { CommercialOfferRow } from './commercial-offer-terms.helper';
import { NOW, makeOfferDb } from './testing/offer-db.fixture';

/**
 * Response-shape spec support (INV-CONTRACT-023): the feature 36 offer double
 * whose `create` calls add the database defaults the real insert returns
 * (uuid id, `created_at`, nullable columns), so a service that returns the
 * created row is judged on the whole row production sends.
 */
function withDefaults(
  create: jest.Mock,
  rows: unknown[],
  defaults: Record<string, unknown>,
): void {
  create.mockImplementation(({ data }: { data: Record<string, unknown> }) => {
    const row = { id: randomUUID(), created_at: NOW, ...defaults, ...data };
    rows.push(row);
    return Promise.resolve(row);
  });
}

export function offerShapeDb(offers: CommercialOfferRow[] = []) {
  const db = makeOfferDb(offers);
  const tx = db.tx as unknown as Record<string, { create: jest.Mock }>;
  withDefaults(tx.commercial_offers.create, db.offers, {
    cohort: null,
    approved_by: null,
    approved_at: null,
  });
  withDefaults(tx.tenant_subscription_terms.create, db.terms, {});
  withDefaults(tx.tenant_trials.create, db.trials, {});
  return db;
}
