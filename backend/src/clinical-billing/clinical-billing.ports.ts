import { Injectable } from '@nestjs/common';

export const CLINICAL_BILLING_CATALOG_PORT = 'CLINICAL_BILLING_CATALOG_PORT';
export const CLINICAL_BILLING_PAYER_PORT = 'CLINICAL_BILLING_PAYER_PORT';

/**
 * Approved clinical service item for a currency in the school's finance catalogue
 * (LB-07). Nothing is approved by default; the school configures the catalogue.
 */
export interface BillingCatalogPort {
  isApprovedItem(input: {
    tenantId: string;
    organizationId: string;
    serviceItemRef: string;
    currencyCode: string;
  }): Promise<boolean>;
}

/** Current payer authority to be charged for a clinical service (LB-07). */
export interface BillingPayerPort {
  payerHasAuthority(input: {
    tenantId: string;
    organizationId: string;
    payerRef: string;
  }): Promise<boolean>;
}

/** Fail closed: no catalogue is configured, so no item is approved. */
@Injectable()
export class UnconfiguredBillingCatalog implements BillingCatalogPort {
  isApprovedItem(): Promise<boolean> {
    return Promise.resolve(false);
  }
}

/** Fail closed: no payer authority policy is configured. */
@Injectable()
export class UnconfiguredBillingPayers implements BillingPayerPort {
  payerHasAuthority(): Promise<boolean> {
    return Promise.resolve(false);
  }
}

export const CLINICAL_BILLING_DISPATCH_PORT = 'CLINICAL_BILLING_DISPATCH_PORT';

/** Outcome of handing an obligation to the finance projection (FR-011). */
export type BillingDispatchState = 'sent' | 'refused' | 'indeterminate';

/**
 * Hand-off of one obligation to the finance projection. The payload is the
 * minimum financial reference only: no learner, encounter or clinical text. The
 * service never retries it; the intent id is the downstream idempotency token.
 */
export interface BillingDispatchPort {
  dispatch(input: {
    tenantId: string;
    organizationId: string;
    obligationId: string;
    intentId: string;
  }): Promise<BillingDispatchState>;
}

/** Fail closed: no finance projection adapter means the outcome is unknown, never sent. */
@Injectable()
export class UnconfiguredBillingDispatch implements BillingDispatchPort {
  dispatch(): Promise<BillingDispatchState> {
    return Promise.resolve('indeterminate');
  }
}
