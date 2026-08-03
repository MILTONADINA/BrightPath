/**
 * plan_catalog prices are integer cents in the platform's published USD price
 * book. Tenant fee invoices are a separate, local-currency ledger and must not
 * use this constant.
 */
export const PLAN_CATALOG_CURRENCY = "USD" as const;

/** Canonical denomination of subscription_invoices/subscription_payments. */
export const SUBSCRIPTION_LEDGER_CURRENCY = "USD" as const;
