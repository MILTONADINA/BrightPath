/**
 * The graph policy helpers are feature anchor paths that re-export the
 * implementations living beside their callers. These checks pin that every
 * re-exported binding resolves to the very same implementation (no drift, no
 * shadow copy) and that each barrel exposes nothing undefined.
 */
import * as m0 from './graph-tenant-isolation-policy-helper';
import * as m1 from '../audit/audit-integrity-verdict.helper';
import * as m2 from '../principal/support-elevation-policy.helper';
import * as m3 from '../reports/network-projection.helper';
import * as m4 from '../reports/report-consistency.helper';
import * as m5 from './capabilities/tenant-isolation.capabilities';
import * as m6 from './cohort-totals.helper';
import * as m7 from './page-consistency.helper';
import * as m8 from './platform-operator-content-routes';
import * as m9 from './graph-api-provider-observability-policy-helper';
import * as m10 from '../audit/api-provider-observability.helper';
import * as m11 from '../audit/production-signal-catalogue.helper';
import * as m12 from '../integrations/provider-callback-contract.helper';
import * as m13 from '../integrations/provider-callback-receipt.helper';
import * as m14 from '../integrations/provider-callback-verifier.helper';
import * as m15 from './abuse-budget/abuse-budget-policy.helper';
import * as m16 from './abuse-budget/abuse-budget.config';
import * as m17 from './graph-security-privacy-telemetry-policy-helper';
import * as m18 from '../privacy-rights/analytics-event-policy.helper';
import * as m19 from '../privacy-rights/consent-scope.helper';
import * as m20 from '../privacy-rights/crash-diagnostic.helper';
import * as m21 from '../privacy-rights/disclosure-analysis.helper';
import * as m22 from '../privacy-rights/rights-case-policy.helper';
import * as m23 from '../privacy-rights/rights-fulfilment.helper';
import * as m24 from '../privacy-rights/telemetry-inventory.helper';
import * as m25 from './graph-ux-accessibility-policy-helper';
import * as m26 from './errors/error-user-keys';
import * as m27 from './ux/ux-accessibility-audit.helper';
import * as m28 from './ux/ux-draft-file.helper';
import * as m29 from './ux/ux-effect-confirmation.helper';
import * as m30 from './ux/ux-error-recovery.helper';
import * as m31 from './ux/ux-evidence-gate.helper';
import * as m32 from './ux/ux-form-input.helper';
import * as m33 from './ux/ux-locale-policy.helper';
import * as m34 from './ux/ux-plain-content.helper';
import * as m35 from './ux/ux-theme-contract.helper';
import * as m36 from './graph-lms-discussion-unlocking-policy-helper';
import * as m37 from '../lms/lms-discussion-policy.helper';
import * as m38 from '../lms/lms-discussion-unlocking.helper';
import * as m39 from '../lms/lms-discussion-visibility.helper';
import * as m40 from '../lms/lms-prerequisite-graph.helper';
import * as m41 from './capabilities/lms-discussion.capabilities';
import * as m42 from './graph-tertiary-admission-progression-policy-helper';
import * as m43 from '../tertiary/tertiary-admission-rules.helper';
import * as m44 from '../tertiary/tertiary-graduation-rules.helper';
import * as m45 from '../tertiary/tertiary-identifier.helper';
import * as m46 from '../tertiary/tertiary-policy.helper';
import * as m47 from '../tertiary/tertiary-progression-rules.helper';
import * as m48 from './graph-auth-ceremonies-policy-helper';
import * as m49 from '../auth-ceremonies/authorization-snapshot.helper';
import * as m50 from '../auth-ceremonies/capability-decision.helper';
import * as m51 from '../auth-ceremonies/ceremony-catalogue';
import * as m52 from './graph-workflow-contract-policy-helper';
import * as m53 from '../workflow-contract/workflow-outcome-admission.helper';
import * as m54 from './workflow-contract/workflow-contract.derive';
import * as m55 from './workflow-contract/workflow-contract.types';
import * as m56 from './errors';
import * as m57 from './errors/domain.exception';
import * as m58 from './errors/error-codes';

type Mod = Record<string, unknown>;

const BARRELS = [
  ['tenant-isolation', m0, [m1, m2, m3, m4, m5, m6, m7, m8]],
  ['api-provider-observability', m9, [m10, m11, m12, m13, m14, m15, m16]],
  ['security-privacy-telemetry', m17, [m18, m19, m20, m21, m22, m23, m24]],
  ['ux-accessibility', m25, [m26, m27, m28, m29, m30, m31, m32, m33, m34, m35]],
  ['lms-discussion-unlocking', m36, [m37, m38, m39, m40, m41]],
  ['tertiary-admission-progression', m42, [m43, m44, m45, m46, m47]],
  ['auth-ceremonies', m48, [m49, m50, m51]],
  ['workflow-contract', m52, [m53, m54, m55]],
  ['errors', m56, [m57, m58, m26]],
] as unknown as [string, Mod, Mod[]][];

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
