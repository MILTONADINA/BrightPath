/**
 * Feature 55 FR-006 / FR-007 - the route bindings of the layered abuse
 * budget, in one place so the controllers and their behaviour tests share
 * exactly the same options. Operation names must exist in the versioned
 * (provisional, FR-008) configuration.
 */
import type { AbuseBudgetOptions } from './abuse-budget-key.helper';

/** POST auth/web-session/login: origin + opaque login identifier per origin. */
export const AUTH_LOGIN_BUDGET: AbuseBudgetOptions = Object.freeze({
  operation: 'auth.login',
  target: Object.freeze([{ source: 'body', field: 'email' }] as const),
});

/**
 * POST integrations/test/:type: every probe is a provider call, bounded per
 * principal, per tenant and per (tenant, integration type, provider) target.
 */
export const PROVIDER_TEST_BUDGET: AbuseBudgetOptions = Object.freeze({
  operation: 'integrations.provider-test',
  target: Object.freeze([
    { source: 'params', field: 'type' },
    { source: 'body', field: 'provider' },
  ] as const),
  tenantScopedTarget: true,
  denyWhenSuppressed: true,
});

/** GET search, GET search/students: per principal and tenant. */
export const SEARCH_QUERY_BUDGET: AbuseBudgetOptions = Object.freeze({
  operation: 'search.query',
});
