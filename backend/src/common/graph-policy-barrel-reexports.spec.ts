/**
 * The graph policy helpers are feature anchor paths that re-export the
 * implementations living beside their callers. These checks pin that every
 * re-exported binding resolves to the very same implementation (no drift, no
 * shadow copy) and that each barrel exposes nothing undefined.
 */
/* eslint-disable @typescript-eslint/no-require-imports */
type Mod = Record<string, unknown>;

const BARRELS: [string, Mod, Mod[]][] = [
  [
    'tenant-isolation',
    require('./graph-tenant-isolation-policy-helper'),
    [
      require('../audit/audit-integrity-verdict.helper'),
      require('../principal/support-elevation-policy.helper'),
      require('../reports/network-projection.helper'),
      require('../reports/report-consistency.helper'),
      require('./capabilities/tenant-isolation.capabilities'),
      require('./cohort-totals.helper'),
      require('./page-consistency.helper'),
      require('./platform-operator-content-routes'),
    ],
  ],
  [
    'api-provider-observability',
    require('./graph-api-provider-observability-policy-helper'),
    [
      require('../audit/api-provider-observability.helper'),
      require('../audit/production-signal-catalogue.helper'),
      require('../integrations/provider-callback-contract.helper'),
      require('../integrations/provider-callback-receipt.helper'),
      require('../integrations/provider-callback-verifier.helper'),
      require('./abuse-budget/abuse-budget-policy.helper'),
      require('./abuse-budget/abuse-budget.config'),
    ],
  ],
  [
    'security-privacy-telemetry',
    require('./graph-security-privacy-telemetry-policy-helper'),
    [
      require('../privacy-rights/analytics-event-policy.helper'),
      require('../privacy-rights/consent-scope.helper'),
      require('../privacy-rights/crash-diagnostic.helper'),
      require('../privacy-rights/disclosure-analysis.helper'),
      require('../privacy-rights/rights-case-policy.helper'),
      require('../privacy-rights/rights-fulfilment.helper'),
      require('../privacy-rights/telemetry-inventory.helper'),
    ],
  ],
  [
    'ux-accessibility',
    require('./graph-ux-accessibility-policy-helper'),
    [
      require('./errors/error-user-keys'),
      require('./ux/ux-accessibility-audit.helper'),
      require('./ux/ux-draft-file.helper'),
      require('./ux/ux-effect-confirmation.helper'),
      require('./ux/ux-error-recovery.helper'),
      require('./ux/ux-evidence-gate.helper'),
      require('./ux/ux-form-input.helper'),
      require('./ux/ux-locale-policy.helper'),
      require('./ux/ux-plain-content.helper'),
      require('./ux/ux-theme-contract.helper'),
    ],
  ],
  [
    'lms-discussion-unlocking',
    require('./graph-lms-discussion-unlocking-policy-helper'),
    [
      require('../lms/lms-discussion-policy.helper'),
      require('../lms/lms-discussion-unlocking.helper'),
      require('../lms/lms-discussion-visibility.helper'),
      require('../lms/lms-prerequisite-graph.helper'),
      require('./capabilities/lms-discussion.capabilities'),
    ],
  ],
  [
    'tertiary-admission-progression',
    require('./graph-tertiary-admission-progression-policy-helper'),
    [
      require('../tertiary/tertiary-admission-rules.helper'),
      require('../tertiary/tertiary-graduation-rules.helper'),
      require('../tertiary/tertiary-identifier.helper'),
      require('../tertiary/tertiary-policy.helper'),
      require('../tertiary/tertiary-progression-rules.helper'),
    ],
  ],
  [
    'auth-ceremonies',
    require('./graph-auth-ceremonies-policy-helper'),
    [
      require('../auth-ceremonies/authorization-snapshot.helper'),
      require('../auth-ceremonies/capability-decision.helper'),
      require('../auth-ceremonies/ceremony-catalogue'),
    ],
  ],
  [
    'workflow-contract',
    require('./graph-workflow-contract-policy-helper'),
    [
      require('../workflow-contract/workflow-outcome-admission.helper'),
      require('./workflow-contract/workflow-contract.derive'),
      require('./workflow-contract/workflow-contract.types'),
    ],
  ],
  [
    'errors',
    require('./errors'),
    [
      require('./errors/domain.exception'),
      require('./errors/error-codes'),
      require('./errors/error-user-keys'),
    ],
  ],
];

describe.each(BARRELS)('%s policy barrel', (_name, barrel, sources) => {
  it('defines every exported binding', () => {
    const keys = Object.keys(barrel);
    expect(keys.length).toBeGreaterThan(0);
    for (const key of keys) expect(barrel[key]).toBeDefined();
  });

  it('re-exports the source implementation itself, not a copy', () => {
    let reexported = 0;
    for (const key of Object.keys(barrel)) {
      const owner = sources.find((source) => key in source);
      if (!owner) continue;
      reexported += 1;
      expect({ key, same: barrel[key] === owner[key] }).toEqual({
        key,
        same: true,
      });
    }
    expect(reexported).toBeGreaterThan(0);
  });
});
