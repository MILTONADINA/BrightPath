import { Injectable } from '@nestjs/common';

/**
 * Collection evidence for a charged offer (BP-SAAS-ACTIVATE-001). Only a
 * reconciled, conclusive collection outcome may activate charged terms; an
 * invoice, a provider prompt or provider acceptance alone is not evidence.
 */
export const COLLECTION_EVIDENCE = Symbol('COLLECTION_EVIDENCE');

export type CollectionOutcome = 'conclusive_paid' | 'indeterminate' | 'refused';

export interface CollectionEvidencePort {
  verify(input: {
    tenantId: string;
    evidenceRef: string;
    amount: string;
    currency: string;
  }): Promise<CollectionOutcome>;
  /** The one merchant account whose callbacks may reconcile terms; null = none. */
  expectedMerchantRef(): string | null;
}

/**
 * Default: no provider adapter is approved, so evidence is never conclusive
 * and no callback is accepted. No I/O, no keys.
 */
@Injectable()
export class UnconfiguredCollectionEvidence implements CollectionEvidencePort {
  verify(): Promise<CollectionOutcome> {
    return Promise.resolve('indeterminate');
  }

  expectedMerchantRef(): string | null {
    return null;
  }
}
