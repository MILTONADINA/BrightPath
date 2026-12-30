import {
  BOOT_ROUTE_KINDS,
  callbackVerdict,
  missingBootRouteKinds,
} from '../common/release-operation-catalogue.helper';
import { RELEASE_CATALOGUE_ENTRIES } from './release-catalogue.entries';
import { SCHEDULED_CONTROL_PLANE_JOBS } from '../release-authority/scheduled-control-plane.catalogue';
import { evaluateCatalogueTotality } from './release-catalogue-startup.helper';
import {
  buildGateIndex,
  decideCatalogueGate,
  MANIFEST_INDEPENDENT_BOOT_RULES,
} from './release-catalogue-gate.helper';

/**
 * FR-012 (BP-RELEASE-TCB-001): bootstrap, health, version-policy, lead,
 * authentication, callback, reconciliation and emergency-disable routes are
 * never implicitly public or exempt; each has an explicit catalogue class and
 * a least-privilege boot/admission rule.
 */

const index = buildGateIndex(RELEASE_CATALOGUE_ENTRIES);
const compiled = RELEASE_CATALOGUE_ENTRIES.map((e) => ({
  binding: e.binding,
  artifact_member: e.artifact_member,
}));

describe('FR-012 boot/meta routes carry an explicit class and boot rule', () => {
  it('FR-012 every boot route kind has at least one explicitly classed entry', () => {
    expect(missingBootRouteKinds(RELEASE_CATALOGUE_ENTRIES)).toEqual([]);
  });

  it('FR-012 every boot entry declares both its kind and its boot rule', () => {
    const boot = RELEASE_CATALOGUE_ENTRIES.filter(
      (e) => e.boot_route_kind !== undefined,
    );
    expect(new Set(boot.map((e) => e.boot_route_kind))).toEqual(
      new Set(BOOT_ROUTE_KINDS),
    );
    for (const e of boot) expect(e.boot_rule).toBeDefined();
  });

  it.each(BOOT_ROUTE_KINDS)(
    'FR-012 BP-BLUEPRINT-0020-R03-AC-001 removing every %s entry fails startup totality',
    (kind) => {
      const remaining = RELEASE_CATALOGUE_ENTRIES.filter(
        (e) => e.boot_route_kind !== kind,
      );
      const report = evaluateCatalogueTotality(remaining, compiled, [
        'backend',
      ]);
      expect(report.ok).toBe(false);
      expect(report.missing_boot_route_kinds).toEqual([kind]);
    },
  );

  it('FR-012 a boot entry stripped of its boot rule is refused, not exempt', () => {
    const stripped = RELEASE_CATALOGUE_ENTRIES.map((e) =>
      e.binding === 'GET /api/v1/health' ? { ...e, boot_rule: undefined } : e,
    );
    const report = evaluateCatalogueTotality(stripped, compiled, ['backend']);
    expect(report.findings).toContainEqual({
      defect: 'BOOT_ROUTE_UNCLASSED',
      subject: 'meta.health.liveness',
    });
    const verdict = decideCatalogueGate({
      binding: 'GET /api/v1/health',
      index: buildGateIndex(stripped),
      admitted: new Set(),
    });
    expect(verdict.allow).toBe(false);
  });

  it('FR-012 only manifest-independent boot rules are served without a manifest; the rest need admission', () => {
    expect(Array.from(RELEASE_CATALOGUE_ENTRIES).length).toBeGreaterThan(0);
    for (const e of RELEASE_CATALOGUE_ENTRIES) {
      const verdict = decideCatalogueGate({
        binding: e.binding,
        index,
        admitted: new Set(),
      });
      const independent =
        e.deny_only !== true &&
        e.control_plane === undefined &&
        // Amendment 6: drain, payment-cleanup, subscription-lifecycle, event-feed-retention,
        // comm-outbox, principal-exit-fence, cohort-export-generate, comm-evidence-expiry,
        // audit-integrity and tertiary-notice-dispatch require the separate verified TCB gate.
        e.scheduled_control_plane === undefined &&
        e.operation_class !== 'GENERIC_SYNC' &&
        e.boot_rule !== undefined &&
        MANIFEST_INDEPENDENT_BOOT_RULES.has(e.boot_rule);
      expect({ id: e.catalogue_operation_id, allow: verdict.allow }).toEqual({
        id: e.catalogue_operation_id,
        allow: independent,
      });
    }
  });

  it.each(SCHEDULED_CONTROL_PLANE_JOBS)(
    'FR-012 $name cannot be admitted by a generic profile id or boot-rule label',
    (job) => {
      expect(
        decideCatalogueGate({
          binding: `GET ${job.path}`,
          index,
          admitted: new Set([job.operation]),
        }),
      ).toMatchObject({
        allow: false,
        code: 'RELEASE.OPERATION.DISABLED',
        reason: 'NOT_ADMITTED',
      });
    },
  );

  it('FR-012 version-policy, lead, authentication and callback routes are not implicitly public', () => {
    for (const binding of [
      'GET /api/v1/app/version-check',
      'POST /api/v1/contact',
      'POST /api/v1/auth/web-session/login',
      'POST /api/v1/auth/oauth/callback',
    ]) {
      expect(
        decideCatalogueGate({ binding, index, admitted: new Set() }),
      ).toMatchObject({
        allow: false,
        code: 'RELEASE.OPERATION.DISABLED',
        reason: 'NOT_ADMITTED',
      });
    }
  });

  it('FR-012 BP-BLUEPRINT-0141-R02-AC-001 the callback entry demands provider authentication, tenant correlation and idempotency', () => {
    const callback = RELEASE_CATALOGUE_ENTRIES.find(
      (e) => e.boot_route_kind === 'CALLBACK',
    )!;
    expect(callback.operation_class).toBe('PROVIDER_CALLBACK');
    expect(callback.boot_rule).toBe('PROVIDER_AUTHENTICATED');
    expect(callback.idempotency).toBe('INTENT_ID');
    expect(callback.gates).toContain('tenant-correlation');
    expect(
      callbackVerdict({
        provider_signature_valid: false,
        tenant_correlated: true,
        event_already_recorded: false,
      }),
    ).toBe('DENY');
    expect(
      callbackVerdict({
        provider_signature_valid: true,
        tenant_correlated: false,
        event_already_recorded: false,
      }),
    ).toBe('DENY');
    expect(
      callbackVerdict({
        provider_signature_valid: true,
        tenant_correlated: true,
        event_already_recorded: true,
      }),
    ).toBe('REPLAY_NO_EFFECT');
  });
});
