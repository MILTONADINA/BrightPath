import {
  supportedOperationList,
  validateCatalogueEntry,
  type CatalogueEntry,
} from '../common/release-operation-catalogue.helper';
import { RELEASE_CATALOGUE_ENTRIES } from './release-catalogue.entries';
import {
  buildGateIndex,
  decideCatalogueGate,
} from './release-catalogue-gate.helper';
import { evaluateCatalogueTotality } from './release-catalogue-startup.helper';

/**
 * US-39.3: only individually declared operations can be executed. Each case
 * runs the shipped catalogue through the same gate the global
 * ReleaseOperationGuard applies (decideCatalogueGate) or the same totality
 * verdict the startup check applies (evaluateCatalogueTotality).
 */

const index = buildGateIndex(RELEASE_CATALOGUE_ENTRIES);
const compiled = RELEASE_CATALOGUE_ENTRIES.map((e) => ({
  binding: e.binding,
  artifact_member: e.artifact_member,
}));
const gate = (
  binding: string | null,
  admitted: ReadonlySet<string> | null = new Set(),
  entries = RELEASE_CATALOGUE_ENTRIES,
  tenantDisabled?: ReadonlySet<string>,
) =>
  decideCatalogueGate({
    binding,
    index:
      entries === RELEASE_CATALOGUE_ENTRIES ? index : buildGateIndex(entries),
    admitted,
    tenant_disabled: tenantDisabled,
  });

const VERSION = 'GET /api/v1/app/version-check';
const VERSION_ID = 'meta.version_policy.check';

