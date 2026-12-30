/**
 * PENDING REGISTRATION: platform plan catalogue, plan instance and billing
 * period operator routes (feature 93 PLC-6). Ledger BM-242. Reason: the ids
 * name feature-spec rows, not rows of the product requirement register, and no
 * registered id is borrowed; the routes stay disabled.
 * Review: docs/evidence/cloud-reports/b1229-item-billing-catalogues-report.json
 * (no verifier has judged these rows yet).
 * supervisor ruling 2026-12-23, owner confirms before main
 */
export const PLAN_PENDING_REGISTRATION = [
  {
    operation: 'platform.plan.catalogue.feature.create',
    requirement: 'BP-PLAN-FEATURE-CREATE-001',
    binding: 'POST /api/v1/platform/plan-catalogue/features',
    ledger: 'BM-242',
  },
  {
    operation: 'platform.plan.catalogue.parameter.create',
    requirement: 'BP-PLAN-PARAMETER-CREATE-001',
    binding: 'POST /api/v1/platform/plan-catalogue/parameters',
    ledger: 'BM-242',
  },
  {
    operation: 'platform.plan.catalogue.addon.create',
    requirement: 'BP-PLAN-ADDON-CREATE-001',
    binding: 'POST /api/v1/platform/plan-catalogue/addons',
    ledger: 'BM-242',
  },
  {
    operation: 'platform.plan.catalogue.pricing_rule.create',
    requirement: 'BP-PLAN-PRICING-RULE-CREATE-001',
    binding: 'POST /api/v1/platform/plan-catalogue/pricing-rules',
    ledger: 'BM-242',
  },
  {
    operation: 'platform.plan.catalogue.entry.list',
    requirement: 'BP-PLAN-CATALOGUE-LIST-001',
    binding: 'GET /api/v1/platform/plan-catalogue/:kind',
    ledger: 'BM-242',
  },
  {
    operation: 'platform.plan.catalogue.entry.activate',
    requirement: 'BP-PLAN-CATALOGUE-ACTIVATE-001',
    binding: 'POST /api/v1/platform/plan-catalogue/:kind/:id/activate',
    ledger: 'BM-242',
  },
  {
    operation: 'platform.plan.catalogue.entry.retire',
    requirement: 'BP-PLAN-CATALOGUE-RETIRE-001',
    binding: 'POST /api/v1/platform/plan-catalogue/:kind/:id/retire',
    ledger: 'BM-242',
  },
  {
    operation: 'platform.plan.instance.create',
    requirement: 'BP-PLAN-INSTANCE-CREATE-001',
    binding: 'POST /api/v1/platform/tenants/:tenantId/plan-instances',
    ledger: 'BM-242',
  },
  {
    operation: 'platform.plan.instance.list',
    requirement: 'BP-PLAN-INSTANCE-LIST-001',
    binding: 'GET /api/v1/platform/tenants/:tenantId/plan-instances',
    ledger: 'BM-242',
  },
  {
    operation: 'platform.plan.instance.cancel',
    requirement: 'BP-PLAN-INSTANCE-CANCEL-001',
    binding:
      'POST /api/v1/platform/tenants/:tenantId/plan-instances/:id/cancel',
    ledger: 'BM-242',
  },
  {
    operation: 'platform.plan.billing_period.list',
    requirement: 'BP-BILLING-PERIOD-READ-001',
    binding:
      'GET /api/v1/platform/tenants/:tenantId/schools/:schoolId/billing-periods',
    ledger: 'BM-242',
  },
] as const;
