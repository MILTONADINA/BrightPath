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
  async isApprovedItem(): Promise<boolean> {
    return false;
  }
}

/** Fail closed: no payer authority policy is configured. */
@Injectable()
export class UnconfiguredBillingPayers implements BillingPayerPort {
  async payerHasAuthority(): Promise<boolean> {
    return false;
  }
}