describe('US-39.3 only individually declared operations can be executed', () => {
  it.each(
    RELEASE_CATALOGUE_ENTRIES.filter((e) => e.control_plane !== undefined),
  )(
    'P2 $catalogue_operation_id refuses a missing binding and a profile that does not enable it',
    (entry) => {
      expect(gate(entry.binding)).toMatchObject({
        allow: false,
        code: 'RELEASE.OPERATION.DISABLED',
        reason: 'NOT_ADMITTED',
      });
      const remaining = RELEASE_CATALOGUE_ENTRIES.filter((e) => e !== entry);
      expect(
        gate(entry.binding, new Set([entry.catalogue_operation_id]), remaining),
      ).toMatchObject({
        allow: false,
        code: 'RELEASE.OPERATION.DISABLED',
        reason: 'UNLISTED_BINDING',
      });
    },
  );

  it('P2 retained feature-39 control entries are deny-only even if mistakenly admitted', () => {
    const retained = RELEASE_CATALOGUE_ENTRIES.filter(
      (e) => e.deny_only === true,
    );
    // Named, not counted: a row turning deny-only, or ceasing to be, shows which.
    // The two drafts and the named-tenant claims read stay disabled until they
    // have execution definitions.
    expect(retained.map((e) => e.catalogue_operation_id).sort()).toEqual([
      // Feature 30 AS-GL1 (brief b1231): the Grade Levels screen's routes,
      // pending (ledger BM-242); no verifier has run.
      'academic.grade_level.add',
      'academic.grade_level.delete',
      'academic.grade_level.list',
      'academic.grade_level.read',
      'academic.grade_level.schools',
      'academic.grade_level.update',
      // Wave d platform rows: no execution definition; CTO ruling 2026-12-30,
      // owner confirms before main.
      'access.duty_rules.platform.approve',
      'access.duty_rules.platform.draft',
      'access.duty_rules.platform.draft_list',
      'access.duty_rules.platform.publish',
      // J163/J202: no release profile; review no accepted review on file
      // supervisor ruling 2026-12-23, owner confirms before main
      'file.evidence_hold.draft',
      'file.evidence_hold.manage',
      'file.evidence_hold.publish',
      'file.evidence_hold.withdraw',
      'ops.job_retention.draft',
      'ops.job_retention.manage',
      'ops.job_retention.publish',
      'ops.job_retention.withdraw',
      // J056/J076/J082, pending registration (ledger BM-242, CTO default 19).
      // Review file: no accepted review on file
      // supervisor ruling 2026-12-23, owner confirms before main
      'employment.exit.read',
      'employment.exit_subject.list',
      // J056/J076/J082, pending registration (ledger BM-242, CTO default 19).
      // J056/J076/J082, pending registration (ledger BM-242, CTO default 19).
      // Review file: no accepted review on file
      // supervisor ruling 2026-12-23, owner confirms before main
      'finance.payment_status.list',
      // J056/J076/J082, pending registration (ledger BM-242, CTO default 19).
      // Review file: no accepted review on file
      // supervisor ruling 2026-12-23, owner confirms before main
      'finance.payment_status.read',
      // Employment records: on no release list, default 19; ledger BM-242.
      'employment.record.choices_read',
      'employment.record.create',
      'employment.record.duplicate_list',
      'employment.record.exit_cancel',
      'employment.record.exit_schedule',
      'employment.record.link_confirm',
      'employment.record.link_list',
      'employment.record.link_proposal_list',
      'employment.record.link_propose',
      'employment.record.link_record',
      'employment.record.list',
      'employment.record.partition_read',
      'employment.record.partition_write',
      'employment.record.read',
      'employment.record.version',
      // Work-order type drafts (feature 33 FR-017): on no release list yet.
      'facility.workorder_type.draft.create',
      'facility.workorder_type.draft.publish',
      'facility.workorder_type.draft.read',
      // Feature 09 moderation rows (ledger BM-242): no release may run them yet
      // (default 19, owner confirms before main).
      'communication.moderation.case.appeal',
      'communication.moderation.case.appeal_outcome',
      'communication.moderation.case.decision',
      'communication.moderation.case.list',
      'communication.moderation.case.read',
      'communication.moderation.case.triage',
      'communication.moderation.decision.remedy_targets',
      'communication.moderation.decision.restore',
      'communication.moderation.decision.restrict',
      // Feature 49 evidence routes (ledger BM-242): pending requirement ids on
      // no release list; supervisor ruling 2026-12-23, owner confirms before main.
      'alumni.evidence_receipt.enter',
      'alumni.evidence_receipt.list',
      'alumni.evidence_receipt.measures',
      'alumni.evidence_receipt.verify',
      'alumni.geography_evidence.list',
      'alumni.geography_evidence.publish',
      'alumni.geography_evidence.read',
      'alumni.geography_evidence.submit',
      'alumni.journey_evidence.list',
      'alumni.journey_evidence.publish',
      'alumni.journey_evidence.read',
      'alumni.journey_evidence.submit',
      'alumni.metric_values_evidence.list',
      'alumni.metric_values_evidence.publish',
      'alumni.metric_values_evidence.read',
      'alumni.metric_values_evidence.submit',
      // Ledger BM-242 (b0101 screens finance), deny-only; no verifier has run.
      'finance.fee_choice_academic_year.list',
      // Ledger BM-242 (b0101 screens finance), deny-only; no verifier has run.
      'finance.fee_choice_fee_structure.list',
      // Ledger BM-242 (b0101 screens finance), deny-only; no verifier has run.
      'finance.fee_choice_grade_level.list',
      // Ledger BM-242 (b0101 screens finance), deny-only; no verifier has run.
      'finance.fee_choice_school.list',
      // Ledger BM-242 (b0101 screens finance), deny-only; no verifier has run.
      'finance.fee_choice_term.list',
      // Finance screen reads (B1231): ledger BM-242, supervisor ruling
      // 2026-12-23, owner confirms before main; no verifier has run.
      'finance.fee_draft.list',
      'finance.fee_draft.read',
      'finance.fee_item.list',
      // Ledger BM-242 (b0101 screens finance), deny-only; no verifier has run.
      'finance.invoice_export.read',
      'finance.obligation_batch.read',
      'finance.obligation_batch_item.list',
      'finance.outstanding_invoice.list',
      // Ledger BM-242 (b0101 screens finance), deny-only; no verifier has run.
      'finance.payment.list',
      // Ledger BM-242 (b0101 screens finance), deny-only; no verifier has run.
      'finance.payment_export.list',
      'finance.settlement_allocation.list',
      // Ledger BM-242 (b0101 screens finance), deny-only; no verifier has run.
      'finance.statement.read',
      'finance.statement_student.list',
      // Features 55 and 56 observability, receipts and replay: no release may
      // run them yet; owner confirms before main.
      // no accepted review on file;
      // supervisor ruling 2026-12-23, owner confirms before main.
      'api.replay.effect.indeterminate_list',
      'api.replay.effect.reconcile',
      'api.replay.status.read',
      // P5-44, ledger BM-242: described, on no release list.
      'institution.operation_access.read',
      // P5-44, ledger BM-242: described, on no release list.
      'institution.policy_draft.read',
      // P5-44, ledger BM-242: described, on no release list.
      'institution.policy_draft.save',
      // P5-44, ledger BM-242: described, on no release list.
      'institution.policy_version.list',
      // P5-44, ledger BM-242: described, on no release list.
      'institution.policy_version.publish',
      // P5-44, ledger BM-242: described, on no release list.
      'institution.setup.create',
      // P5-44, ledger BM-242: described, on no release list.
      'institution.taxonomy_draft.read',
      // P5-44, ledger BM-242: described, on no release list.
      'institution.taxonomy_draft.save',
      // P5-44, ledger BM-242: described, on no release list.
      'institution.taxonomy_version.list',
      // P5-44, ledger BM-242: described, on no release list.
      'institution.taxonomy_version.publish',
      // Feature 55 US-55.5, pending registration; supervisor ruling 2026-12-23,
      // owner confirms before main; merge-receipts/verifier-b0101-evidence-reportcards.json.
      'audit.operation_evidence.catalogue_list',
      'audit.operation_evidence.list',
      'audit.operation_evidence.operation_read',
      'audit.operation_evidence.record',
      // Ledger BM-242, order O97; no verifier has run.
      'ops.signal_inventory.approve',
      // Ledger BM-242, order O97; no verifier has run.
      'ops.signal_inventory.draft',
      // J198: no release profile; review no accepted review on file
      // supervisor ruling 2026-12-23, owner confirms before main
      'ops.webhook_retention.draft',
      'ops.webhook_retention.manage',
      'ops.webhook_retention.publish',
      'ops.webhook_retention.withdraw',
      // J056/J076/J082, pending registration (ledger BM-242, CTO default 19).
      // Review file: no accepted review on file
      // supervisor ruling 2026-12-23, owner confirms before main
      'platform.performance.database_size_read',
      // J056/J076/J082, pending registration (ledger BM-242, CTO default 19).
      // Review file: no accepted review on file
      // supervisor ruling 2026-12-23, owner confirms before main
      'platform.performance.read',
      // J111 feature catalogue (ledger BM-346): disabled until admitted.
      'platform.feature_catalogue.draft',
      'platform.feature_catalogue.list',
      'platform.feature_catalogue.publish',
      'ops.signals.read',
      // P5-44, ledger BM-242: described, on no release list.
      'platform.country_profile.publish',
      // Operator price list: no release may run it yet (CTO ruling 2026-12-31,
      // owner confirms before main).
      'platform.pricing.school_offer.approve',
      'platform.pricing.school_offer.draft',
      'platform.pricing.version.approve',
      'platform.pricing.version.draft',
      'platform.pricing.version.in_force_read',
      'platform.pricing.version.list',
      // Feature 36 tenant lifecycle rows (J035/J036/J041-J043): described,
      // never enabled by a restricted runtime.
      'platform.tenant.cancel',
      'platform.tenant.delete',
      // Ledger BM-242, order O97; no verifier has run.
      'profile.budget.record',
      'profile.cells.draft',
      'profile.cells.draft_list',
      'profile.cells.publication_list',
      'profile.cells.publish',
      // Ledger BM-242, order O97; no verifier has run.
      'profile.claims.check',
      // Feature 30 FR-052, ledger BM-237; supervisor ruling 2026-12-23, owner
      // confirms before main; merge-receipts/verifier-983-reds-fix.json.
      'profile.claims.tenant_read',
      // Ledger BM-242, order O97; no verifier has run.
      'profile.locale.admit',
      'profile.locale.evidence_submit',
      // Feature 08 FR-013 operator screen lists: no execution definition.
      'profile.operator_choices.cohorts',
      'profile.operator_choices.profiles',
      'profile.operator_choices.schools',
      'provider.callback.receipt.list',
      'provider.callback.receipt.read',
      'provider.callback.reconcile',
      // Ledger BM-242, order O97; no verifier has run.
      'release.cohort.read',
      'release.cohort_membership.draft',
      'release.cohort_membership.draft_list',
      'release.cohort_membership.publish',
      'release.cohort_membership.signed_change_list',
      'release.cohort_membership.version_list',
      'release.control.activate_manifest',
      'release.control.admit_manifest',
      'release.control.emergency_disable',
      'release.control.list_receipts',
      'release.control.rollback_manifest',
      // Ledger BM-242, order O97; no verifier has run.
      'release.manifest.admit',
      'release.manifest.draft',
      // Ledger BM-242, order O97; no verifier has run.
      'release.manifest.read',
      // Ledger BM-242, order O97; no verifier has run.
      'release.manifest.transition',
      // Feature 31 US-31.8, pending registration; supervisor ruling 2026-12-23,
      // owner confirms before main; merge-receipts/verifier-b0101-evidence-reportcards.json.
      'reportcard.release.draft',
      'reportcard.release.outcome_list',
      'reportcard.release.publish',
      'reportcard.release.recipient_list',
      'reportcard.release.run_list',
      // Ledger BM-242, order O97; no verifier has run.
      'saas.cancellation_terms.draft',
      'saas.cancellation_terms.list',
      'saas.cancellation_terms.organizations',
      'saas.cancellation_terms.publish',
      'saas.catalog.offer_approve',
      // Ledger BM-242, order O97; no verifier has run.
      'saas.catalog.offer_draft',
      // Ledger BM-242, order O97; no verifier has run.
      'saas.catalog.offer_list',
      'security.client_event.record',
      'security.release_evidence.record',
      // J203, BM-242: no release identity. Review: no accepted review on file
      // supervisor ruling 2026-12-23, owner confirms before main
      'sync.retained_report.list',
      'sync.retained_report.read',
      // Guard rounds and issue pickers (feature 33): on no release list.
      'security.round.assignment.officer_choices',
      'security.round.assignment.round_choices',
      'security.round.school.read',
      'security.round.school.record',
      // P5-44, ledger BM-242: described, on no release list.
      'settings.country_profile.list',
      // P5-44, ledger BM-242: described, on no release list.
      'settings.country_profile.select',
      // P5-44, ledger BM-242: described, on no release list.
      'settings.country_profile.selection_read',
      // P5-44, ledger BM-242: described, on no release list.
      'settings.country_profile.version_read',
      // P5-44, ledger BM-242: described, on no release list.
      'settings.labels.manage',
      // P5-44, ledger BM-242: described, on no release list.
      'settings.locale.contact_check',
      // P5-44, ledger BM-242: described, on no release list.
      'settings.locale.name_check',
      // J035/J041/J042: owner actions pending registration, not release-enabled.
      // merge-receipts/verifier-owner-claims-ee215018e4.json
      // supervisor ruling 2026-12-23, owner confirms before main
      'tenant.cancellation.read',
      'tenant.domain.claim',
      'tenant.domain.read',
      'tenant.domain.remove',
      'tenant.domain.rotate',
      'tenant.domain.verify',
      'tenant.lifecycle.read',
      'tenant.slug.claim',
      'tenant.slug.confirm',
      'tenant.slug.read',
      'tenant.slug.release',
      // J160-AUTHORITY-DATA: pending registration (ledger BM-242), no verifier
      // has run.
      'tvet.accreditor_vocabulary_draft.create',
      'tvet.accreditor_vocabulary_draft.end',
      'tvet.accreditor_vocabulary_draft.list',
      'tvet.accreditor_vocabulary_draft.publish',
      'tvet.accreditor_vocabulary_version.list',
      'tvet.certification_rule_draft.create',
      'tvet.certification_rule_draft.end',
      'tvet.certification_rule_draft.list',
      'tvet.certification_rule_draft.publish',
      'tvet.certification_rule_programme.list',
      'tvet.certification_rule_version.list',
      'tvet.regulator_authority_draft.create',
      'tvet.regulator_authority_draft.end',
      'tvet.regulator_authority_draft.list',
      'tvet.regulator_authority_draft.publish',
      'tvet.regulator_authority_version.list',
      'university.curriculum_rule_version.list',
    ]);
    for (const entry of retained) {
      expect(
        gate(entry.binding, new Set([entry.catalogue_operation_id])),
      ).toMatchObject({
        allow: false,
        code: 'RELEASE.OPERATION.DISABLED',
      });
    }
    expect(
      supportedOperationList(
        retained,
        new Set(retained.map((e) => e.catalogue_operation_id)),
      ),
    ).toEqual([]);
  });

  it('US-39.3 BP-RELEASE-AC-005: every operation class is catalogued; neighbouring routes grant nothing', () => {
    // Listed and admitted: served.
    expect(gate(VERSION, new Set([VERSION_ID]))).toMatchObject({
      allow: true,
      catalogue_operation_id: VERSION_ID,
    });
    // Unlisted neighbours of listed routes, even with everything admitted: denied.
    const everything = new Set(
      RELEASE_CATALOGUE_ENTRIES.map((e) => e.catalogue_operation_id),
    );
    for (const neighbour of [
      'GET /api/v1/app/version-check/extra',
      'GET /api/v1/health/database',
      'GET /api/v1/sync/conflicts/:table',
      'POST /api/v1/release-control/admissions/:id',
      'GET /api/v1/auth/web-session',
    ]) {
      expect(gate(neighbour, everything)).toMatchObject({
        allow: false,
        reason: 'UNLISTED_BINDING',
        code: 'RELEASE.OPERATION.DISABLED',
      });
    }
    // Unresolvable binding identity fails closed.
    expect(gate(null, everything)).toMatchObject({
      allow: false,
      reason: 'UNLISTED_BINDING',
    });
    // Defective catalogues refuse at startup: duplicate, family-only, wrong artifact, dependency-incomplete.
    const base = RELEASE_CATALOGUE_ENTRIES[0];
    const defects: CatalogueEntry[][] = [
      [
        ...RELEASE_CATALOGUE_ENTRIES,
        { ...base, catalogue_operation_id: 'meta.health.liveness_dup' },
      ],
      RELEASE_CATALOGUE_ENTRIES.map((e) =>
        e === base ? { ...e, binding: 'GET /api/v1/health/*' } : e,
      ),
      RELEASE_CATALOGUE_ENTRIES.map((e) =>
        e === base ? { ...e, artifact_member: 'portal' } : e,
      ),
      RELEASE_CATALOGUE_ENTRIES.map((e) =>
        e === base ? { ...e, dependencies: ['missing.op.id'] } : e,
      ),
    ];
    for (const entries of defects)
      expect(evaluateCatalogueTotality(entries, compiled, ['backend']).ok).toBe(
        false,
      );
  });

  it('US-39.3 BP-BLUEPRINT-0020-R01-AC-001: deleted catalogue mapping rejects admission (operations)', () => {
    for (const binding of [
      'GET /api/v1/health',
      'POST /api/v1/release-control/activations',
      'GET /api/v1/sync/conflicts/:table/:id',
    ]) {
      const entries = RELEASE_CATALOGUE_ENTRIES.filter(
        (e) => e.binding !== binding,
      );
      expect(
        evaluateCatalogueTotality(entries, compiled, ['backend']).findings,
      ).toContainEqual({ defect: 'MISSING_MAPPING', subject: binding });
      expect(
        gate(
          binding,
          new Set(
            RELEASE_CATALOGUE_ENTRIES.map((e) => e.catalogue_operation_id),
          ),
          entries,
        ).allow,
      ).toBe(false);
    }
  });

  it.each([
    'purpose',
    'resource_scope',
    'duty_separation',
    'projection',
  ] as const)(
    'US-39.3 BP-BLUEPRINT-0129-R01-AC-001: entry missing %s is refused and inherits no wildcard',
    (field) => {
      const entries = RELEASE_CATALOGUE_ENTRIES.map((e) =>
        e.binding === VERSION ? ({ ...e, [field]: '' } as CatalogueEntry) : e,
      );
      const broken = entries.find((e) => e.binding === VERSION)!;
      expect(validateCatalogueEntry(broken)).toContainEqual(
        expect.objectContaining({
          defect: 'MISSING_AUTHORIZATION_CONTRACT',
          detail: field,
        }),
      );
      expect(evaluateCatalogueTotality(entries, compiled, ['backend']).ok).toBe(
        false,
      );
      expect(gate(VERSION, new Set([VERSION_ID]), entries)).toMatchObject({
        allow: false,
        reason: 'METADATA_MISSING',
      });
    },
  );

  it('US-39.3 BP-BLUEPRINT-0129-R01-AC-001: entry missing effect-time revalidation is refused', () => {
    const entries = RELEASE_CATALOGUE_ENTRIES.map((e) =>
      e.binding === VERSION ? { ...e, effect_time_revalidation: [] } : e,
    );
    expect(gate(VERSION, new Set([VERSION_ID]), entries)).toMatchObject({
      allow: false,
      reason: 'METADATA_MISSING',
    });
  });

  it('US-39.3 BP-BLUEPRINT-0137-R01-AC-001: tenant-disabled or metadata-missing published operation is denied', () => {
    expect(
      gate(
        VERSION,
        new Set([VERSION_ID]),
        RELEASE_CATALOGUE_ENTRIES,
        new Set([VERSION_ID]),
      ),
    ).toMatchObject({
      allow: false,
      reason: 'TENANT_DISABLED',
    });
    const entries = RELEASE_CATALOGUE_ENTRIES.map((e) =>
      e.binding === VERSION ? { ...e, audit_policy: '' } : e,
    );
    expect(gate(VERSION, new Set([VERSION_ID]), entries)).toMatchObject({
      allow: false,
      reason: 'METADATA_MISSING',
    });
  });

  it('US-39.3 BP-BLUEPRINT-0141-R02-AC-001: public webhook still needs provider authentication, tenant correlation and idempotency', () => {
    const callback = 'POST /api/v1/auth/oauth/callback';
    expect(gate(callback)).toMatchObject({
      allow: false,
      reason: 'NOT_ADMITTED',
    });
    const entries = RELEASE_CATALOGUE_ENTRIES.map((e) =>
      e.binding === callback
        ? { ...e, gates: e.gates.filter((g) => g !== 'tenant-correlation') }
        : e,
    );
    expect(
      gate(callback, new Set(['auth.oauth.provider_callback']), entries),
    ).toMatchObject({ allow: false, reason: 'METADATA_MISSING' });
  });

  it('US-39.3 BP-BLUEPRINT-0247-R01-AC-001: finance parent, route or SDK does not enable invoicing, settlement or a provider operation', () => {
    const parentLabels = new Set([
      'finance',
      'finance.*',
      'finance.invoicing',
      'provider.mpesa',
    ]);
    for (const binding of [
      'POST /api/v1/finance/mpesa/initiate',
      'POST /api/v1/finance/stripe/create-intent',
      'POST /api/v1/internal/stripe/apply-financial-effect',
    ]) {
      expect(gate(binding, parentLabels)).toMatchObject({
        allow: false,
        reason: 'UNLISTED_BINDING',
      });
    }
  });

  it('US-39.3 BP-BLUEPRINT-0321-R01-AC-001: documentation row for an offline timetable is not a supported operation', () => {
    const admitted = new Set(['timetable.offline.view', VERSION_ID]);
    expect(supportedOperationList(RELEASE_CATALOGUE_ENTRIES, admitted)).toEqual(
      [VERSION_ID],
    );
    expect(supportedOperationList(RELEASE_CATALOGUE_ENTRIES, null)).toEqual([]);
  });

  it("US-39.3 BP-BLUEPRINT-0356-R01-AC-001: search, deep link or SDK cannot expose an unsupported country's operation", () => {
    // The profile for this cohort admits nothing country-specific: every path is denied and listed nowhere.
    const admitted = new Set<string>();
    expect(supportedOperationList(RELEASE_CATALOGUE_ENTRIES, admitted)).toEqual(
      [],
    );
    expect(gate('POST /api/v1/finance/mpesa/initiate', admitted).allow).toBe(
      false,
    );
    expect(gate(VERSION, admitted).allow).toBe(false);
  });

  it('US-39.3 legacy generic sync is catalogued yet never served, even if an id were admitted by mistake through a boot rule', () => {
    expect(
      Array.from(
        RELEASE_CATALOGUE_ENTRIES.filter(
          (x) => x.operation_class === 'GENERIC_SYNC',
        ),
      ).length,
    ).toBeGreaterThan(0);
    for (const e of RELEASE_CATALOGUE_ENTRIES.filter(
      (x) => x.operation_class === 'GENERIC_SYNC',
    )) {
      expect(gate(e.binding)).toMatchObject({
        allow: false,
        reason: 'NOT_ADMITTED',
      });
      const asBoot = RELEASE_CATALOGUE_ENTRIES.map((x) =>
        x === e
          ? {
              ...x,
              boot_rule: 'TCB_ONLY' as const,
              boot_route_kind: 'BOOTSTRAP' as const,
            }
          : x,
      );
      expect(gate(e.binding, new Set(), asBoot).allow).toBe(false);
    }
  });

  it('US-39.3 an unreadable admission store answers 503 RELEASE.AUTHORITY.UNAVAILABLE, never an allow', () => {
    expect(gate(VERSION, null)).toMatchObject({
      allow: false,
      code: 'RELEASE.AUTHORITY.UNAVAILABLE',
    });
  });
});
