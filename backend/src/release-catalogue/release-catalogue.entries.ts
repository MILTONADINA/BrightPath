/**
 * BPA-TYPED-OFFLINE (feature 39) - typed catalogue source for the first
 * release set (FR-007, FR-012, US-39.3; ADR-007-A2).
 *
 * Every entry names ONE exact compiled binding (`METHOD /api/v1/<path>`, the
 * same identity `scripts/generate-operation-catalogue.mjs` writes into
 * backend/operation-catalogue.json as `backend:<binding>`). An entry grants
 * nothing by itself: a non-boot operation still needs an activated, validated
 * manifest that admits its exact `catalogue_operation_id`, and every route not
 * listed here is UNMAPPED, which the global ReleaseOperationGuard answers with
 * 404 RELEASE.OPERATION.DISABLED in a release-restricted runtime.
 *
 * `catalogue_operation_id` values are IMMUTABLE: never rename or reuse one;
 * retire an operation by deleting its entry (which denies it) and mint a new id
 * for a changed semantic operation.
 *
 * This file must contain only type imports and literal data: the build check
 * (scripts/check-release-catalogue.mjs) transpiles and evaluates it without
 * the Nest runtime.
 */
import type { CatalogueEntry } from '../common/release-operation-catalogue.helper';

function operatorChoiceRead(
  id: string,
  path: string,
  purpose: string,
  projection: string,
): CatalogueEntry {
  return {
    catalogue_operation_id: id,
    operation_class: 'BUSINESS_HTTP',
    artifact_member: 'backend',
    binding: `GET /api/v1/profile/operator-choices/${path}`,
    client_versions: [],
    requirement_id: id,
    acceptance_ids: [id],
    scope_kind: 'PUBLICATION',
    authentication_class: 'CONTROL_PLANE',
    dependencies: [],
    data_class: 'CONTROL_PLANE',
    effect_class: 'NONE',
    idempotency: 'NONE',
    gates: ['supabase-session', 'operator-roster', 'manifest-admission'],
    audit_policy: 'denial-audited-no-payload',
    signals: ['operation_gate_denied_total'],
    recovery_path: 'repeat the read after session or roster refresh',
    purpose,
    resource_scope: 'platform control-plane list; no learner or money record',
    duty_separation:
      'live roster entry and stored grant of the screen capability',
    projection,
    effect_time_revalidation: ['RELATIONSHIP', 'PROFILE'],
    deny_only: true,
    semantic_digest: `sem.v1:${id}`,
  };
}

/** The only artifact member this backend build can bind (ADR-007-A2). */
export const BACKEND_ARTIFACT_MEMBER = 'backend';

const DENIAL_SIGNAL = 'operation_gate_denied_total';

/**
 * ADR-007 §5/§7 (TRUST-R4): the PUBLICATION baseline stays refused at ENABLED
 * until the bound artifact serves the sign-in, refresh and logout response rule.
 * Owned by register row BP-RELEASE-PRE-PRINCIPAL-RESPONSE-001, a control
 * prerequisite whose parent is BP-RELEASE-TCB-001; `requirement_id` holds one
 * row, so the three pre-principal entries keep BP-RELEASE-TCB-001 there and
 * carry this acceptance id beside the generic one.
 */
const PRE_PRINCIPAL_RESPONSE_ACCEPTANCE =
  'BP-RELEASE-PRE-PRINCIPAL-RESPONSE-AC-001';

// ---------------------------------------------------------------------------
// FINANCE BINDINGS (feature 18 and feature 19)
//
// Every binding these two closed catalogues declare is listed here with its own
// requirement row and that row's acceptance ids from
// docs/product/PRODUCT_REQUIREMENT_REGISTER.csv. Listing is not enabling: each
// binding still needs an activated manifest that admits its exact
// catalogue_operation_id, so the global ReleaseOperationGuard keeps answering
// 404 RELEASE.OPERATION.DISABLED until the finance rows are owner-approved.
// ---------------------------------------------------------------------------

const F18_READ_GATES: readonly string[] = [
  'finance-adjustments-admission',
  'release-applicability',
  'manifest-admission',
];
const F18_WRITE_GATES: readonly string[] = [
  ...F18_READ_GATES,
  'intent-idempotency',
];

const F19_WRITE_GATES: readonly string[] = [
  'supabase-session',
  'release-applicability',
  'release-capability',
  'release-operation-contract',
  'intent-idempotency',
  'manifest-admission',
];

const PROVIDER_WRITE_GATES: readonly string[] = [
  'supabase-session',
  'release-capability',
  'provider-admission',
  'intent-idempotency',
  'manifest-admission',
];
// A provider callback carries no user session: signature, tenant correlation and
// provider-event idempotency replace it, as the auth callback entry declares.
const PROVIDER_CALLBACK_GATES: readonly string[] = [
  'provider-signature',
  'tenant-correlation',
  'provider-admission',
  'intent-idempotency',
  'manifest-admission',
];

/**
 * Acceptance ids exactly as the requirement register records them for the finance
 * rows. Never BP-RELEASE-TCB-001: that row owns the boot/meta catalogue, not
 * finance. An unknown row is an empty list, which the entry validator refuses.
 */
const FINANCE_ACCEPTANCE_BY_REQUIREMENT: Readonly<
  Record<string, readonly string[]>
> = {
  'BP-FIN-MANUAL-SETTLEMENT-001': [
    'BP-FIN-MANUAL-SETTLEMENT-AC-001',
    'BP-BLUEPRINT-0057-R01-AC-001',
    'BP-BLUEPRINT-0247-R02-AC-001',
    'BP-BLUEPRINT-0258-R01-AC-001',
    'BP-BLUEPRINT-0259-R01-AC-001',
    'BP-BLUEPRINT-0344-R01-AC-001',
    'BP-BLUEPRINT-0710-R03-AC-001',
  ],
  'BP-FIN-CORRECTION-001': [
    'BP-FIN-CORRECTION-AC-001',
    'BP-BLUEPRINT-0034-R02-AC-001',
    'BP-BLUEPRINT-0248-R01-AC-001',
    'BP-BLUEPRINT-0256-R02-AC-001',
    'BP-BLUEPRINT-0269-R06-AC-001',
    'BP-BLUEPRINT-0489-R03-AC-001',
  ],
  'BP-FIN-VIEW-001': [
    'BP-FIN-VIEW-AC-001',
    'BP-BLUEPRINT-0249-R02-AC-001',
    'BP-BLUEPRINT-0274-R01-AC-001',
    'BP-BLUEPRINT-0275-R01-AC-001',
    'BP-BLUEPRINT-0476-FRESH012-AC-001',
  ],
  'BP-FIN-EXPORT-001': [
    'BP-FIN-EXPORT-AC-001',
    'BP-BLUEPRINT-0274-R02-AC-001',
    'BP-BLUEPRINT-0275-R02-AC-001',
  ],
  'BP-FINANCE-APPROVAL-POLICY-001': ['BP-FINANCE-APPROVAL-POLICY-AC-001'],
  'BP-FINANCE-DEBT-ACTION-001': ['BP-FINANCE-DEBT-ACTION-AC-001'],
  'BP-FINANCE-PAYMENT-PLAN-001': ['BP-FINANCE-PAYMENT-PLAN-AC-001'],
  'BP-AID-POLICY-001': ['BP-AID-POLICY-AC-001', 'BP-BLUEPRINT-0271-R01-AC-001'],
  'BP-AID-APPLICATION-001': [
    'BP-AID-APPLICATION-AC-001',
    'BP-BLUEPRINT-0272-R01-AC-001',
  ],
  'BP-AID-DECISION-001': [
    'BP-AID-DECISION-AC-001',
    'BP-BLUEPRINT-0272-R02-AC-001',
  ],
  'BP-AID-CREDIT-001': ['BP-AID-CREDIT-AC-001', 'BP-BLUEPRINT-0273-R01-AC-001'],
  'BP-AID-APPEAL-001': ['BP-AID-APPEAL-AC-001', 'BP-BLUEPRINT-0272-R03-AC-001'],
  'BP-FEE-ITEM-001': [
    'BP-FEE-ITEM-AC-001',
    'BP-BLUEPRINT-0250-R01-AC-001',
    'BP-BLUEPRINT-0251-R01-AC-001',
  ],
  'BP-FEE-POLICY-DRAFT-001': ['BP-FEE-POLICY-DRAFT-AC-001'],
  'BP-FEE-POLICY-PUBLISH-001': ['BP-FEE-POLICY-PUBLISH-AC-001'],
  'BP-INVOICE-ISSUE-001': [
    'BP-INVOICE-ISSUE-AC-001',
    'BP-BLUEPRINT-0202-R01-AC-001',
    'BP-BLUEPRINT-0251-R02-AC-001',
    'BP-BLUEPRINT-0252-R01-AC-001',
    'BP-BLUEPRINT-0253-R01-AC-001',
    'BP-BLUEPRINT-0254-R01-AC-001',
    'BP-BLUEPRINT-0255-R01-AC-001',
    'BP-BLUEPRINT-0476-R01-AC-001',
  ],
  'BP-PAYMENT-ALLOCATE-001': [
    'BP-PAYMENT-ALLOCATE-AC-001',
    'BP-BLUEPRINT-0058-R04-AC-001',
    'BP-BLUEPRINT-0259-R02-AC-001',
    'BP-BLUEPRINT-0261-R02-AC-001',
    'BP-BLUEPRINT-0265-R01-AC-001',
    'BP-BLUEPRINT-0268-R01-AC-001',
    'BP-BLUEPRINT-0476-R03-AC-001',
  ],
  'BP-INVOICE-CREDIT-001': [
    'BP-INVOICE-CREDIT-AC-001',
    'BP-BLUEPRINT-0256-R01-AC-001',
    'BP-BLUEPRINT-0269-R04-AC-001',
  ],
  'BP-INVOICE-WAIVER-001': ['BP-INVOICE-WAIVER-AC-001'],
  'BP-PAYMENT-INITIATE-001': [
    'BP-PAYMENT-INITIATE-AC-001',
    'BP-BLUEPRINT-0058-R01-AC-001',
    'BP-BLUEPRINT-0261-R01-AC-001',
    'BP-BLUEPRINT-0262-R01-AC-001',
    'BP-BLUEPRINT-0263-R01-AC-001',
    'BP-BLUEPRINT-0273-R02-AC-001',
    'BP-BLUEPRINT-0319-R01-AC-001',
    'BP-BLUEPRINT-0449-R01-AC-001',
    'BP-BLUEPRINT-0476-R02-AC-001',
    'BP-BLUEPRINT-0710-R01-AC-001',
    'BP-BLUEPRINT-0450-FRESH010-AC-001',
  ],
  'BP-PAYMENT-RECONCILE-001': [
    'BP-PAYMENT-RECONCILE-AC-001',
    'BP-BLUEPRINT-0058-R03-AC-001',
    'BP-BLUEPRINT-0202-R02-AC-001',
    'BP-BLUEPRINT-0263-R02-AC-001',
    'BP-BLUEPRINT-0264-R02-AC-001',
    'BP-BLUEPRINT-0266-R02-AC-001',
    'BP-BLUEPRINT-0319-R02-AC-001',
    'BP-BLUEPRINT-0320-R02-AC-001',
    'BP-BLUEPRINT-0344-R03-AC-001',
    'BP-BLUEPRINT-0412-R02-AC-001',
    'BP-BLUEPRINT-0449-R03-AC-001',
    'BP-BLUEPRINT-0477-AC-001',
    'BP-BLUEPRINT-0710-R02-AC-001',
  ],
  'BP-PAYMENT-REVERSAL-001': [
    'BP-PAYMENT-REVERSAL-AC-001',
    'BP-BLUEPRINT-0269-R02-AC-001',
  ],
  'BP-PAYMENT-DISPUTE-001': [
    'BP-PAYMENT-DISPUTE-AC-001',
    'BP-BLUEPRINT-0269-R03-AC-001',
    'BP-BLUEPRINT-0476-R05-AC-001',
  ],
  'BP-PAYMENT-REFUND-001': [
    'BP-PAYMENT-REFUND-AC-001',
    'BP-BLUEPRINT-0058-R05-AC-001',
    'BP-BLUEPRINT-0269-R01-AC-001',
    'BP-BLUEPRINT-0450-AC-001',
    'BP-BLUEPRINT-0476-R04-AC-001',
  ],
  'BP-FINANCE-DUE-POLICY-001': ['BP-FINANCE-DUE-POLICY-AC-001'],
  'BP-PAYMENT-CALLBACK-001': [
    'BP-PAYMENT-CALLBACK-AC-001',
    'BP-BLUEPRINT-0058-R02-AC-001',
    'BP-BLUEPRINT-0141-R01-AC-001',
    'BP-BLUEPRINT-0264-R01-AC-001',
    'BP-BLUEPRINT-0344-R02-AC-001',
    'BP-BLUEPRINT-0411-AC-001',
    'BP-BLUEPRINT-0412-R01-AC-001',
    'BP-BLUEPRINT-0449-R02-AC-001',
  ],
};

interface FinanceOperationSpec {
  readonly id: string;
  readonly binding: string;
  readonly requirement: string;
  readonly effect: 'NONE' | 'ZERO_OR_ONE';
  readonly gates: readonly string[];
  readonly purpose: string;
  readonly resourceScope: string;
  readonly dutySeparation: string;
  readonly projection: string;
  readonly recovery: string;
  readonly signal: string;
  readonly dependencies?: readonly string[];
  readonly revalidation?: CatalogueEntry['effect_time_revalidation'];
  /** POST /payments/providers/:operationId/callbacks: provider-authenticated. */
  readonly providerCallback?: boolean;
}

/**
 * One finance BUSINESS_HTTP entry, or the provider-callback entry whose boot rule
 * is provider authentication. Nothing here enables the binding.
 */
function financeOperation(spec: FinanceOperationSpec): CatalogueEntry {
  return {
    catalogue_operation_id: spec.id,
    operation_class:
      spec.providerCallback === true ? 'PROVIDER_CALLBACK' : 'BUSINESS_HTTP',
    artifact_member: BACKEND_ARTIFACT_MEMBER,
    binding: spec.binding,
    client_versions: [],
    requirement_id: spec.requirement,
    acceptance_ids: FINANCE_ACCEPTANCE_BY_REQUIREMENT[spec.requirement] ?? [],
    scope_kind: 'TENANT_SCHOOL_RESOURCE',
    authentication_class:
      spec.providerCallback === true ? 'PROVIDER_CALLBACK' : 'USER',
    dependencies: spec.dependencies ?? [],
    data_class: 'TENANT_FINANCIAL_RECORD',
    effect_class: spec.effect,
    idempotency: spec.effect === 'NONE' ? 'NONE' : 'INTENT_ID',
    gates: spec.gates,
    audit_policy: 'denial-audited-no-payload',
    signals: [DENIAL_SIGNAL, spec.signal],
    recovery_path: spec.recovery,
    purpose: spec.purpose,
    resource_scope: spec.resourceScope,
    duty_separation: spec.dutySeparation,
    projection: spec.projection,
    effect_time_revalidation: spec.revalidation ?? ['ENTITLEMENT', 'PROFILE'],
    ...(spec.providerCallback === true
      ? {
          boot_route_kind: 'CALLBACK' as const,
          boot_rule: 'PROVIDER_AUTHENTICATED' as const,
        }
      : {}),
    semantic_digest: `sem.v1:${spec.id}`,
  };
}

// ---------------------------------------------------------------------------
// ACADEMIC PUBLICATION STAFF READ-BACKS (feature 01, list A rows 30-35)
//
// INV-AUTHZ-046: the staff reads of the grade lifecycle are supporting reads of
// a write duty. `publication.grade.published.read` returns the projection the
// publish duty published (module operation
// `academic-publication.grade.published.read`); `publication.grade.history.read`
// returns the versions the approve, correct and withdraw duties append (module
// operation `academic-publication.grade.history.read`);
// `publication.grade.draft.cohort.read` returns the roster the draft duty
// accepts and the newest version per listed learner (module operation
// `academic-publication.grade.draft.cohort.read`). The module operation ids
// carry a hyphen, which validateCatalogueEntry's id pattern refuses, so the
// catalogue id is the dotted release id of the same operation, never a second
// semantic operation. The role-grant map in auth/role-grants/role-grant-module-adapters.ts admits a live
// grant of publish for the first read, of approve, correct OR withdraw for the
// second, and of draft for the third (and for the drafter's own assessment
// list, FR-023; it admits no other duty's read). Listing is not enabling: each
// binding is served only when the active manifest admits its exact operation id,
// and a route not listed here stays UNMAPPED and answers 404
// RELEASE.OPERATION.DISABLED in a release-restricted runtime.
// ---------------------------------------------------------------------------

const F01_READ_GATES: readonly string[] = [
  'supabase-session',
  'release-applicability',
  'release-capability',
  'read-only',
  'tenant-school-predicate',
  'manifest-admission',
];

interface AcademicPublicationReadSpec {
  /** The module's own op id (common/capabilities/academic-publication.capabilities). */
  readonly id: string;
  readonly binding: string;
  /** The register row of the duty that produces what this read returns. */
  readonly requirement: string;
  /** That row's acceptance ids, exactly as docs/product/PRODUCT_REQUIREMENT_REGISTER.csv records them. */
  readonly acceptanceIds: readonly string[];
  readonly purpose: string;
  readonly resourceScope: string;
  readonly dutySeparation: string;
  readonly projection: string;
}

/**
 * One ACADEMIC_PUBLICATION BUSINESS_HTTP read-back. Read-only, tenant and leaf
 * school bound; it can never write, and it returns no rank, ability or risk field.
 */
function academicPublicationRead(
  spec: AcademicPublicationReadSpec,
): CatalogueEntry {
  return {
    catalogue_operation_id: spec.id,
    operation_class: 'BUSINESS_HTTP',
    artifact_member: BACKEND_ARTIFACT_MEMBER,
    binding: spec.binding,
    client_versions: [],
    requirement_id: spec.requirement,
    acceptance_ids: spec.acceptanceIds,
    scope_kind: 'TENANT_SCHOOL_RESOURCE',
    authentication_class: 'USER',
    dependencies: [],
    data_class: 'TENANT_ACADEMIC_RECORD',
    effect_class: 'NONE',
    idempotency: 'NONE',
    gates: F01_READ_GATES,
    audit_policy: 'denial-audited-no-payload',
    signals: [DENIAL_SIGNAL],
    recovery_path: 'stateless read; no effect to replay',
    purpose: spec.purpose,
    resource_scope: spec.resourceScope,
    duty_separation: spec.dutySeparation,
    projection: spec.projection,
    effect_time_revalidation: ['ENTITLEMENT', 'RELATIONSHIP', 'PROFILE'],
    semantic_digest: `sem.v1:${spec.id}`,
  };
}

/** Row 55 is independently admitted, never an alias of learner onboarding. */
function enrolmentBatchEntry(
  id: string,
  binding: string,
  effect: CatalogueEntry['effect_class'],
  bound?: number,
): CatalogueEntry {
  return {
    catalogue_operation_id: id,
    operation_class: 'BUSINESS_HTTP',
    artifact_member: BACKEND_ARTIFACT_MEMBER,
    binding,
    client_versions: [],
    requirement_id: 'BP-ENROLMENT-BATCH-001',
    acceptance_ids: ['BP-ENROLMENT-BATCH-AC-001'],
    scope_kind: 'TENANT_SCHOOL_RESOURCE',
    authentication_class: 'USER',
    dependencies: [],
    data_class: 'TENANT_ACADEMIC_RECORD',
    effect_class: effect,
    ...(bound === undefined ? {} : { effect_bound: bound }),
    idempotency: effect === 'NONE' ? 'NONE' : 'INTENT_ID',
    gates: [
      'supabase-session',
      'school-capability',
      'tenant-school-predicate',
      'manifest-admission',
      ...(effect === 'NONE' ? [] : ['intent-idempotency']),
    ],
    audit_policy: 'denial-audited-no-payload',
    signals: [DENIAL_SIGNAL],
    recovery_path:
      'resume the same intent and persisted operation; terminal items are never reapplied; indeterminate items require reconciliation',
    purpose:
      'validate, commit or inspect a bounded batch of existing-learner memberships',
    resource_scope:
      'one batch at one tenant and granted leaf school, at most 1500 existing learners in one period and cohort',
    duty_separation:
      'BP-ENROLMENT-BATCH-001 is independent of BP-LEARNER-ONBOARD-BATCH-001; no learner creation',
    projection:
      'batch counters or at most 100 item outcomes, membership ids, policy versions and typed reasons',
    effect_time_revalidation: ['ENTITLEMENT', 'RELATIONSHIP', 'PROFILE'],
    semantic_digest: `sem.v1:${id}`,
  };
}

/**
 * Versioned timetable (BP-TIMETABLE-*, BP-BLUEPRINT-0514|0515|0516). One entry
 * per controller binding; the requirement is the one the controller's capability
 * maps to (TIMETABLE_CATALOGUE_OPERATION_ID). Acceptance ids are copied from
 * docs/product/PRODUCT_REQUIREMENT_REGISTER.csv. release-catalogue-timetable-versions.spec.ts
 * reads each binding from the controller and fails on any drift.
 */
const TIMETABLE_DRAFT_ACCEPTANCE: readonly string[] = [
  'BP-TIMETABLE-DRAFT-AC-001',
  'BP-BLUEPRINT-0173-R02-AC-001',
  'BP-BLUEPRINT-0513-R01-AC-001',
];
const TIMETABLE_PUBLISH_ACCEPTANCE: readonly string[] = [
  'BP-TIMETABLE-PUBLISH-AC-001',
  'BP-BLUEPRINT-0173-R03-AC-001',
  'BP-BLUEPRINT-0513-R02-AC-001',
];
const TIMETABLE_VIEW_ACCEPTANCE: readonly string[] = [
  'BP-TIMETABLE-VIEW-AC-001',
  'BP-BLUEPRINT-0322-R01-AC-001',
  'BP-BLUEPRINT-0513-R03-AC-001',
];
const TIMETABLE_WITHDRAW_ACCEPTANCE: readonly string[] = [
  'BP-TIMETABLE-WITHDRAW-AC-001',
  'BP-BLUEPRINT-0173-R04-AC-001',
  'BP-BLUEPRINT-0513-R04-AC-001',
];

interface TimetableVersionSpec {
  id: string;
  binding: string;
  requirement_id: string;
  acceptance_ids: readonly string[];
  effect: CatalogueEntry['effect_class'];
  bound?: number;
  throttled?: boolean;
  purpose: string;
  resource_scope: string;
  duty_separation: string;
  projection: string;
  recovery_path: string;
}

function timetableVersionEntry(spec: TimetableVersionSpec): CatalogueEntry {
  const intent = spec.effect !== 'NONE';
  return {
    catalogue_operation_id: spec.id,
    operation_class: 'BUSINESS_HTTP',
    artifact_member: BACKEND_ARTIFACT_MEMBER,
    binding: spec.binding,
    client_versions: [],
    requirement_id: spec.requirement_id,
    acceptance_ids: spec.acceptance_ids,
    scope_kind: 'TENANT_SCHOOL_RESOURCE',
    authentication_class: 'USER',
    dependencies: [],
    data_class: 'TENANT_ACADEMIC_RECORD',
    effect_class: spec.effect,
    ...(spec.bound === undefined ? {} : { effect_bound: spec.bound }),
    idempotency: intent ? 'INTENT_ID' : 'NONE',
    gates: [
      'supabase-session',
      'school-role-scope',
      'timetable-capability',
      'tenant-school-predicate',
      'manifest-admission',
      ...(intent ? ['intent-idempotency'] : []),
      ...(spec.throttled ? ['timetable-mutation-throttle'] : []),
    ],
    audit_policy: 'denial-audited-no-payload',
    signals: [DENIAL_SIGNAL],
    recovery_path: spec.recovery_path,
    purpose: spec.purpose,
    resource_scope: spec.resource_scope,
    duty_separation: spec.duty_separation,
    projection: spec.projection,
    effect_time_revalidation: ['ENTITLEMENT', 'RELATIONSHIP', 'PROFILE'],
    semantic_digest: `sem.v1:${spec.id}`,
  };
}

/*
 * Wiring wave a1: a literal copy of fragments/wave-a1.entries.ts, because the
 * catalogue check evaluates this file without imports. The wiring spec holds
 * the two equal.
 */
type WaveA1Kind = 'draft' | 'publish' | 'list';

interface WaveA1Record {
  data_class: string;
  requirement_id: string;
  acceptance_ids: readonly string[];
  /** The record in words, for `purpose`. */
  subject: string;
  /** Who may draft, for `duty_separation`. */
  drafting: string;
  /** What a publication adds to the separation of drafter and publisher. */
  publishing: string;
}

const WAVE_A1_SCHOOL_RECORD = {
  requirement_id: 'SR-001',
  acceptance_ids: ['SR-AC2', 'SR-AC4', 'SR-AC5'],
};

const WAVE_A1_LEARNER_RECORD = {
  data_class: 'TENANT_LEARNER_RECORD',
  requirement_id: 'FR-011',
  acceptance_ids: ['LR-AC-1', 'LR-AC-3', 'LR-AC-4'],
  publishing: 'a second, school-named approver',
};

const WAVE_A1_DEPARTMENT: WaveA1Record = {
  ...WAVE_A1_SCHOOL_RECORD,
  data_class: 'TENANT_RECORD',
  subject: 'department membership',
  drafting: 'the department.manage grant of that school',
  publishing:
    'a school-named approver who is neither drafter nor the staff member',
};

const WAVE_A1_SUBJECT: WaveA1Record = {
  ...WAVE_A1_SCHOOL_RECORD,
  data_class: 'TENANT_RECORD',
  subject: 'staff subject assignment',
  drafting:
    'the staffing.subject_assignment.version.draft grant of that school',
  publishing:
    'a school-named approver who is neither drafter nor the staff member',
};

const WAVE_A1_MILESTONE: WaveA1Record = {
  ...WAVE_A1_SCHOOL_RECORD,
  data_class: 'TENANT_ACADEMIC_RECORD',
  subject: 'developmental milestone definition',
  drafting:
    'the institution.milestone_definition.version.draft grant of that school',
  publishing: 'a school-named approver who is not the drafter',
};

function waveA1Entry(
  id: string,
  binding: string,
  kind: WaveA1Kind,
  record: WaveA1Record,
): CatalogueEntry {
  const writes = kind !== 'list';
  return {
    catalogue_operation_id: id,
    operation_class: 'BUSINESS_HTTP',
    artifact_member: BACKEND_ARTIFACT_MEMBER,
    binding,
    client_versions: [],
    requirement_id: record.requirement_id,
    acceptance_ids: record.acceptance_ids,
    scope_kind: writes ? 'TENANT_SCHOOL_RESOURCE' : 'TENANT_SCHOOL',
    authentication_class: 'USER',
    dependencies: [],
    data_class: record.data_class,
    effect_class: writes ? 'ZERO_OR_ONE' : 'NONE',
    idempotency: writes ? 'INTENT_ID' : 'NONE',
    gates: [
      'supabase-session',
      'tenant-school-predicate',
      {
        draft: 'drafting-capability',
        publish: 'school-named-approver',
        list: 'drafting-or-approver-scope',
      }[kind],
      'manifest-admission',
      ...(writes ? ['intent-idempotency'] : []),
    ],
    audit_policy: writes
      ? 'atomic-record-version-and-audit'
      : 'denial-audited-no-payload',
    signals: [DENIAL_SIGNAL],
    recovery_path: writes
      ? 'replay the same intent; correct by a new version, never rewrite history'
      : 'repeat the read',
    purpose: {
      draft: `draft one immutable version of a ${record.subject}`,
      publish: `publish one drafted ${record.subject} version`,
      list: `list ${record.subject} versions of one school`,
    }[kind],
    resource_scope:
      'the tenant of the verified principal and one school leaf of it',
    duty_separation: {
      draft: record.drafting,
      publish: record.publishing,
      list: 'drafters and named approvers of that school only',
    }[kind],
    projection: writes
      ? 'the one version written and its publication facts'
      : 'at most 100 versions with their publication facts',
    effect_time_revalidation: ['RELATIONSHIP', 'PROFILE'],
    semantic_digest: `sem.v1:${id}`,
  };
}

/** The three routes of one governed school record family. */
function waveA1SchoolRecord(
  id: string,
  path: string,
  record: WaveA1Record,
): CatalogueEntry[] {
  return [
    waveA1Entry(`${id}.draft`, `POST ${path}`, 'draft', record),
    waveA1Entry(
      `${id}.publish`,
      `POST ${path}/:versionId/publication`,
      'publish',
      record,
    ),
    waveA1Entry(`${id}.list`, `GET ${path}`, 'list', record),
  ];
}

const WAVE_A1_CATALOGUE_ENTRIES: readonly CatalogueEntry[] = [
  // SR-011, FR-020: no register row; the act's own id (PENDING_REGISTRATION).
  {
    catalogue_operation_id: 'school.record_choices.read',
    operation_class: 'BUSINESS_HTTP',
    artifact_member: 'backend',
    binding: 'GET /api/v1/school-records/choices',
    client_versions: [],
    requirement_id: 'school.record_choices.read',
    acceptance_ids: ['school.record_choices.read'],
    scope_kind: 'TENANT_SCHOOL',
    authentication_class: 'USER',
    dependencies: [],
    data_class: 'TENANT_RECORD',
    effect_class: 'NONE',
    idempotency: 'NONE',
    gates: [
      'supabase-session',
      'tenant-school-predicate',
      'drafting-or-approver-scope',
      'manifest-admission',
    ],
    audit_policy: 'denial-audited-no-payload',
    signals: ['operation_gate_denied_total'],
    recovery_path: 'repeat the read',
    purpose: 'list the people and names a school record screen may choose',
    resource_scope:
      'the tenant of the verified principal and the school the session acts in',
    duty_separation: 'drafters and named approvers of that school only',
    projection: 'at most 100 rows of id, display name and position',
    effect_time_revalidation: ['RELATIONSHIP', 'PROFILE'],
    semantic_digest: 'sem.v1:school.record_choices.read',
  },
  ...waveA1SchoolRecord(
    'staffing.department_membership.version',
    '/api/v1/staffing/schools/:organizationId/department-memberships/versions',
    WAVE_A1_DEPARTMENT,
  ),
  ...waveA1SchoolRecord(
    'staffing.subject_assignment.version',
    '/api/v1/staffing/schools/:organizationId/subject-assignments/versions',
    WAVE_A1_SUBJECT,
  ),
  ...waveA1SchoolRecord(
    'institution.milestone_definition.version',
    '/api/v1/institution/schools/:organizationId/pre-primary/milestone-definitions/versions',
    WAVE_A1_MILESTONE,
  ),
  waveA1Entry(
    'learner.achievement_record.version.draft',
    'POST /api/v1/learner-records/student-achievement/versions',
    'draft',
    {
      ...WAVE_A1_LEARNER_RECORD,
      subject: 'learner achievement entry',
      drafting: 'the activity.result.record capability at that school',
    },
  ),
  waveA1Entry(
    'learner.certificate_record.version.draft',
    'POST /api/v1/learner-records/student-certificate/versions',
    'draft',
    {
      ...WAVE_A1_LEARNER_RECORD,
      subject: 'school certificate statement',
      drafting:
        'the learner.certificate_record.version.draft grant of that school',
    },
  ),
  waveA1Entry(
    'learner.team_membership_record.version.draft',
    'POST /api/v1/learner-records/sports-team-membership/versions',
    'draft',
    {
      ...WAVE_A1_LEARNER_RECORD,
      subject: 'sports team membership',
      drafting: 'the activity.participation.record capability at that school',
    },
  ),
  waveA1Entry(
    'learner.record.version.publish',
    'POST /api/v1/learner-records/:family/versions/:versionId/publication',
    'publish',
    {
      ...WAVE_A1_LEARNER_RECORD,
      subject: 'learner record',
      drafting: 'the family drafting capability',
    },
  ),
  waveA1Entry(
    'learner.record.version.list',
    'GET /api/v1/learner-records/:family/versions',
    'list',
    {
      ...WAVE_A1_LEARNER_RECORD,
      subject: 'learner record',
      drafting: 'the family drafting capability',
    },
  ),
];

/**
 * Wave c2 boarding and staff assignments: one entry per new route. Being listed
 * admits nothing; an operation stays refused until a signed manifest admits it.
 */
type WaveC2Area =
  'welfare_assignments' | 'placement_assignments' | 'hr_assignments';

const WAVE_C2_AREAS: Record<
  WaveC2Area,
  {
    domain: string;
    root: string;
    requirement: string;
    acceptance: string;
    subject: string;
  }
> = {
  welfare_assignments: {
    domain: 'boarding',
    root: '/api/v1/boarding/schools/:schoolId/welfare-assignments',
    requirement: 'BP-BOARDING-WELFARE-001',
    acceptance: 'BP-BOARDING-WELFARE-AC-001',
    subject: 'boarding welfare assignment',
  },
  placement_assignments: {
    domain: 'boarding',
    root: '/api/v1/boarding/schools/:schoolId/placement-assignments',
    requirement: 'BP-BOARDING-PLACE-001',
    acceptance: 'BP-BOARDING-PLACE-AC-001',
    subject: 'boarding placement assignment',
  },
  hr_assignments: {
    domain: 'staff',
    root: '/api/v1/staff/schools/:schoolId/hr-assignments',
    requirement: 'BP-EMPLOYMENT-TERMS-001',
    acceptance: 'BP-EMPLOYMENT-TERMS-AC-001',
    subject: 'staff assignment',
  },
};

/** Both routes of an area ask the school-named approver. */
function waveC2Entries(): CatalogueEntry[] {
  return (Object.keys(WAVE_C2_AREAS) as WaveC2Area[]).flatMap((area) => {
    const spec = WAVE_C2_AREAS[area];
    return [
      ['decide', 'POST', '/decisions'],
      ['history', 'GET', ''],
    ].map(([name, method, suffix]): CatalogueEntry => {
      const write = method === 'POST';
      const id = `${spec.domain}.${area}.${name}`;
      return {
        catalogue_operation_id: id,
        operation_class: 'BUSINESS_HTTP',
        artifact_member: 'backend',
        binding: `${method} ${spec.root}${suffix}`,
        client_versions: [],
        requirement_id: spec.requirement,
        acceptance_ids: [spec.acceptance],
        scope_kind: 'TENANT_SCHOOL_RESOURCE',
        authentication_class: 'USER',
        dependencies: [],
        data_class: 'TENANT_RECORD',
        effect_class: write ? 'ZERO_OR_ONE' : 'NONE',
        idempotency: write ? 'INTENT_ID' : 'NONE',
        gates: [
          'supabase-session',
          'school-named-approver',
          'tenant-school-predicate',
          'manifest-admission',
          ...(write ? ['intent-idempotency'] : []),
        ],
        audit_policy: 'denial-audited-no-payload',
        signals: ['release_operation_denied_total'],
        recovery_path: write
          ? 'replay the same intent id; a changed request conflicts and writes nothing'
          : 'repeat the read',
        purpose: `${name}: ${spec.subject}`,
        resource_scope: `one ${spec.subject} of the caller's tenant and leaf school`,
        duty_separation: write
          ? 'a school-named approver; nobody approves their own item'
          : 'read-only; a school-named approver',
        projection: 'the declared response view only',
        effect_time_revalidation: ['ENTITLEMENT', 'RELATIONSHIP', 'PROFILE'],
        semantic_digest: `sem.v1:${id}`,
      };
    });
  });
}

// Literal copy of fragments/wave-a2.entries.ts (the build check refuses a
// runtime import here); its spec holds the two equal.
/** Wiring wave a2. Listing is not admission: nothing below is enabled. */
const WAVE_A2_ACCEPTANCE: Readonly<Record<string, readonly string[]>> = {
  'BP-STRUCTURE-FACULTIES-001': ['BP-STRUCTURE-FACULTIES-AC-001'],
  'BP-STRUCTURE-DEPARTMENTS-001': ['BP-STRUCTURE-DEPARTMENTS-AC-001'],
  'BP-STRUCTURE-FACULTYCREATE-001': ['BP-STRUCTURE-FACULTYCREATE-AC-001'],
  'BP-STRUCTURE-FACULTYRENAME-001': ['BP-STRUCTURE-FACULTYRENAME-AC-001'],
  'BP-STRUCTURE-DEPTCREATE-001': ['BP-STRUCTURE-DEPTCREATE-AC-001'],
  'BP-STRUCTURE-DEPTRENAME-001': ['BP-STRUCTURE-DEPTRENAME-AC-001'],
  'BP-STRUCTURE-DEPTEND-001': ['BP-STRUCTURE-DEPTEND-AC-001'],
  'BP-TERTIARY-PROGRAMME-VERSION-001': ['BP-TERTIARY-PROGRAMME-VERSION-AC-001'],
  'BP-BLUEPRINT-0669-001': ['BP-BLUEPRINT-0669-AC-001'],
  'BP-UNIVERSITY-COURSE-LIST-001': ['BP-UNIVERSITY-COURSE-LIST-AC-001'],
  'BP-UNIVERSITY-COURSE-DRAFTLIST-001': [
    'BP-UNIVERSITY-COURSE-DRAFTLIST-AC-001',
  ],
  'BP-UNIVERSITY-COURSE-DEPARTMENT-001': [
    'BP-UNIVERSITY-COURSE-DEPARTMENT-AC-001',
  ],
  'BP-UNIVERSITY-COURSE-DRAFT-001': ['BP-UNIVERSITY-COURSE-DRAFT-AC-001'],
  'BP-UNIVERSITY-COURSE-DISCARD-001': ['BP-UNIVERSITY-COURSE-DISCARD-AC-001'],
  'BP-UNIVERSITY-COURSE-EDIT-001': ['BP-UNIVERSITY-COURSE-EDIT-AC-001'],
  'BP-UNIVERSITY-COURSE-PUBLISH-001': ['BP-UNIVERSITY-COURSE-PUBLISH-AC-001'],
  'BP-UNIVERSITY-COURSE-RETIRE-001': ['BP-UNIVERSITY-COURSE-RETIRE-AC-001'],
};

/** Who may reach the operation: decides scope, data class and gates. */
type WaveA2Family = 'PLATFORM' | 'HOLD' | 'SCHOOL';

interface WaveA2Operation {
  id: string;
  binding: string;
  requirement: string;
  family: WaveA2Family;
  write: boolean;
  after?: string;
  data: string;
  purpose: string;
  duty: string;
  view: string;
}

const WAVE_A2_GATES: Readonly<Record<WaveA2Family, readonly string[]>> = {
  PLATFORM: [
    'locale-policy-admission',
    'supabase-session',
    'live-platform-grant',
  ],
  HOLD: [
    'locale-policy-admission',
    'supabase-session',
    'locale-policy-capability',
    'tenant-school-predicate',
  ],
  SCHOOL: ['supabase-session', 'tenant-school-predicate'],
};

const WAVE_A2_REACH: Readonly<Record<WaveA2Family, string>> = {
  PLATFORM:
    'platform catalogue records of this deployment; no tenant or school is selected',
  HOLD: 'records of one leaf school the caller capability covers, inside the session tenant',
  SCHOOL:
    'records of one leaf school inside the session tenant; the server checks the school',
};

function planEntitlementEntries(): CatalogueEntry[] {
  const operations = [
    ['list', 'GET', '', 'list drafts and publications by cursor'],
    [
      'choices',
      'GET',
      '/choices',
      'list active tiers or feature keys for drafting',
    ],
    ['read', 'GET', '/:id', 'read one draft and publication'],
    ['draft', 'POST', '', 'draft a plan feature under approved pricing'],
    [
      'publish',
      'POST',
      '/:id/publish',
      'publish a separately drafted plan feature',
    ],
  ] as const;
  return operations.map(([action, method, path, purpose]): CatalogueEntry => {
    const id = `platform.plan_entitlements.${action}`;
    const write = method === 'POST';
    return {
      catalogue_operation_id: id,
      operation_class: 'BUSINESS_HTTP',
      artifact_member: BACKEND_ARTIFACT_MEMBER,
      binding: `${method} /api/v1/platform/plan-entitlements${path}`,
      client_versions: [],
      requirement_id: id,
      acceptance_ids: [id],
      scope_kind: 'PUBLICATION',
      authentication_class: 'CONTROL_PLANE',
      dependencies: [],
      data_class: 'PLAN_ENTITLEMENT_VERSION',
      effect_class: write ? 'ZERO_OR_ONE' : 'NONE',
      idempotency: write ? 'INTENT_ID' : 'NONE',
      gates: [
        'supabase-session',
        'live-platform-grant',
        ...(write ? ['aal2'] : []),
        'manifest-admission',
      ],
      audit_policy: write
        ? 'immutable-draft-or-publication-fact'
        : 'denial-audited-no-payload',
      signals: [DENIAL_SIGNAL],
      recovery_path: write
        ? 'retry the same actor and intent'
        : 'repeat the read',
      purpose,
      resource_scope:
        'deployment catalogue only; no tenant activation or school data',
      duty_separation:
        'a different live platform operator must publish the draft',
      projection:
        'feature version, approval and pricing provenance; no intent keys',
      effect_time_revalidation: ['ENTITLEMENT', 'RELATIONSHIP', 'PROFILE'],
      semantic_digest: `sem.v1:${id}`,
    };
  });
}

function featureCatalogueEntries(): CatalogueEntry[] {
  const operations = [
    ['list', 'GET', '', 'list feature versions by cursor'],
    ['draft', 'POST', '', 'draft a plan feature or its retirement'],
    [
      'publish',
      'POST',
      '/:id/publications',
      'publish a feature another operator drafted',
    ],
  ] as const;
  return operations.map(([action, method, path, purpose]): CatalogueEntry => {
    const id = `platform.feature_catalogue.${action}`;
    const write = method === 'POST';
    return {
      catalogue_operation_id: id,
      operation_class: 'BUSINESS_HTTP',
      artifact_member: BACKEND_ARTIFACT_MEMBER,
      binding: `${method} /api/v1/platform/feature-catalogue${path}`,
      client_versions: [],
      requirement_id: id,
      acceptance_ids: [id],
      scope_kind: 'PUBLICATION',
      authentication_class: 'CONTROL_PLANE',
      dependencies: [],
      data_class: 'PLAN_FEATURE_VERSION',
      effect_class: write ? 'ZERO_OR_ONE' : 'NONE',
      idempotency: write ? 'INTENT_ID' : 'NONE',
      gates: [
        'supabase-session',
        'signed-roster-duty',
        'live-platform-grant',
        ...(write ? ['step-up'] : []),
        'manifest-admission',
      ],
      audit_policy: write
        ? 'immutable-draft-or-publication-fact'
        : 'denial-audited-no-payload',
      signals: [DENIAL_SIGNAL],
      recovery_path: write
        ? 'retry the same actor and intent'
        : 'repeat the read',
      purpose,
      resource_scope: 'deployment catalogue only; no tenant or school data',
      duty_separation: 'a different live platform operator must publish',
      projection: 'feature version and publication provenance; no intent keys',
      effect_time_revalidation: ['ENTITLEMENT', 'RELATIONSHIP', 'PROFILE'],
      // No release may run it yet: disabled until it is admitted.
      deny_only: true,
      semantic_digest: `sem.v1:${id}`,
    };
  });
}

function waveA2Entry(op: WaveA2Operation): CatalogueEntry {
  const platform = op.family === 'PLATFORM';
  return {
    catalogue_operation_id: op.id,
    operation_class: 'BUSINESS_HTTP',
    artifact_member: BACKEND_ARTIFACT_MEMBER,
    binding: op.binding,
    client_versions: [],
    requirement_id: op.requirement,
    acceptance_ids: WAVE_A2_ACCEPTANCE[op.requirement] ?? [],
    scope_kind: platform ? 'PUBLICATION' : 'TENANT_SCHOOL_RESOURCE',
    authentication_class: platform ? 'CONTROL_PLANE' : 'USER',
    dependencies: op.after === undefined ? [] : [op.after],
    data_class: op.data,
    effect_class: op.write ? 'ZERO_OR_ONE' : 'NONE',
    idempotency: op.write ? 'INTENT_ID' : 'NONE',
    gates: [
      ...WAVE_A2_GATES[op.family],
      op.write ? 'intent-idempotency' : 'read-only',
      'manifest-admission',
    ],
    audit_policy: 'denial-audited-no-payload',
    signals: [DENIAL_SIGNAL],
    recovery_path: op.write
      ? 'intent replay returns the same record; a changed intent is refused'
      : 'stateless read; no effect to replay',
    purpose: op.purpose,
    resource_scope: WAVE_A2_REACH[op.family],
    duty_separation: op.duty,
    projection: op.view,
    effect_time_revalidation: ['ENTITLEMENT', 'RELATIONSHIP', 'PROFILE'],
    semantic_digest: `sem.v1:${op.id}`,
  };
}

const DRAFTER_NEVER_APPROVES =
  'the person who drafted a record never publishes it';
const NAMED_PUBLISHES =
  'only a person the school named publishes, never the drafter';
const READ_ONLY = 'read-only; no record is changed by this read';

const WAVE_A2_OPERATIONS: readonly WaveA2Operation[] = [
  // FR-025 AC13: no registered school structure ids. DISABLED, BM-242.
  // no accepted review on file
  // supervisor ruling 2026-12-23, owner confirms before main
  {
    id: 'academic.structure.faculties',
    binding: 'GET /api/v1/university/structure/faculties',
    requirement: 'BP-STRUCTURE-FACULTIES-001',
    family: 'SCHOOL',
    write: false,
    data: 'TENANT_ACADEMIC_RECORD',
    purpose: 'choose a managed school or one of its faculties',
    duty: READ_ONLY,
    view: 'a keyset page of up to 100 managed schools or faculties',
  },
  {
    id: 'academic.structure.departments',
    binding: 'GET /api/v1/university/structure/departments',
    requirement: 'BP-STRUCTURE-DEPARTMENTS-001',
    family: 'SCHOOL',
    write: false,
    data: 'TENANT_ACADEMIC_RECORD',
    purpose: 'choose a department in a managed faculty',
    duty: READ_ONLY,
    view: 'a keyset page of up to 100 managed departments',
  },
  {
    id: 'academic.structure.manage',
    binding: 'POST /api/v1/university/faculties',
    requirement: 'BP-STRUCTURE-FACULTYCREATE-001',
    family: 'SCHOOL',
    write: true,
    data: 'TENANT_ACADEMIC_RECORD',
    purpose: 'create a faculty in a managed school',
    duty: 'only the named school structure manager can create faculties',
    view: 'the newly created school faculty',
  },
  {
    id: 'academic.structure.faculty_rename',
    binding: 'PATCH /api/v1/university/faculties/:id',
    requirement: 'BP-STRUCTURE-FACULTYRENAME-001',
    family: 'SCHOOL',
    write: true,
    data: 'TENANT_ACADEMIC_RECORD',
    purpose: 'rename a faculty without moving it',
    duty: 'only the named school structure manager can rename faculties',
    view: 'the renamed school faculty',
  },
  {
    id: 'academic.structure.department_create',
    binding: 'POST /api/v1/university/departments',
    requirement: 'BP-STRUCTURE-DEPTCREATE-001',
    family: 'SCHOOL',
    write: true,
    data: 'TENANT_ACADEMIC_RECORD',
    purpose: 'create a department in a managed faculty',
    duty: 'only the named school structure manager can create departments',
    view: 'the newly created department',
  },
  {
    id: 'academic.structure.department_rename',
    binding: 'PATCH /api/v1/university/departments/:id',
    requirement: 'BP-STRUCTURE-DEPTRENAME-001',
    family: 'SCHOOL',
    write: true,
    data: 'TENANT_ACADEMIC_RECORD',
    purpose: 'rename a department without moving it',
    duty: 'only the named school structure manager can rename departments',
    view: 'the renamed school department',
  },
  {
    id: 'academic.structure.department_end',
    binding: 'DELETE /api/v1/university/departments/:id',
    requirement: 'BP-STRUCTURE-DEPTEND-001',
    family: 'SCHOOL',
    write: true,
    data: 'TENANT_ACADEMIC_RECORD',
    purpose: 'end an empty department without dependent people or courses',
    duty: 'only the named school structure manager can end departments',
    view: 'department deletion confirmation only',
  },
  // feature 88 FR-025, DISABLED: each requirement id is PENDING REGISTRATION (ledger BM-242).
  {
    id: 'university.course.list',
    binding: 'GET /api/v1/university/course-catalogue/courses',
    requirement: 'BP-UNIVERSITY-COURSE-LIST-001',
    family: 'SCHOOL',
    write: false,
    data: 'TENANT_ACADEMIC_RECORD',
    purpose:
      'list the published and retired courses of the caller schools with their figures',
    duty: READ_ONLY,
    view: 'a keyset page of at most 100 courses and three counts',
  },
  {
    id: 'university.course.draft_list',
    binding: 'GET /api/v1/university/course-catalogue/drafts',
    requirement: 'BP-UNIVERSITY-COURSE-DRAFTLIST-001',
    family: 'SCHOOL',
    write: false,
    data: 'TENANT_ACADEMIC_RECORD',
    purpose: 'list the open course drafts of the caller schools',
    duty: READ_ONLY,
    view: 'a keyset page of at most 100 course drafts',
  },
  {
    id: 'university.course.department_list',
    binding: 'GET /api/v1/university/course-catalogue/departments',
    requirement: 'BP-UNIVERSITY-COURSE-DEPARTMENT-001',
    family: 'SCHOOL',
    write: false,
    data: 'TENANT_ACADEMIC_RECORD',
    purpose: 'list the departments a course can be drafted for',
    duty: READ_ONLY,
    view: 'a keyset page of at most 100 department names and codes',
  },
  {
    id: 'university.course.draft',
    binding: 'POST /api/v1/university/course-catalogue/drafts',
    requirement: 'BP-UNIVERSITY-COURSE-DRAFT-001',
    family: 'SCHOOL',
    write: true,
    data: 'TENANT_ACADEMIC_RECORD',
    purpose: 'draft a course or its next version',
    duty: DRAFTER_NEVER_APPROVES,
    view: 'the course draft view only',
  },
  {
    id: 'university.course.draft_edit',
    binding: 'PUT /api/v1/university/course-catalogue/drafts/:draftId',
    requirement: 'BP-UNIVERSITY-COURSE-EDIT-001',
    family: 'SCHOOL',
    write: true,
    data: 'TENANT_ACADEMIC_RECORD',
    purpose: 'edit one open course draft',
    duty: DRAFTER_NEVER_APPROVES,
    view: 'the course draft view only',
  },
  {
    id: 'university.course.draft_discard',
    binding: 'POST /api/v1/university/course-catalogue/drafts/:draftId/discard',
    requirement: 'BP-UNIVERSITY-COURSE-DISCARD-001',
    family: 'SCHOOL',
    write: true,
    data: 'TENANT_ACADEMIC_RECORD',
    purpose: 'discard your own draft of a course never published',
    duty: DRAFTER_NEVER_APPROVES,
    view: 'the draft id and state only',
  },
  {
    id: 'university.course.publish',
    binding: 'POST /api/v1/university/course-catalogue/drafts/:draftId/publish',
    requirement: 'BP-UNIVERSITY-COURSE-PUBLISH-001',
    family: 'SCHOOL',
    write: true,
    data: 'TENANT_ACADEMIC_RECORD',
    purpose: 'publish one course draft written by another person',
    duty: NAMED_PUBLISHES,
    view: 'the published version view only',
  },
  {
    id: 'university.course.retire',
    binding:
      'POST /api/v1/university/course-catalogue/courses/:courseId/retire',
    requirement: 'BP-UNIVERSITY-COURSE-RETIRE-001',
    family: 'SCHOOL',
    write: true,
    data: 'TENANT_ACADEMIC_RECORD',
    purpose: 'retire one published course, keeping its history',
    duty: NAMED_PUBLISHES,
    view: 'the course id and state only',
  },
  {
    id: 'university.programme.draft',
    binding: 'POST /api/v1/university/programmes/drafts',
    requirement: 'BP-TERTIARY-PROGRAMME-VERSION-001',
    family: 'SCHOOL',
    write: true,
    data: 'TENANT_ACADEMIC_RECORD',
    purpose: 'draft one academic programme version',
    duty: DRAFTER_NEVER_APPROVES,
    view: 'the programme draft view only',
  },
  {
    id: 'university.programme.publish',
    binding: 'POST /api/v1/university/programmes/drafts/:draftId/publish',
    requirement: 'BP-TERTIARY-PROGRAMME-VERSION-001',
    family: 'SCHOOL',
    write: true,
    after: 'university.programme.draft',
    data: 'TENANT_ACADEMIC_RECORD',
    purpose: 'publish one drafted academic programme version',
    duty: NAMED_PUBLISHES,
    view: 'the published version view only',
  },
  {
    id: 'university.programme.draft_list',
    binding: 'GET /api/v1/university/programmes/drafts',
    requirement: 'BP-TERTIARY-PROGRAMME-VERSION-001',
    family: 'SCHOOL',
    write: false,
    data: 'TENANT_ACADEMIC_RECORD',
    purpose: 'list the programme drafts of one school',
    duty: READ_ONLY,
    view: 'a keyset page of at most 100 programme drafts',
  },
  {
    id: 'university.programme.list',
    binding: 'GET /api/v1/university/programmes',
    requirement: 'BP-TERTIARY-PROGRAMME-VERSION-001',
    family: 'SCHOOL',
    write: false,
    data: 'TENANT_ACADEMIC_RECORD',
    purpose: 'list the programmes of one school as in force',
    duty: READ_ONLY,
    view: 'a keyset page of at most 100 programmes',
  },
  {
    id: 'analytics.participation_definition.draft',
    binding: 'POST /api/v1/analytics/participation/definition-drafts',
    requirement: 'BP-BLUEPRINT-0669-001',
    family: 'SCHOOL',
    write: true,
    data: 'TENANT_ACADEMIC_RECORD',
    purpose: 'draft one participation indicator definition',
    duty: DRAFTER_NEVER_APPROVES,
    view: 'the new draft id only',
  },
  {
    id: 'analytics.participation_definition.publish',
    binding:
      'POST /api/v1/analytics/participation/definition-drafts/:draftId/publication',
    requirement: 'BP-BLUEPRINT-0669-001',
    family: 'SCHOOL',
    write: true,
    after: 'analytics.participation_definition.draft',
    data: 'TENANT_ACADEMIC_RECORD',
    purpose: 'publish one drafted participation indicator definition',
    duty: NAMED_PUBLISHES,
    view: 'the definition id and version number only',
  },
  {
    id: 'analytics.participation_definition.draft_list',
    binding: 'GET /api/v1/analytics/participation/definition-drafts',
    requirement: 'BP-BLUEPRINT-0669-001',
    family: 'SCHOOL',
    write: false,
    data: 'TENANT_ACADEMIC_RECORD',
    purpose: 'list the definition drafts of one school for its approvers',
    duty: READ_ONLY,
    view: 'a keyset page of at most 100 drafts',
  },
  {
    id: 'analytics.participation_definition.version_list',
    binding: 'GET /api/v1/analytics/participation/definition-versions',
    requirement: 'BP-BLUEPRINT-0669-001',
    family: 'SCHOOL',
    write: false,
    data: 'TENANT_ACADEMIC_RECORD',
    purpose: 'list the approved definition versions of one school',
    duty: READ_ONLY,
    view: 'a keyset page of at most 100 versions',
  },
];

const WAVE_A2_CATALOGUE_ENTRIES: readonly CatalogueEntry[] =
  WAVE_A2_OPERATIONS.map(waveA2Entry);

// Feature 24 SV-5, DISABLED: BP-SCHEMA-VARIANT-LIST-001 is PENDING
// REGISTRATION (ledger BM-242, supervisor ruling 2026-12-23, owner confirms
// before main) and on no release list. No boot rule, so the release admission
// gate refuses it in a restricted runtime. The four platform routes of SV-1
// have no row: no platform execution identity resolves them.
const SCHEMA_VARIANT_ENTRIES: readonly CatalogueEntry[] = [
  {
    catalogue_operation_id: 'locale.schema_variant.in_force_list',
    operation_class: 'BUSINESS_HTTP',
    artifact_member: BACKEND_ARTIFACT_MEMBER,
    binding: 'GET /api/v1/academic/institution-schema-variants/in-force',
    client_versions: [],
    requirement_id: 'BP-SCHEMA-VARIANT-LIST-001',
    acceptance_ids: ['BP-SCHEMA-VARIANT-LIST-AC-001'],
    scope_kind: 'TENANT_SCHOOL_RESOURCE',
    authentication_class: 'USER',
    dependencies: [],
    data_class: 'PLATFORM_LOCALE_CATALOGUE',
    effect_class: 'NONE',
    idempotency: 'NONE',
    gates: [
      'locale-policy-admission',
      'supabase-session',
      'locale-policy-capability',
      'read-only',
      'tenant-school-predicate',
      'manifest-admission',
    ],
    audit_policy: 'denial-audited-no-payload',
    signals: [DENIAL_SIGNAL],
    recovery_path: 'stateless read; no effect to replay',
    purpose: 'list the published schema choices for one school academic setup',
    resource_scope:
      'published variants for the institution type of the one leaf school the caller grant covers',
    duty_separation: 'read-only; no record is changed by this read',
    projection:
      'at most 100 choices: id, kind, code, name, version and effective date',
    effect_time_revalidation: ['ENTITLEMENT', 'RELATIONSHIP', 'PROFILE'],
    semantic_digest: 'sem.v1:locale.schema_variant.in_force_list',
  },
];

// Feature 24 SV-10, DISABLED: both ids are PENDING REGISTRATION (ledger BM-242,
// supervisor ruling 2026-12-23, owner confirms before main), on no release list.
const SCHOOL_INSTITUTION_TYPE_ENTRIES: readonly CatalogueEntry[] = [
  {
    catalogue_operation_id: 'school.institution_type.list',
    operation_class: 'BUSINESS_HTTP',
    artifact_member: BACKEND_ARTIFACT_MEMBER,
    binding: 'GET /api/v1/organization/school-institution-types',
    client_versions: [],
    requirement_id: 'BP-SCHOOL-TYPE-LIST-001',
    acceptance_ids: ['BP-SCHOOL-TYPE-LIST-AC-001'],
    scope_kind: 'TENANT',
    authentication_class: 'USER',
    dependencies: [],
    data_class: 'TENANT_ACADEMIC_RECORD',
    effect_class: 'NONE',
    idempotency: 'NONE',
    gates: ['supabase-session', 'read-only', 'manifest-admission'],
    audit_policy: 'denial-audited-no-payload',
    signals: [DENIAL_SIGNAL],
    recovery_path: 'stateless read; no effect to replay',
    purpose: 'list the schools of the owner with their institution type',
    resource_scope:
      'the active schools of the session tenant, for its live recorded owner',
    duty_separation: 'read-only; no record is changed by this read',
    projection: 'at most 100 schools: id, name and type',
    effect_time_revalidation: ['ENTITLEMENT', 'RELATIONSHIP', 'PROFILE'],
    semantic_digest: 'sem.v1:school.institution_type.list',
  },
  {
    catalogue_operation_id: 'school.institution_type.pick',
    operation_class: 'BUSINESS_HTTP',
    artifact_member: BACKEND_ARTIFACT_MEMBER,
    binding: 'POST /api/v1/organization/school-institution-types/:id',
    client_versions: [],
    requirement_id: 'BP-SCHOOL-TYPE-PICK-001',
    acceptance_ids: ['BP-SCHOOL-TYPE-PICK-AC-001'],
    scope_kind: 'TENANT_SCHOOL',
    authentication_class: 'USER',
    dependencies: [],
    data_class: 'TENANT_ACADEMIC_RECORD',
    effect_class: 'ZERO_OR_ONE',
    idempotency: 'INTENT_ID',
    gates: [
      'supabase-session',
      'tenant-school-predicate',
      'manifest-admission',
    ],
    audit_policy: 'mutation-and-denial-audited',
    signals: [DENIAL_SIGNAL],
    recovery_path:
      'the same intent replays; an already classified school is refused',
    purpose: 'classify one unclassified school',
    resource_scope:
      'one active school of the session tenant, for its live recorded owner',
    duty_separation: 'a set type is never rewritten by this operation',
    projection: 'the school id, type and version number',
    effect_time_revalidation: ['ENTITLEMENT', 'RELATIONSHIP', 'PROFILE'],
    semantic_digest: 'sem.v1:school.institution_type.pick',
  },
];

/** Feature 38 FR-015, pending registration (ledger BM-242): listed, never enabled. */
function handoverAuthorityEntry(
  id: string,
  binding: string,
  writes: boolean,
  purpose: string,
): CatalogueEntry {
  return {
    catalogue_operation_id: id,
    operation_class: 'BUSINESS_HTTP',
    artifact_member: BACKEND_ARTIFACT_MEMBER,
    binding,
    client_versions: [],
    requirement_id: 'BP-TRANSPORT-HANDOVER-AUTHORITY-001',
    acceptance_ids: ['BP-TRANSPORT-HANDOVER-AUTHORITY-AC-001'],
    scope_kind: 'TENANT_SCHOOL_RESOURCE',
    authentication_class: 'USER',
    dependencies: [],
    data_class: 'TENANT_LEARNER_RECORD',
    effect_class: writes ? 'ZERO_OR_ONE' : 'NONE',
    idempotency: writes ? 'INTENT_ID' : 'NONE',
    gates: [
      'supabase-session',
      'tenant-school-predicate',
      'named-school-grant',
      'manifest-admission',
      ...(writes ? ['intent-idempotency'] : []),
    ],
    audit_policy: writes
      ? 'atomic-record-version-and-audit'
      : 'denial-audited-no-payload',
    signals: [DENIAL_SIGNAL],
    recovery_path: writes
      ? 'repeat the request; revoke and issue anew, never rewrite history'
      : 'repeat the read',
    purpose,
    resource_scope: 'one learner of a school the named grant covers',
    duty_separation: 'holders of the named grant with a second factor only',
    projection: writes
      ? 'the one authority written'
      : 'at most 100 authorities of one learner',
    effect_time_revalidation: ['RELATIONSHIP', 'PROFILE'],
    semantic_digest: `sem.v1:${id}`,
  };
}

const HANDOVER_AUTHORITY_ENTRIES: readonly CatalogueEntry[] = [
  handoverAuthorityEntry(
    'transport.handover_authority.issue',
    'POST /api/v1/transport/handover-authorities',
    true,
    'issue one dated handover authority',
  ),
  handoverAuthorityEntry(
    'transport.handover_authority.revoke',
    'POST /api/v1/transport/handover-authorities/:id/revocation',
    // Revocation is idempotent on the record itself.
    true,
    'end one handover authority',
  ),
  handoverAuthorityEntry(
    'transport.handover_authority.list',
    'GET /api/v1/transport/handover-authorities',
    false,
    "list one learner's handover authorities",
  ),
  // FR-015.a: the learner list of the page; it cites its own id (pending).
  {
    ...handoverAuthorityEntry(
      'transport.handover_authority.learner.list',
      'GET /api/v1/transport/handover-authorities/learners',
      false,
      'list the learners a handover authority may be issued for',
    ),
    requirement_id: 'transport.handover_authority.learner.list',
    acceptance_ids: ['transport.handover_authority.learner.list'],
    resource_scope: 'learners of the schools the named grant covers',
    projection: 'at most 100 learners: id, name and admission number',
  },
];

// Literal copy of fragments/enrolment-prerequisite-reads.entries.ts (the build
// check refuses a runtime import here); its spec holds the two equal.
// PENDING REGISTRATION (ledger BM-041, PROVISIONAL): the reads' own id. Not
// BP-ENROLMENT-CREATE-001: that is on list A and would join the first release.
/** FR-021 reads. Listing is not admission: nothing below is enabled. */
const ENROLMENT_PREREQUISITE_READ_ACCEPTANCE: readonly string[] = [
  'BP-ENROLMENT-PREREQUISITE-READ-AC-001',
];

function enrolmentPrerequisiteReadEntry(
  id: string,
  binding: string,
  purpose: string,
  resourceScope: string,
  projection: string,
): CatalogueEntry {
  return {
    catalogue_operation_id: id,
    operation_class: 'BUSINESS_HTTP',
    artifact_member: BACKEND_ARTIFACT_MEMBER,
    binding,
    client_versions: [],
    requirement_id: 'BP-ENROLMENT-PREREQUISITE-READ-001',
    acceptance_ids: ENROLMENT_PREREQUISITE_READ_ACCEPTANCE,
    scope_kind: 'TENANT_SCHOOL_RESOURCE',
    authentication_class: 'USER',
    dependencies: [],
    data_class: 'TENANT_ACADEMIC_RECORD',
    effect_class: 'NONE',
    idempotency: 'NONE',
    gates: [
      'supabase-session',
      'school-capability',
      'tenant-school-predicate',
      'read-only',
      'manifest-admission',
    ],
    audit_policy: 'denial-audited-no-payload',
    signals: [DENIAL_SIGNAL],
    recovery_path: 'stateless read; no effect to replay',
    purpose,
    resource_scope: resourceScope,
    duty_separation: 'read-only; no record is changed by this read',
    projection,
    effect_time_revalidation: ['ENTITLEMENT', 'RELATIONSHIP', 'PROFILE'],
    semantic_digest: `sem.v1:${id}`,
  };
}

const ENROLMENT_PREREQUISITE_READ_CATALOGUE_ENTRIES: readonly CatalogueEntry[] =
  [
    enrolmentPrerequisiteReadEntry(
      'enrolment.prerequisite.list',
      'GET /api/v1/enrolment-prerequisites',
      'list the unused prerequisite records of one learner that enrolment would accept now',
      'records of one learner at the one school of the caller school grant inside the session tenant; the learner is re-read at that school',
      'a keyset page of at most 100 prerequisite record views',
    ),
    enrolmentPrerequisiteReadEntry(
      'enrolment.prerequisite-policy.published-kinds',
      'GET /api/v1/enrolment-prerequisite-policies/published-kinds',
      'read the prerequisite kinds of one school published enrolment-prerequisite policy',
      'the published policy version of the one school of the caller school grant inside the session tenant; never a draft',
      'the policy version id and its prerequisite kinds only',
    ),
  ];

// Feature 32: a copy of fragments/recruitment-staff.entries.ts.
function recruitmentStaffEntries(): CatalogueEntry[] {
  // PENDING REGISTRATION (ledger BM-242): no register row names operating the
  // recruitment routes, and the six recruitment rows are on no release list.
  // [operation, route, capability, second factor, purpose]
  const routes: readonly [string, string, string, boolean, string][] = [
    [
      'policy.draft',
      'POST policies',
      'recruitment.policy.manage',
      true,
      'draft a recruitment policy',
    ],
    [
      'policy.publish',
      'POST policies/:id/publish',
      'recruitment.policy.manage',
      true,
      'publish one recruitment policy draft',
    ],
    [
      'requisition.draft',
      'POST requisitions',
      'recruitment.requisition.publish',
      true,
      'draft a requisition',
    ],
    [
      'requisition.edit',
      'PATCH requisitions/:id',
      'recruitment.requisition.publish',
      true,
      'edit a draft requisition',
    ],
    [
      'requisition.publish',
      'POST requisitions/:id/publish',
      'recruitment.requisition.publish',
      true,
      'publish one requisition',
    ],
    [
      'requisition.supersede',
      'POST requisitions/:id/supersede',
      'recruitment.requisition.publish',
      true,
      'supersede a published requisition',
    ],
    [
      'requisition.checklist',
      'GET requisitions/:id/checklist',
      'recruitment.requisition.publish',
      true,
      'read the publication checklist',
    ],
    [
      'requisition.review_status',
      'GET requisitions/:id/review-status',
      'recruitment.requisition.publish',
      true,
      'read the review status',
    ],
    [
      'application.submit',
      'POST requisitions/:id/applications',
      'recruitment.application.review',
      false,
      'record an application received by staff',
    ],
    [
      'application.correct',
      'POST applications/:id/corrections',
      'recruitment.application.review',
      false,
      'record an application correction',
    ],
    [
      'application.withdraw',
      'POST applications/:id/withdrawals',
      'recruitment.application.review',
      false,
      'record an applicant withdrawal',
    ],
    [
      'application.packet',
      'GET applications/:id/packet',
      'recruitment.application.review',
      false,
      'read the reviewer packet',
    ],
    [
      'application.completeness',
      'GET applications/:id/completeness',
      'recruitment.application.review',
      false,
      'read factual completeness',
    ],
    [
      'assessment.record',
      'POST applications/:id/assessments',
      'recruitment.interview.score',
      false,
      'record an interview assessment',
    ],
    [
      'accommodation.record',
      'POST applications/:id/accommodations',
      'recruitment.interview.score',
      false,
      'record an interview accommodation',
    ],
    [
      'check.record',
      'POST applications/:id/checks',
      'recruitment.check.manage',
      false,
      'record a background check',
    ],
    [
      'check.dispute',
      'POST applications/:id/checks/:checkId/disputes',
      'recruitment.check.manage',
      false,
      'record a check dispute',
    ],
    [
      'check.dispute_resolve',
      'POST applications/:id/checks/:checkId/dispute-resolutions',
      'recruitment.check.manage',
      false,
      'resolve a check dispute',
    ],
    [
      'decision.record',
      'POST applications/:id/decisions',
      'recruitment.decision.record',
      true,
      'record the human hiring decision',
    ],
    [
      'appeal.record',
      'POST decisions/:id/appeals',
      'recruitment.application.review',
      false,
      'record an appeal of a decision',
    ],
    [
      'offer.issue',
      'POST offers',
      'recruitment.offer.issue',
      true,
      'issue one offer version',
    ],
    [
      'offer.accept',
      'POST offers/:id/accept',
      'recruitment.offer.issue',
      true,
      'record the candidate acceptance',
    ],
    [
      'offer.reject',
      'POST offers/:id/reject',
      'recruitment.offer.issue',
      true,
      'record the candidate rejection',
    ],
    [
      'offer.withdraw',
      'POST offers/:id/withdraw',
      'recruitment.offer.withdraw',
      true,
      'withdraw an issued offer',
    ],
    [
      'offer.intent_read',
      'GET offers/intents/:intentId',
      'recruitment.offer.issue',
      true,
      'reconcile an offer act by its intent',
    ],
    [
      'offer.deliver',
      'POST offers/:id/deliveries',
      'recruitment.offer.issue',
      true,
      'record an offer delivery',
    ],
    [
      'conversion.complete',
      'POST offers/:id/conversion',
      'recruitment.conversion.complete',
      true,
      'turn an accepted offer into one employment record',
    ],
    [
      'conversion.abandon',
      'POST offers/:id/conversion/abandon',
      'recruitment.conversion.complete',
      true,
      'abandon a conversion',
    ],
    [
      'policy.list',
      'GET policies',
      'recruitment.policy.manage',
      true,
      'list recruitment policy versions',
    ],
    [
      'requisition.list',
      'GET requisitions',
      'recruitment.application.review',
      false,
      'list requisition versions',
    ],
    [
      'application.inbox',
      'GET requisitions/:id/applications',
      'recruitment.application.review',
      false,
      'list the applications of one requisition',
    ],
    [
      'check.list',
      'GET applications/:id/checks',
      'recruitment.check.manage',
      false,
      'list the checks of one application',
    ],
    [
      'appeal.list',
      'GET decisions/:id/appeals',
      'recruitment.application.review',
      false,
      'list the appeals of one decision',
    ],
    [
      'offer.list',
      'GET offers',
      'recruitment.offer.issue',
      true,
      'list offer versions',
    ],
    [
      'candidate.list',
      'GET staff-candidates',
      'recruitment.requisition.publish',
      true,
      'list the staff of one school by name',
    ],
  ];
  return routes.map(([name, route, capability, secondFactor, purpose]) => {
    const [method, path] = route.split(' ');
    const write = method !== 'GET';
    return {
      catalogue_operation_id: `recruitment.staff.${name}`,
      operation_class: 'BUSINESS_HTTP',
      artifact_member: 'backend',
      binding: `${method} /api/v1/recruitment/${path}`,
      client_versions: [],
      requirement_id: 'BP-RECRUITMENT-STAFF-OPERATE-001',
      acceptance_ids: ['BP-RECRUITMENT-STAFF-OPERATE-AC-001'],
      scope_kind: 'TENANT_SCHOOL_RESOURCE',
      authentication_class: 'USER',
      dependencies: [],
      data_class: 'TENANT_RECRUITMENT_RECORD',
      effect_class: write ? 'ZERO_OR_ONE' : 'NONE',
      idempotency: write ? 'INTENT_ID' : 'NONE',
      gates: [
        'supabase-session',
        'school-capability-grant',
        ...(secondFactor ? ['second-factor'] : []),
        write ? 'intent-idempotency' : 'read-only',
        'tenant-school-predicate',
        'manifest-admission',
      ],
      audit_policy: write
        ? 'recruitment-audit-fact'
        : 'denial-audited-no-payload',
      signals: ['operation_gate_denied_total'],
      recovery_path: write
        ? 'intent replay returns the recorded outcome'
        : 'stateless read; no effect to replay',
      purpose,
      resource_scope: 'recruitment records of one school in the session tenant',
      duty_separation: `a stored grant of ${capability} at that school; no role label`,
      projection: 'the declared response fields only',
      effect_time_revalidation: ['ENTITLEMENT', 'RELATIONSHIP', 'PROFILE'],
      semantic_digest: `sem.v1:recruitment.staff.${name}`,
    };
  });
}

// Literal copy of fragments/attendance-register-correction.entries.ts (its spec
// holds the two equal): the build check refuses a runtime import here.
/** Submitted-register correction. Listing is not admission: nothing is enabled. */
function registerCorrectionEntry(
  id: string,
  binding: string,
  authorityGates: readonly string[],
  words: Pick<
    CatalogueEntry,
    | 'recovery_path'
    | 'purpose'
    | 'resource_scope'
    | 'duty_separation'
    | 'projection'
  >,
): CatalogueEntry {
  return {
    catalogue_operation_id: id,
    operation_class: 'BUSINESS_HTTP',
    artifact_member: BACKEND_ARTIFACT_MEMBER,
    binding,
    client_versions: [],
    requirement_id: id,
    acceptance_ids: [id],
    scope_kind: 'TENANT_SCHOOL_RESOURCE',
    authentication_class: 'USER',
    dependencies: [],
    data_class: 'TENANT_ACADEMIC_RECORD',
    effect_class: 'ZERO_OR_ONE',
    idempotency: 'INTENT_ID',
    gates: [
      'supabase-session',
      'release-evidence-admission',
      ...authorityGates,
      'tenant-school-predicate',
      'intent-idempotency',
      'manifest-admission',
    ],
    audit_policy: 'denial-audited-no-payload',
    signals: [DENIAL_SIGNAL],
    ...words,
    effect_time_revalidation: ['ENTITLEMENT', 'RELATIONSHIP', 'PROFILE'],
    semantic_digest: `sem.v1:${id}`,
  };
}

const ATTENDANCE_REGISTER_CORRECTION_CATALOGUE_ENTRIES: readonly CatalogueEntry[] =
  [
    registerCorrectionEntry(
      'attendance.register.mark.correct',
      'POST /api/v1/attendance/records/:id/corrections',
      ['school-capability'],
      {
        recovery_path:
          'intent replay returns the same version; a stale base_version_no is a typed conflict, never an in-place overwrite',
        purpose:
          'append one reasoned version of one stored mark of a submitted or completed register',
        resource_scope:
          'one register (path id) inside the caller tenant and its class school, for a caller permitted to mark that class',
        duty_separation:
          'the stored mark and earlier versions stay immutable; an approved register refuses',
        projection: 'the appended correction version only',
      },
    ),
    registerCorrectionEntry(
      'attendance.register.reopen',
      'POST /api/v1/attendance/records/:id/reopen',
      ['school-capability', 'register-approver'],
      {
        recovery_path:
          'intent replay returns the same reopening and never reopens a second time',
        purpose: 'return one approved register to submitted, with a reason',
        resource_scope:
          'one register (path id) inside the caller tenant and its class school, for an administrator of that school who may approve it',
        duty_separation:
          'only approval authority reopens; no mark changes and no approval is recorded',
        projection: 'the recorded reopening and the register status',
      },
    ),
  ];

// B1231, kept equal to fragments/finance-screen-reads.entries.ts.
const FINANCE_SCREEN_READ = {
  operation_class: 'BUSINESS_HTTP' as const,
  artifact_member: 'backend',
  client_versions: [],
  scope_kind: 'TENANT_SCHOOL_RESOURCE' as const,
  authentication_class: 'USER' as const,
  dependencies: [],
  data_class: 'TENANT_FINANCIAL_RECORD',
  // No release may run these yet: refused even if listed by mistake.
  deny_only: true as const,
  effect_class: 'NONE' as const,
  idempotency: 'NONE' as const,
  audit_policy: 'denial-audited-no-payload',
  signals: ['operation_gate_denied_total'],
  recovery_path: 'stateless read; no effect to replay',
  duty_separation: 'a read; it names no second actor',
  effect_time_revalidation: [
    'ENTITLEMENT' as const,
    'RELATIONSHIP' as const,
    'PROFILE' as const,
  ],
};
// Literal copy of fragments/facility-work-order-type-drafts.entries.ts
// ---------------------------------------------------------------- copied block
// PENDING REGISTRATION (ledger BM-242, PROVISIONAL): the drafts' own id.
/** J132 drafts. Listing is not admission: nothing below is enabled. */
const FACILITY_TYPE_DRAFT_CATALOGUE_ENTRIES: readonly CatalogueEntry[] = [
  {
    catalogue_operation_id: 'facility.workorder_type.draft.create',
    operation_class: 'BUSINESS_HTTP',
    artifact_member: 'backend',
    binding: 'POST /api/v1/security-ops/work-order-types/drafts',
    client_versions: [],
    requirement_id: 'BP-FACILITY-WORKTYPE-DRAFT-001',
    acceptance_ids: ['BP-FACILITY-WORKTYPE-DRAFT-AC-001'],
    scope_kind: 'TENANT_SCHOOL_RESOURCE',
    authentication_class: 'USER',
    dependencies: [],
    data_class: 'TENANT_SECURITY_RECORD',
    effect_class: 'ZERO_OR_ONE',
    idempotency: 'INTENT_ID',
    gates: [
      'supabase-session',
      'school-capability',
      'tenant-school-predicate',
      'intent-idempotency',
      'manifest-admission',
    ],
    audit_policy: 'mutation-and-denial-audited',
    signals: ['operation_gate_denied_total'],
    recovery_path: 'repeat for the same intent_id',
    purpose: 'draft one revision of a work-order type',
    resource_scope: 'one leaf school inside the session tenant',
    duty_separation:
      'a manage holder drafts; another appointed person publishes',
    projection: 'the stored draft',
    effect_time_revalidation: ['RELATIONSHIP', 'PROFILE'],
    deny_only: true,
    semantic_digest: 'sem.v1:facility.workorder_type.draft.create',
  },
  {
    catalogue_operation_id: 'facility.workorder_type.draft.read',
    operation_class: 'BUSINESS_HTTP',
    artifact_member: 'backend',
    binding: 'GET /api/v1/security-ops/work-order-types/drafts',
    client_versions: [],
    requirement_id: 'BP-FACILITY-WORKTYPE-DRAFT-001',
    acceptance_ids: ['BP-FACILITY-WORKTYPE-DRAFT-AC-001'],
    scope_kind: 'TENANT_SCHOOL_RESOURCE',
    authentication_class: 'USER',
    dependencies: [],
    data_class: 'TENANT_SECURITY_RECORD',
    effect_class: 'NONE',
    idempotency: 'NONE',
    gates: [
      'supabase-session',
      'school-capability',
      'tenant-school-predicate',
      'read-only',
      'manifest-admission',
    ],
    audit_policy: 'denial-audited-no-payload',
    signals: ['operation_gate_denied_total'],
    recovery_path: 'repeat the read',
    purpose: 'list the work-order type drafts of the school',
    resource_scope: 'one leaf school inside the session tenant',
    duty_separation: 'read-only; no record is changed by this read',
    projection: 'a keyset page of at most 100 drafts',
    effect_time_revalidation: ['RELATIONSHIP', 'PROFILE'],
    deny_only: true,
    semantic_digest: 'sem.v1:facility.workorder_type.draft.read',
  },
  {
    catalogue_operation_id: 'facility.workorder_type.draft.publish',
    operation_class: 'BUSINESS_HTTP',
    artifact_member: 'backend',
    binding:
      'POST /api/v1/security-ops/work-order-types/drafts/:draftId/publish',
    client_versions: [],
    requirement_id: 'BP-FACILITY-WORKTYPE-DRAFT-001',
    acceptance_ids: ['BP-FACILITY-WORKTYPE-DRAFT-AC-001'],
    scope_kind: 'TENANT_SCHOOL_RESOURCE',
    authentication_class: 'USER',
    dependencies: [],
    data_class: 'TENANT_SECURITY_RECORD',
    effect_class: 'ZERO_OR_ONE',
    idempotency: 'INTENT_ID',
    gates: [
      'supabase-session',
      'school-capability',
      'tenant-school-predicate',
      'intent-idempotency',
      'manifest-admission',
    ],
    audit_policy: 'mutation-and-denial-audited',
    signals: ['operation_gate_denied_total'],
    recovery_path: 'repeat for the same intent_id',
    purpose: 'publish the reviewed draft as the current appointee',
    resource_scope: 'one leaf school inside the session tenant',
    duty_separation: 'nobody who wrote a revision publishes it; fresh step-up',
    projection: 'the published type version',
    effect_time_revalidation: ['RELATIONSHIP', 'PROFILE'],
    deny_only: true,
    semantic_digest: 'sem.v1:facility.workorder_type.draft.publish',
  },
];

// Literal copy of fragments/security-guard-round.entries.ts.
// ---------------------------------------------------------------- copied block
// PENDING REGISTRATION (ledger BM-242, PROVISIONAL): their own ids.
/** Guard rounds and issue pickers. Nothing below is enabled. */
const SECURITY_GUARD_ROUND_CATALOGUE_ENTRIES: readonly CatalogueEntry[] = [
  {
    catalogue_operation_id: 'security.round.school.read',
    operation_class: 'BUSINESS_HTTP',
    artifact_member: 'backend',
    binding: 'GET /api/v1/security-ops/guard-rounds/schools',
    client_versions: [],
    requirement_id: 'BP-SECURITY-GUARD-ROUND-001',
    acceptance_ids: ['BP-SECURITY-GUARD-ROUND-AC-001'],
    scope_kind: 'TENANT_SCHOOL_RESOURCE',
    authentication_class: 'USER',
    dependencies: [],
    data_class: 'TENANT_SECURITY_RECORD',
    effect_class: 'NONE',
    idempotency: 'NONE',
    gates: [
      'supabase-session',
      'school-capability',
      'tenant-school-predicate',
      'read-only',
      'manifest-admission',
    ],
    audit_policy: 'denial-audited-no-payload',
    signals: ['operation_gate_denied_total'],
    recovery_path: 'repeat the read',
    purpose: 'list the schools where the guard may record a round',
    resource_scope: 'one leaf school inside the session tenant',
    duty_separation: 'read-only; no record is changed by this read',
    projection: 'at most 100 school ids and names',
    effect_time_revalidation: ['RELATIONSHIP', 'PROFILE'],
    deny_only: true,
    semantic_digest: 'sem.v1:security.round.school.read',
  },
  {
    catalogue_operation_id: 'security.round.school.record',
    operation_class: 'BUSINESS_HTTP',
    artifact_member: 'backend',
    binding: 'POST /api/v1/security-ops/guard-rounds/schools/:schoolId',
    client_versions: [],
    requirement_id: 'BP-SECURITY-GUARD-ROUND-001',
    acceptance_ids: ['BP-SECURITY-GUARD-ROUND-AC-001'],
    scope_kind: 'TENANT_SCHOOL_RESOURCE',
    authentication_class: 'USER',
    dependencies: [],
    data_class: 'TENANT_SECURITY_RECORD',
    effect_class: 'ZERO_OR_ONE',
    idempotency: 'INTENT_ID',
    gates: [
      'supabase-session',
      'school-capability',
      'tenant-school-predicate',
      'intent-idempotency',
      'manifest-admission',
    ],
    audit_policy: 'mutation-and-denial-audited',
    signals: ['operation_gate_denied_total'],
    recovery_path: 'repeat for the same id',
    purpose: 'record a guard round for a granted school',
    resource_scope: 'one leaf school inside the session tenant',
    duty_separation: 'a guard records only their own round',
    projection: 'the id and whether it was replayed',
    effect_time_revalidation: ['RELATIONSHIP', 'PROFILE'],
    deny_only: true,
    semantic_digest: 'sem.v1:security.round.school.record',
  },
  {
    catalogue_operation_id: 'security.round.assignment.round_choices',
    operation_class: 'BUSINESS_HTTP',
    artifact_member: 'backend',
    binding: 'GET /api/v1/security-ops/round-appointments/rounds',
    client_versions: [],
    requirement_id: 'BP-SECURITY-ROUND-CHOICES-001',
    acceptance_ids: ['BP-SECURITY-ROUND-CHOICES-AC-001'],
    scope_kind: 'TENANT_SCHOOL_RESOURCE',
    authentication_class: 'USER',
    dependencies: [],
    data_class: 'TENANT_SECURITY_RECORD',
    effect_class: 'NONE',
    idempotency: 'NONE',
    gates: [
      'supabase-session',
      'named-approver',
      'tenant-school-predicate',
      'read-only',
      'manifest-admission',
    ],
    audit_policy: 'denial-audited-no-payload',
    signals: ['operation_gate_denied_total'],
    recovery_path: 'repeat the read',
    purpose: 'list the rounds a named approver may issue on',
    resource_scope: 'one leaf school inside the session tenant',
    duty_separation: 'read-only; no record is changed by this read',
    projection: 'a keyset page of at most 100 rounds',
    effect_time_revalidation: ['RELATIONSHIP', 'PROFILE'],
    deny_only: true,
    semantic_digest: 'sem.v1:security.round.assignment.round_choices',
  },
  {
    catalogue_operation_id: 'security.round.assignment.officer_choices',
    operation_class: 'BUSINESS_HTTP',
    artifact_member: 'backend',
    binding: 'GET /api/v1/security-ops/round-appointments/officers',
    client_versions: [],
    requirement_id: 'BP-SECURITY-ROUND-CHOICES-001',
    acceptance_ids: ['BP-SECURITY-ROUND-CHOICES-AC-001'],
    scope_kind: 'TENANT_SCHOOL_RESOURCE',
    authentication_class: 'USER',
    dependencies: [],
    data_class: 'TENANT_SECURITY_RECORD',
    effect_class: 'NONE',
    idempotency: 'NONE',
    gates: [
      'supabase-session',
      'named-approver',
      'tenant-school-predicate',
      'read-only',
      'manifest-admission',
    ],
    audit_policy: 'denial-audited-no-payload',
    signals: ['operation_gate_denied_total'],
    recovery_path: 'repeat the read',
    purpose: 'list the guards a round may be given to',
    resource_scope: 'one leaf school inside the session tenant',
    duty_separation: 'read-only; no record is changed by this read',
    projection: 'at most 100 person ids and names',
    effect_time_revalidation: ['RELATIONSHIP', 'PROFILE'],
    deny_only: true,
    semantic_digest: 'sem.v1:security.round.assignment.officer_choices',
  },
];

// Literal copy of fragments/facility-work-order-list.entries.ts (the build
// check refuses a runtime import here); its spec holds the two equal.
// PENDING REGISTRATION (ledger BM-242, PROVISIONAL): the list's own id.
/** J133 pickers. Listing is not admission: nothing below is enabled. */
const FACILITY_WORK_ORDER_LIST_CATALOGUE_ENTRIES: readonly CatalogueEntry[] = [
  {
    catalogue_operation_id: 'facility.workorder.read',
    operation_class: 'BUSINESS_HTTP',
    artifact_member: 'backend',
    binding: 'GET /api/v1/security-ops/work-orders',
    client_versions: [],
    requirement_id: 'BP-FACILITY-WORKORDER-LIST-READ-001',
    acceptance_ids: ['BP-FACILITY-WORKORDER-LIST-READ-AC-001'],
    scope_kind: 'TENANT_SCHOOL_RESOURCE',
    authentication_class: 'USER',
    dependencies: [],
    data_class: 'TENANT_SECURITY_RECORD',
    effect_class: 'NONE',
    idempotency: 'NONE',
    gates: [
      'supabase-session',
      'school-capability',
      'tenant-school-predicate',
      'read-only',
      'manifest-admission',
    ],
    audit_policy: 'denial-audited-no-payload',
    signals: ['operation_gate_denied_total'],
    recovery_path: 'repeat the read',
    purpose: 'list the work orders of the school',
    resource_scope: 'one leaf school inside the session tenant',
    duty_separation: 'read-only; no record is changed by this read',
    projection: 'a keyset page of at most 100 work orders',
    effect_time_revalidation: ['RELATIONSHIP', 'PROFILE'],
    semantic_digest: 'sem.v1:facility.workorder.read',
  },
];

// PENDING REGISTRATION (ledger BM-296): each its own id, on no release list.
function learnerBatchEntry(
  id: string,
  binding: string,
  family: string,
  writes: boolean,
  words: Pick<CatalogueEntry, 'purpose' | 'recovery_path' | 'duty_separation'>,
): CatalogueEntry {
  return {
    catalogue_operation_id: id,
    operation_class: 'BUSINESS_HTTP',
    artifact_member: BACKEND_ARTIFACT_MEMBER,
    binding,
    client_versions: [],
    requirement_id: `BP-ENROLMENT-BATCH-${family}-001`,
    acceptance_ids: [`BP-ENROLMENT-BATCH-${family}-AC-001`],
    scope_kind: 'TENANT_SCHOOL_RESOURCE',
    authentication_class: 'USER',
    dependencies: [],
    data_class: 'TENANT_ACADEMIC_RECORD',
    effect_class: writes ? 'ZERO_OR_ONE' : 'NONE',
    idempotency: writes ? 'INTENT_ID' : 'NONE',
    gates: [
      'supabase-session',
      'school-capability',
      'tenant-school-predicate',
      ...(writes ? ['intent-idempotency'] : []),
      'manifest-admission',
    ],
    audit_policy: 'denial-audited-no-payload',
    signals: [DENIAL_SIGNAL],
    resource_scope:
      'batches of the one school where the caller holds the batch capability, inside the session tenant',
    projection: 'the batch, its row results and their ids',
    effect_time_revalidation: ['ENTITLEMENT', 'RELATIONSHIP', 'PROFILE'],
    semantic_digest: `sem.v1:${id}`,
    ...words,
  };
}

// PENDING REGISTRATION (ledger BM-296): each its own id, on no release list.
function classFormEntry(
  id: string,
  binding: string,
  family: string,
  words: Pick<CatalogueEntry, 'purpose' | 'projection'>,
): CatalogueEntry {
  return {
    catalogue_operation_id: id,
    operation_class: 'BUSINESS_HTTP',
    artifact_member: BACKEND_ARTIFACT_MEMBER,
    binding,
    client_versions: [],
    requirement_id: `BP-SCHOOL-CLASS-FORM-${family}-LIST-001`,
    acceptance_ids: [`BP-SCHOOL-CLASS-FORM-${family}-LIST-AC-001`],
    scope_kind: 'TENANT_SCHOOL',
    authentication_class: 'USER',
    dependencies: [],
    data_class: 'TENANT_ACADEMIC_RECORD',
    effect_class: 'NONE',
    idempotency: 'NONE',
    gates: [
      'supabase-session',
      'school-capability',
      'read-only',
      'tenant-school-predicate',
      'manifest-admission',
    ],
    audit_policy: 'denial-audited-no-payload',
    signals: [DENIAL_SIGNAL],
    recovery_path: 'read the page again; nothing is written',
    resource_scope:
      'the one school where the caller holds BP-ACADEMIC-COHORT-001, inside the session tenant',
    duty_separation: 'read-only; creating a class is a separate operation',
    effect_time_revalidation: ['ENTITLEMENT', 'RELATIONSHIP', 'PROFILE'],
    semantic_digest: `sem.v1:${id}`,
    ...words,
  };
}

// Literal copy of fragments/notification-inbox.entries.ts (the build check
// refuses a runtime import here); its spec holds the two equal.
/** Feature 09 inbox. Listing is not admission: nothing below is enabled. */
const NOTIFICATION_INBOX_ACCEPTANCE: readonly string[] = [
  'BP-COMMS-READ-ACK-AC-001',
  'BP-BLUEPRINT-0060-R01-AC-001',
  'BP-BLUEPRINT-0287-R02-AC-001',
  'BP-BLUEPRINT-0478-R05-AC-001',
];

function notificationInboxEntry(
  id: string,
  binding: string,
  effect: 'NONE' | 'ZERO_OR_ONE',
  purpose: string,
  projection: string,
): CatalogueEntry {
  const writes = effect !== 'NONE';
  return {
    catalogue_operation_id: id,
    operation_class: 'BUSINESS_HTTP',
    artifact_member: BACKEND_ARTIFACT_MEMBER,
    binding,
    client_versions: [],
    requirement_id: 'BP-COMMS-READ-ACK-001',
    acceptance_ids: NOTIFICATION_INBOX_ACCEPTANCE,
    scope_kind: 'TENANT',
    authentication_class: 'USER',
    dependencies: [],
    data_class: 'TENANT_COMMUNICATION_RECORD',
    effect_class: effect,
    idempotency: writes ? 'INTENT_ID' : 'NONE',
    gates: [
      'supabase-session',
      'recipient-predicate',
      'tenant-predicate',
      writes ? 'intent-idempotency' : 'read-only',
      'manifest-admission',
    ],
    audit_policy: 'denial-audited-no-payload',
    signals: [DENIAL_SIGNAL],
    recovery_path: writes
      ? 'repeat the mark: a row already read stays read'
      : 'stateless read; no effect to replay',
    purpose,
    resource_scope:
      'only rows whose recipient is the session subject inside the session tenant; no school predicate and no client-supplied scope',
    duty_separation: 'own rows only; no other person is read or changed',
    projection,
    effect_time_revalidation: ['RELATIONSHIP', 'PROFILE'],
    semantic_digest: `sem.v1:${id}`,
  };
}

/**
 * J203 / feature 57 FR-035 reads and the BM-345 creation under the live
 * rule; PROVISIONAL until the owner reviews the rule lane.
 */
function retainedReportEntries(): CatalogueEntry[] {
  const path = '/api/v1/sync/retained-reports';
  const row = (
    act: string,
    binding: string,
    projection: string,
  ): CatalogueEntry => {
    const id = `sync.retained_report.${act}`;
    const requirement = `BP-RETAINED-REPORT-${act.toUpperCase()}`;
    return {
      catalogue_operation_id: id,
      operation_class: 'BUSINESS_HTTP',
      artifact_member: BACKEND_ARTIFACT_MEMBER,
      binding,
      client_versions: [],
      requirement_id: `${requirement}-001`,
      acceptance_ids: [`${requirement}-AC-001`],
      scope_kind: 'TENANT_SCHOOL_RESOURCE',
      authentication_class: 'USER',
      dependencies: [],
      data_class: 'TENANT_FINANCE',
      effect_class: 'NONE',
      idempotency: 'NONE',
      gates: [
        'supabase-session',
        'aal2',
        'stored-school-capability',
        'reports.retained.read',
        'finance.export.retrieve',
        'manifest-admission',
      ],
      audit_policy:
        act === 'read'
          ? 'awaited-read-and-denial-audited'
          : 'denial-audited-no-payload',
      signals: [DENIAL_SIGNAL],
      recovery_path: 'repeat online with fresh grants; never renew access',
      purpose: `${act} retained finance export metadata`,
      resource_scope: 'own report in granted school',
      duty_separation: 'no approval or second actor',
      projection,
      effect_time_revalidation: ['RELATIONSHIP', 'PROFILE'],
      deny_only: true,
      semantic_digest: `sem.v1:${id}`,
    };
  };
  const createEntry: CatalogueEntry = {
    catalogue_operation_id: 'sync.retained_report.create',
    operation_class: 'BUSINESS_HTTP',
    artifact_member: BACKEND_ARTIFACT_MEMBER,
    binding: `POST ${path}`,
    client_versions: [],
    requirement_id: 'BP-RETAINED-REPORT-CREATE-001',
    acceptance_ids: ['BP-RETAINED-REPORT-CREATE-AC-001'],
    scope_kind: 'TENANT_SCHOOL_RESOURCE',
    authentication_class: 'USER',
    dependencies: [],
    data_class: 'TENANT_FINANCE',
    effect_class: 'ZERO_OR_ONE',
    idempotency: 'INTENT_ID',
    gates: [
      'supabase-session',
      'aal2',
      'stored-school-capability',
      'reports.retained.read',
      'finance.export.retrieve',
      'intent-idempotency',
      'manifest-admission',
    ],
    audit_policy: 'mutation-and-denial-audited',
    signals: [DENIAL_SIGNAL],
    recovery_path:
      'repeat online with the same intent; the live rule sets the expiry and the stored rule version',
    purpose: 'create retained finance export metadata under the live rule',
    resource_scope: 'own report in granted school',
    duty_separation: 'no approval or second actor',
    projection:
      'the as-of identity, the expiry from the live rule and the stored rule version',
    effect_time_revalidation: ['RELATIONSHIP', 'PROFILE'],
    semantic_digest: 'sem.v1:sync.retained_report.create',
  };
  return [
    createEntry,
    row(
      'list',
      `GET ${path}`,
      'live report references, kind and observation time',
    ),
    row(
      'read',
      `GET ${path}/:reportId`,
      'as-of identity, expiry and non-renewal',
    ),
  ];
}

/**
 * J203 / BM-345 (FR-032, addition): the school retention rule lane. Versions
 * are append-only; the publish needs a second factor and a different person.
 * PROVISIONAL: the lawful-basis list and the end authority await owner review.
 */
function retentionRuleEntries(): CatalogueEntry[] {
  const path = '/api/v1/sync/retention-rules';
  const row = (
    act: string,
    binding: string,
    capability: string,
    writes: boolean,
    projection: string,
  ): CatalogueEntry => {
    const id = `sync.retention_rule.${act}`;
    const requirement = `BP-RETENTION-RULE-${act.toUpperCase()}`;
    return {
      catalogue_operation_id: id,
      operation_class: 'BUSINESS_HTTP',
      artifact_member: BACKEND_ARTIFACT_MEMBER,
      binding,
      client_versions: [],
      requirement_id: `${requirement}-001`,
      acceptance_ids: [`${requirement}-AC-001`],
      scope_kind: 'TENANT_SCHOOL_RESOURCE',
      authentication_class: 'USER',
      dependencies: [],
      data_class: 'TENANT_RECORD',
      effect_class: writes ? 'ZERO_OR_ONE' : 'NONE',
      idempotency: writes ? 'INTENT_ID' : 'NONE',
      gates: [
        'supabase-session',
        'aal2',
        'stored-school-capability',
        capability,
        writes ? 'intent-idempotency' : 'read-only',
        'manifest-admission',
      ],
      audit_policy: 'mutation-and-denial-audited',
      signals: [DENIAL_SIGNAL],
      recovery_path: writes
        ? 'repeat the act with the same intent; the rule stays append-only'
        : 'stateless read; no effect to replay',
      purpose: `${act} the school retention rule`,
      resource_scope: 'the rule of the granted school only',
      duty_separation:
        act === 'publish'
          ? 'a different person publishes the draft'
          : 'no approval or second actor',
      projection,
      effect_time_revalidation: ['RELATIONSHIP', 'PROFILE'],
      semantic_digest: `sem.v1:${id}`,
    };
  };
  return [
    row(
      'state',
      `GET ${path}`,
      'reports.retention.publish',
      false,
      'the live rule and the version history',
    ),
    row(
      'draft',
      `POST ${path}/draft`,
      'reports.retention.draft',
      true,
      'the draft version, period and lawful basis',
    ),
    row(
      'publish',
      `POST ${path}/publish`,
      'reports.retention.publish',
      true,
      'the published version and its second signer',
    ),
    row(
      'terminate',
      `POST ${path}/terminate`,
      'reports.retention.draft',
      true,
      'the ended rule and its reason',
    ),
  ];
}

const NOTIFICATION_INBOX_CATALOGUE_ENTRIES: readonly CatalogueEntry[] = [
  notificationInboxEntry(
    'notification.inbox.list',
    'GET /api/v1/notifications',
    'NONE',
    'list the caller own in-app notifications',
    'a keyset page of at most 100 items without tenant id, recipient id or stored metadata',
  ),
  notificationInboxEntry(
    'notification.inbox.unread-count',
    'GET /api/v1/notifications/unread-count',
    'NONE',
    'count the caller own unread notifications',
    'one integer',
  ),
  notificationInboxEntry(
    'notification.inbox.mark-read',
    'POST /api/v1/notifications/:id/read',
    'ZERO_OR_ONE',
    'record that the caller has read one of their own notifications',
    'success and whether the row is now read',
  ),
];

/*
 * Feature 77 FR-029..FR-031: research policy lifecycles and research governance
 * decisions. PENDING REGISTRATION (ledger BM-242): each cites its own
 * unregistered id, on no release list, so a release-restricted runtime refuses
 * it. A repeat of a write is matched on its intent_id.
 */
type ResearchGovernanceRow = readonly [
  id: string,
  method: 'GET' | 'POST',
  path: string,
  requirement: string,
  purpose: string,
];

function researchGovernanceEntry(row: ResearchGovernanceRow): CatalogueEntry {
  const [id, method, path, requirement, purpose] = row;
  const read = method === 'GET';
  return {
    catalogue_operation_id: id,
    operation_class: 'BUSINESS_HTTP',
    artifact_member: BACKEND_ARTIFACT_MEMBER,
    binding: `${method} /api/v1/university/governance/${path}`,
    client_versions: [],
    requirement_id: `BP-${requirement}-001`,
    acceptance_ids: [`BP-${requirement}-AC-001`],
    scope_kind: 'TENANT_SCHOOL_RESOURCE',
    authentication_class: 'USER',
    dependencies: [],
    data_class: 'TENANT_RECORD',
    effect_class: read ? 'NONE' : 'ZERO_OR_ONE',
    idempotency: read ? 'NONE' : 'INTENT_ID',
    gates: [
      'supabase-session',
      'school-capability',
      'tenant-school-predicate',
      'manifest-admission',
    ],
    audit_policy: read
      ? 'denial-audited-no-payload'
      : 'mutation-and-denial-audited',
    signals: [DENIAL_SIGNAL],
    recovery_path: read
      ? 'repeat the read'
      : 'repeat the same request; the stored event is returned',
    purpose,
    resource_scope: 'one programme or decision of the granted school',
    duty_separation: read
      ? 'one actor; no second approver'
      : 'nobody decides their own draft or appointment',
    projection: 'the recorded event without tenant or request content',
    effect_time_revalidation: ['RELATIONSHIP', 'PROFILE'],
    semantic_digest: `sem.v1:${id}`,
  };
}

const RESEARCH_GOVERNANCE_ROWS: readonly ResearchGovernanceRow[] = [
  [
    'university.research_policy.draft',
    'POST',
    'research-policies/:family/drafts',
    'RESEARCH-POLICY-DRAFT',
    'draft one research policy of a programme',
  ],
  [
    'university.research_policy.publish',
    'POST',
    'research-policies/:family/publications',
    'RESEARCH-POLICY-PUBLISH',
    'publish a research policy drafted by another person',
  ],
  [
    'university.research_policy.withdraw',
    'POST',
    'research-policies/:family/withdrawals',
    'RESEARCH-POLICY-WITHDRAW',
    'withdraw a published research policy',
  ],
  [
    'university.research_policy.read',
    'GET',
    'research-policies/programmes',
    'RESEARCH-POLICY-PROGRAMME-READ',
    'list the programmes of one school for research policy',
  ],
  [
    'university.research_policy.list_drafts',
    'GET',
    'research-policies/:family/drafts',
    'RESEARCH-POLICY-DRAFT-READ',
    'list the drafts of one programme and policy family',
  ],
  [
    'university.research_policy.current',
    'GET',
    'research-policies/:family/current',
    'RESEARCH-POLICY-CURRENT-READ',
    'read the research policy in force',
  ],
  [
    'university.research_policy.version',
    'GET',
    'research-policies/:family/versions/:id',
    'RESEARCH-POLICY-VERSION-READ',
    'read one exact research policy publication',
  ],
  [
    'university.research_decision.record',
    'POST',
    'research-decisions/appointments',
    'RESEARCH-PANEL-APPOINT',
    'record a research panel appointment',
  ],
  [
    'university.research_decision.end',
    'POST',
    'research-decisions/endings',
    'RESEARCH-PANEL-END',
    'record the ending of a panel appointment',
  ],
  [
    'university.research_decision.issue',
    'POST',
    'research-decisions/capability-issues',
    'RESEARCH-CAPABILITY-ISSUE',
    'issue one research capability',
  ],
  [
    'university.research_decision.revoke',
    'POST',
    'research-decisions/capability-revocations',
    'RESEARCH-CAPABILITY-REVOKE',
    'revoke one research capability',
  ],
  [
    'university.research_decision.read',
    'GET',
    'research-decisions/current',
    'RESEARCH-DECISION-CURRENT-READ',
    'read the research decision in force',
  ],
  [
    'university.research_decision.version',
    'GET',
    'research-decisions/versions/:id',
    'RESEARCH-DECISION-VERSION-READ',
    'read one recorded research decision',
  ],
  [
    'university.research_decision.list',
    'GET',
    'research-decisions',
    'RESEARCH-DECISION-LIST',
    'list the appointments and capability issues of a named approver',
  ],
  [
    'university.research_decision.list_choices',
    'GET',
    'research-decisions/choices',
    'RESEARCH-DECISION-CHOICE-LIST',
    'list the projects or staff a research decision may name',
  ],
];
const RESEARCH_GOVERNANCE_ENTRIES: readonly CatalogueEntry[] =
  RESEARCH_GOVERNANCE_ROWS.map(researchGovernanceEntry);

/*
 * Feature 77 FR-033 / FR-034: supervisor qualification and conflict records.
 * PENDING REGISTRATION (ledger BM-242): each cites its own unregistered id, on
 * no release list, so a release-restricted runtime refuses it. No intent column
 * exists: a repeat is matched on the record's natural key.
 */
function researchStaffRecordEntry(
  id: string,
  binding: string,
  requirement: string,
  effect: 'NONE' | 'ZERO_OR_ONE',
  purpose: string,
  separation = 'one actor; no second approver',
): CatalogueEntry {
  return {
    catalogue_operation_id: id,
    operation_class: 'BUSINESS_HTTP',
    artifact_member: BACKEND_ARTIFACT_MEMBER,
    binding,
    client_versions: [],
    requirement_id: `BP-${requirement}-001`,
    acceptance_ids: [`BP-${requirement}-AC-001`],
    scope_kind: 'TENANT_SCHOOL_RESOURCE',
    authentication_class: 'USER',
    dependencies: [],
    data_class: 'TENANT_RECORD',
    effect_class: effect,
    idempotency: effect === 'NONE' ? 'NONE' : 'INTENT_ID',
    gates: [
      'supabase-session',
      'school-capability',
      'tenant-school-predicate',
      'manifest-admission',
    ],
    audit_policy:
      effect === 'NONE'
        ? 'denial-audited-no-payload'
        : 'mutation-and-denial-audited',
    signals: [DENIAL_SIGNAL],
    recovery_path:
      effect === 'NONE'
        ? 'repeat the read'
        : 'repeat the same request; the stored record is returned',
    purpose,
    resource_scope: 'one staff record of the caller tenant and granted school',
    duty_separation: separation,
    projection: 'the records of that staff member, at most 100',
    effect_time_revalidation: ['RELATIONSHIP', 'PROFILE'],
    semantic_digest: `sem.v1:${id}`,
  };
}

const RESEARCH_STAFF_PATH = '/api/v1/university/research/staff/:staffId';
const RESEARCH_STAFF_RECORD_ENTRIES: readonly CatalogueEntry[] = [
  researchStaffRecordEntry(
    'university.research_qualifications.approve',
    'POST /api/v1/university/research/staff/:staffId/qualifications/:qualificationId/approve',
    'RESEARCH-QUALIFICATIONS-APPROVE',
    'ZERO_OR_ONE',
    'Approve a qualification draft',
    'a different holder; never a self-decision',
  ),
  researchStaffRecordEntry(
    'university.research_supervisor.projects',
    'GET /api/v1/university/research/supervisor-projects',
    'RESEARCH-SUPERVISOR-PROJECTS',
    'NONE',
    'Select a school research project',
  ),
  researchStaffRecordEntry(
    'university.research_supervisor.assignments',
    'GET /api/v1/university/research/supervisor-projects/:id/assignments',
    'RESEARCH-SUPERVISOR-ASSIGNMENTS',
    'NONE',
    'List current assignments',
  ),
  researchStaffRecordEntry(
    'university.research_supervisor.assign',
    'POST /api/v1/university/research/supervisor-projects/:id/assignments',
    'RESEARCH-SUPERVISOR-ASSIGN',
    'ZERO_OR_ONE',
    'Assign a supervisor',
    'a different holder; never a self-decision',
  ),
  researchStaffRecordEntry(
    'university.research_supervisor.end',
    'POST /api/v1/university/research/supervisor-projects/:id/assignments/:assignmentId/end',
    'RESEARCH-SUPERVISOR-END',
    'ZERO_OR_ONE',
    'End a supervisor assignment',
    'a different holder; never a self-decision',
  ),
  {
    ...researchStaffRecordEntry(
      'university.research_supervisor.choices',
      'GET /api/v1/university/research/supervisor-choices',
      'RESEARCH-SUPERVISOR-CHOICES',
      'NONE',
      'pick a supervisor, qualification or conflict counterpart',
    ),
    resource_scope: 'one granted school of the caller tenant',
    projection: 'staff and learner choices and current supervision rule codes',
  },
  researchStaffRecordEntry(
    'university.research_qualifications.record',
    `POST ${RESEARCH_STAFF_PATH}/qualifications`,
    'RESEARCH-QUALIFICATION-RECORD',
    'ZERO_OR_ONE',
    'record a supervisor qualification',
    'the recorder is never the staff member who holds the qualification',
  ),
  researchStaffRecordEntry(
    'university.research_qualifications.end',
    `POST ${RESEARCH_STAFF_PATH}/qualifications/:qualificationId/end`,
    'RESEARCH-QUALIFICATION-END',
    'ZERO_OR_ONE',
    'end a supervisor qualification',
  ),
  researchStaffRecordEntry(
    'university.research_qualifications.list',
    `GET ${RESEARCH_STAFF_PATH}/qualifications`,
    'RESEARCH-QUALIFICATION-READ',
    'NONE',
    'list the qualifications of one staff record',
  ),
  researchStaffRecordEntry(
    'university.research_conflicts.record',
    `POST ${RESEARCH_STAFF_PATH}/conflicts`,
    'RESEARCH-CONFLICT-RECORD',
    'ZERO_OR_ONE',
    'declare a supervisor conflict of interest',
  ),
  researchStaffRecordEntry(
    'university.research_conflicts.list',
    `GET ${RESEARCH_STAFF_PATH}/conflicts`,
    'RESEARCH-CONFLICT-READ',
    'NONE',
    'list the conflict declarations of one staff record',
  ),
];

// BM-348 PROVISIONAL: one pending requirement per route; disabled in releases.
function tertiarySchoolEntry(
  id: string,
  binding: string,
  family: string,
  purpose: string,
): CatalogueEntry {
  const writes = binding.startsWith('POST ');
  return {
    catalogue_operation_id: id,
    operation_class: 'BUSINESS_HTTP',
    artifact_member: BACKEND_ARTIFACT_MEMBER,
    binding,
    client_versions: [],
    requirement_id: `BP-TERTIARY-${family}-001`,
    acceptance_ids: [`BP-TERTIARY-${family}-AC-001`],
    scope_kind: 'TENANT_SCHOOL_RESOURCE',
    authentication_class: 'USER',
    dependencies: [],
    data_class: 'TENANT_ACADEMIC_RECORD',
    effect_class: writes ? 'ZERO_OR_ONE' : 'NONE',
    idempotency: writes ? 'INTENT_ID' : 'NONE',
    gates: [
      'supabase-session',
      'school-capability',
      'tenant-school-predicate',
      'manifest-admission',
    ],
    audit_policy: 'denial-audited-no-payload',
    signals: [DENIAL_SIGNAL],
    resource_scope: 'one institution within the tenant and stored school grant',
    projection: purpose,
    purpose,
    recovery_path: writes
      ? 'retry the same intent after refreshing'
      : 'repeat the scoped read',
    duty_separation:
      'no support session; a publisher cannot publish own drafts',
    effect_time_revalidation: ['ENTITLEMENT', 'RELATIONSHIP', 'PROFILE'],
    semantic_digest: `sem.v1:${id}`,
  };
}

// J175 / BM-242: PROVISIONAL, no release membership.
const RESTRICTED_FUND_OPERATIONS: readonly {
  id: string;
  binding: string;
  scope: 'TENANT_SCHOOL' | 'TENANT_SCHOOL_RESOURCE';
  write: boolean;
  purpose: string;
}[] = [
  {
    id: 'finance.restricted_fund.draft',
    binding: 'POST /api/v1/finance/restricted-funds',
    scope: 'TENANT_SCHOOL',
    write: true,
    purpose: 'draft a restricted fund',
  },
  {
    id: 'finance.restricted_fund.update',
    binding: 'PATCH /api/v1/finance/restricted-funds/:id',
    scope: 'TENANT_SCHOOL_RESOURCE',
    write: true,
    purpose: 'edit my own draft fund',
  },
  {
    id: 'finance.restricted_fund.approve',
    binding: 'POST /api/v1/finance/restricted-funds/:id/approve',
    scope: 'TENANT_SCHOOL_RESOURCE',
    write: true,
    purpose: 'approve another person’s draft fund',
  },
  {
    id: 'finance.restricted_fund.close',
    binding: 'POST /api/v1/finance/restricted-funds/:id/close',
    scope: 'TENANT_SCHOOL_RESOURCE',
    write: true,
    purpose: 'close a fund to new allocations',
  },
  {
    id: 'finance.restricted_fund.list',
    binding: 'GET /api/v1/finance/restricted-funds',
    scope: 'TENANT_SCHOOL',
    write: false,
    purpose: 'list restricted funds',
  },
  {
    id: 'finance.restricted_fund.read',
    binding: 'GET /api/v1/finance/restricted-funds/:id',
    scope: 'TENANT_SCHOOL_RESOURCE',
    write: false,
    purpose: 'read one restricted fund',
  },
  {
    id: 'finance.fund_allocation.settlement.list',
    binding: 'GET /api/v1/finance/fund-allocations/settlements',
    scope: 'TENANT_SCHOOL',
    write: false,
    purpose: 'list settlements with an unallocated amount',
  },
  {
    id: 'finance.fund_allocation.create',
    binding: 'POST /api/v1/finance/fund-allocations',
    scope: 'TENANT_SCHOOL',
    write: true,
    purpose: 'allocate a settled amount to a restricted fund',
  },
  {
    id: 'finance.fund_allocation.correct',
    binding: 'POST /api/v1/finance/fund-allocations/:id/corrections',
    scope: 'TENANT_SCHOOL_RESOURCE',
    write: true,
    purpose: 'append a linked correction to a fund allocation',
  },
];

const RESTRICTED_FUND_CATALOGUE_ENTRIES: readonly CatalogueEntry[] =
  RESTRICTED_FUND_OPERATIONS.map((op) => ({
    catalogue_operation_id: op.id,
    operation_class: 'BUSINESS_HTTP',
    artifact_member: 'backend',
    binding: op.binding,
    client_versions: [],
    requirement_id: 'BP-BLUEPRINT-0710-FUND-ALLOCATE-001',
    acceptance_ids: ['BP-BLUEPRINT-0710-FUND-ALLOCATE-AC-001'],
    scope_kind: op.scope,
    authentication_class: 'USER',
    dependencies: [],
    data_class: 'TENANT_RECORD',
    effect_class: op.write ? 'ZERO_OR_ONE' : 'NONE',
    idempotency: op.write ? 'INTENT_ID' : 'NONE',
    gates: op.write
      ? ['supabase-session', 'intent-idempotency', 'manifest-admission']
      : ['supabase-session', 'manifest-admission'],
    audit_policy: op.write
      ? 'mutation-and-denial-audited'
      : 'denial-audited-no-payload',
    signals: ['operation_gate_denied_total'],
    recovery_path: op.write
      ? 'read the record, then repeat only if it did not change'
      : 'repeat the read',
    purpose: op.purpose,
    resource_scope: 'the caller tenant and leaf school',
    duty_separation: 'the author never approves their own record',
    projection: 'the stored record only; lists at most 100',
    effect_time_revalidation: ['RELATIONSHIP', 'PROFILE'],
    semantic_digest: `sem.v1:${op.id}`,
  }));

// J175, PROVISIONAL: pending registration. Each row cites its own id, is on no
// release list, and so is refused by every release runtime.
const CONTRIBUTION_LINK_CATALOGUE_ENTRIES: readonly CatalogueEntry[] = (
  [
    [
      'alumni.contribution.linkable_payment.list',
      'GET /api/v1/alumni/contributions/finance-links/payments',
      'NONE',
      'list the collected payments not yet linked to a contribution',
      'read-only; no second actor',
    ],
    [
      'alumni.contribution.link-finance',
      'POST /api/v1/alumni/contributions/finance-links',
      'ZERO_OR_ONE',
      'link one collected payment to an alumni contribution',
      'nobody links the money of their own alumni record',
    ],
  ] as const
).map(([id, binding, effect, purpose, duty]) => ({
  catalogue_operation_id: id,
  operation_class: 'BUSINESS_HTTP',
  artifact_member: 'backend',
  binding,
  client_versions: [],
  requirement_id: id,
  acceptance_ids: [id],
  scope_kind: 'TENANT_SCHOOL',
  authentication_class: 'USER',
  dependencies: [],
  data_class: 'TENANT_RECORD',
  effect_class: effect,
  idempotency: effect === 'NONE' ? 'NONE' : 'INTENT_ID',
  gates:
    effect === 'NONE'
      ? ['supabase-session', 'school-capability', 'manifest-admission']
      : [
          'supabase-session',
          'school-capability',
          'intent-idempotency',
          'manifest-admission',
        ],
  audit_policy:
    effect === 'NONE'
      ? 'denial-audited-no-payload'
      : 'mutation-and-denial-audited',
  signals: ['operation_gate_denied_total'],
  recovery_path:
    effect === 'NONE'
      ? 'repeat the read'
      : 'repeat the same intent; it answers the stored link',
  purpose,
  resource_scope: 'the caller tenant and leaf school',
  duty_separation: duty,
  projection: 'the stored record only; lists at most 100',
  effect_time_revalidation: ['RELATIONSHIP', 'PROFILE'],
  semantic_digest: `sem.v1:${id}`,
}));

// PENDING REGISTRATION (ledger BM-296, PROVISIONAL): each row cites its own
// id, is on no release list, and so is refused by every release runtime. An
// effect row may declare only INTENT_ID; its recovery_path says what replays.
const ACADEMIC_SCREEN_ROWS: ReadonlyArray<readonly string[]> = [
  [
    'publication.policy.template.read',
    'GET /api/v1/academic-publication/policy/template',
    'TENANT_ACADEMIC_RECORD',
    'NONE',
    'read the unsigned prefill of a school publication policy',
    'one school of the caller current school grant inside the session tenant',
    'read-only; nothing is stored or signed',
    'the fixed template values, never a school policy',
    'stateless read; no effect to replay',
  ],
  [
    'publication.policy.draft.read',
    'GET /api/v1/academic-publication/policy/drafts/open',
    'TENANT_ACADEMIC_RECORD',
    'NONE',
    'open the unsigned publication policy draft a second person signs',
    'one school of the caller current school grant inside the session tenant',
    'read-only; the signer is another person than the drafter',
    'the newest unsigned policy version or null',
    'stateless read; no effect to replay',
  ],
  [
    'publication.policy.draft.create',
    'POST /api/v1/academic-publication/policy/drafts',
    'TENANT_ACADEMIC_RECORD',
    'ZERO_OR_ONE',
    'record an unsigned publication policy version of one school',
    'one school of the caller current school grant inside the session tenant',
    'one grant holder records a draft; another person signs it',
    'the new unsigned policy version',
    'no intent id is replayed yet: a repeat appends one more unsigned version',
  ],
  [
    'publication.policy.sign',
    'POST /api/v1/academic-publication/policy/drafts/:id/sign',
    'TENANT_ACADEMIC_RECORD',
    'ZERO_OR_ONE',
    'sign one policy draft and supersede the prior signed version',
    'one school of the caller current school grant inside the session tenant',
    'the signer is another person than the drafter',
    'the signed policy version',
    'no intent id is replayed yet: signing a signed or superseded version is refused as a conflict',
  ],
  [
    'classes.class.read',
    'GET /api/v1/classes/:id',
    'TENANT_ACADEMIC_RECORD',
    'NONE',
    'read one class',
    'schools of the caller role row or current cohort grant inside the session tenant',
    'read-only; no second actor',
    'one class of a caller school',
    'stateless read; no effect to replay',
  ],
  [
    'identity.session.principal.revoke_all',
    'POST /api/v1/security/sessions/:userId/revoke-all',
    'TENANT_IDENTITY_RECORD',
    'ZERO_OR_ONE',
    'end every active session of one person at a school of the caller grant',
    'a person at a school of the caller current grant inside the session tenant',
    'one grant holder revokes; no second actor is named',
    'the count of ended sessions',
    'no intent id is replayed yet: a repeat finds no active session to end',
  ],
];

const ACADEMIC_SCREEN_CATALOGUE_ENTRIES: readonly CatalogueEntry[] =
  ACADEMIC_SCREEN_ROWS.map(
    ([
      id,
      binding,
      dataClass,
      effect,
      purpose,
      scope,
      duty,
      projection,
      recovery,
    ]) => ({
      catalogue_operation_id: id,
      operation_class: 'BUSINESS_HTTP',
      artifact_member: BACKEND_ARTIFACT_MEMBER,
      binding,
      client_versions: [],
      requirement_id: id,
      acceptance_ids: [id],
      scope_kind: 'TENANT_SCHOOL',
      authentication_class: 'USER',
      dependencies: [],
      data_class: dataClass,
      effect_class: effect as CatalogueEntry['effect_class'],
      idempotency: effect === 'NONE' ? 'NONE' : 'INTENT_ID',
      gates: [
        'supabase-session',
        'school-capability',
        'tenant-school-predicate',
        'manifest-admission',
      ],
      audit_policy:
        effect === 'NONE'
          ? 'denial-audited-no-payload'
          : 'mutation-and-denial-audited',
      signals: [DENIAL_SIGNAL],
      recovery_path: recovery,
      purpose,
      resource_scope: scope,
      duty_separation: duty,
      projection,
      effect_time_revalidation: ['ENTITLEMENT', 'RELATIONSHIP', 'PROFILE'],
      semantic_digest: `sem.v1:${id}`,
    }),
  );
/**
 * Feature 09 FR-024.b: the moderation routes, pending registration (ledger
 * BM-242): listed, on no release list, never enabled.
 */
function moderationEntry(
  name: string,
  binding: string,
  writes: boolean,
  purpose: string,
  projection: string,
  requirement = 'BP-COMMS-MODERATION-ACCESS',
): CatalogueEntry {
  const id = `communication.moderation.${name}`;
  return {
    catalogue_operation_id: id,
    operation_class: 'BUSINESS_HTTP',
    artifact_member: BACKEND_ARTIFACT_MEMBER,
    binding,
    client_versions: [],
    deny_only: true,
    requirement_id: `${requirement}-001`,
    acceptance_ids: [`${requirement}-AC-001`],
    scope_kind: 'TENANT_SCHOOL_RESOURCE',
    authentication_class: 'USER',
    dependencies: [],
    data_class: 'TENANT_LEARNER_RECORD',
    effect_class: writes ? 'ZERO_OR_ONE' : 'NONE',
    idempotency: writes ? 'INTENT_ID' : 'NONE',
    gates: [
      'supabase-session',
      'tenant-school-predicate',
      name === 'case.appeal' ? 'message-author' : 'named-school-grant',
      'manifest-admission',
      ...(writes ? ['intent-idempotency'] : []),
    ],
    audit_policy: writes
      ? 'atomic-step-and-audit'
      : 'denial-audited-no-payload',
    signals: [DENIAL_SIGNAL],
    recovery_path: writes
      ? 'repeat the request with the same intent; steps are append-only'
      : 'repeat the read',
    purpose,
    resource_scope: 'one case of a school derived from the case itself',
    duty_separation:
      name === 'case.appeal_outcome' || name === 'decision.restrict'
        ? 'no party to the message, and a second person: not the actor who decided the case'
        : 'no party to the message; each step has its own capability',
    projection,
    effect_time_revalidation: ['RELATIONSHIP', 'PROFILE'],
    semantic_digest: `sem.v1:${id}`,
  };
}

const MODERATION_CATALOGUE_ENTRIES: readonly CatalogueEntry[] = [
  moderationEntry(
    'case.list',
    'GET /api/v1/communication/moderation/cases',
    false,
    'list the moderation cases the caller may triage',
    'a keyset page of at most 100 minimum case summaries, no content, no actor',
    'BP-COMMS-MODERATION-CASE-LIST',
  ),
  moderationEntry(
    'decision.remedy_targets',
    'GET /api/v1/communication/moderation/decisions/:decisionId/remedy-targets',
    false,
    'list the targets one restoration may name',
    'record references of the case with positional labels, no name, no content',
    'BP-COMMS-MODERATION-REMEDY-LIST',
  ),
  moderationEntry(
    'case.read',
    'GET /api/v1/communication/moderation/cases/:reportId',
    false,
    'read the minimum evidence of one moderation case',
    'digest, purpose, reason, state and steps; no content, no actor',
  ),
  moderationEntry(
    'case.triage',
    'POST /api/v1/communication/moderation/cases/:reportId/triage',
    true,
    'triage one report without a finding',
    'the one step written',
  ),
  moderationEntry(
    'case.decision',
    'POST /api/v1/communication/moderation/cases/:reportId/decision',
    true,
    'record a reasoned moderation decision',
    'the one step written',
  ),
  moderationEntry(
    'case.appeal',
    'POST /api/v1/communication/moderation/cases/:reportId/appeal',
    true,
    'file an appeal as the author of the decided message',
    'the one step written',
  ),
  moderationEntry(
    'case.appeal_outcome',
    'POST /api/v1/communication/moderation/cases/:reportId/appeal-outcome',
    true,
    'resolve an appeal as an independent reviewer',
    'the one step written',
  ),
  moderationEntry(
    'decision.restrict',
    'POST /api/v1/communication/moderation/decisions/:decisionId/restrictions',
    true,
    'impose a restriction under a decision',
    'the step and its restriction',
  ),
  moderationEntry(
    'decision.restore',
    'POST /api/v1/communication/moderation/decisions/:decisionId/restorations',
    true,
    'record remedies after a successful appeal',
    'the step and its remedy results',
  ),
];
// The J177, J178 and J179 evidence routes of feature 49 (ledger BM-242). Each
// cites a pending requirement id and is on no release list; `deny_only` keeps a
// release-restricted runtime refusing it (cloud default 19).
// supervisor ruling 2026-12-23, owner confirms before main
type AlumniEvidenceOperation = readonly [
  id: string,
  method: 'GET' | 'POST',
  path: string,
  requirement: string,
  purpose: string,
];

const alumniEvidence = (
  family: string,
  segment: string,
  requirement: string,
): AlumniEvidenceOperation[] => {
  const id = `alumni.${family}_evidence`;
  const path = `alumni/outcomes/evidence/${segment}`;
  return [
    [`${id}.submit`, 'POST', path, requirement, 'submit a verified receipt'],
    [
      `${id}.publish`,
      'POST',
      `${path}/:id/publish`,
      requirement,
      'publish one submitted receipt',
    ],
    [`${id}.list`, 'GET', path, requirement, 'list the versions in force'],
    [
      `${id}.read`,
      'GET',
      `${path}/:subjectKey`,
      requirement,
      'read one version in force',
    ],
  ];
};

const ALUMNI_EVIDENCE_OPERATIONS: readonly AlumniEvidenceOperation[] = [
  ...alumniEvidence(
    'metric_values',
    'metric-values',
    'BP-ALUMNI-METRIC-EVIDENCE-001',
  ),
  ...alumniEvidence(
    'geography',
    'geography',
    'BP-ALUMNI-GEOGRAPHY-EVIDENCE-001',
  ),
  ...alumniEvidence('journey', 'journeys', 'BP-ALUMNI-JOURNEY-EVIDENCE-001'),
  // FR-019: receipts entered by one person and verified by another.
  ...[
    ['measures', 'GET', '/measures', 'list measures a receipt may rest on'],
    ['list', 'GET', '', 'list the receipts of the school'],
    ['enter', 'POST', '', "enter a receipt from the school's records"],
    [
      'verify',
      'POST',
      '/:id/verify',
      'verify a receipt another person entered',
    ],
  ].map(([act, method, path, purpose]): AlumniEvidenceOperation => [
    `alumni.evidence_receipt.${act}`,
    method as 'GET' | 'POST',
    `alumni/outcomes/receipts${path}`,
    'BP-ALUMNI-EVIDENCE-RECEIPT-001',
    purpose,
  ]),
];

const ALUMNI_OUTCOMES_CATALOGUE_ENTRIES: readonly CatalogueEntry[] =
  ALUMNI_EVIDENCE_OPERATIONS.map(([id, method, path, requirement, purpose]) => {
    const write = method === 'POST';
    return {
      catalogue_operation_id: id,
      operation_class: 'BUSINESS_HTTP',
      artifact_member: 'backend',
      binding: `${method} /api/v1/${path}`,
      client_versions: [],
      requirement_id: requirement,
      acceptance_ids: [requirement.replace(/-001$/, '-AC-001')],
      scope_kind: path.includes(':')
        ? 'TENANT_SCHOOL_RESOURCE'
        : 'TENANT_SCHOOL',
      authentication_class: 'USER',
      dependencies: [],
      data_class: 'TENANT_RECORD',
      effect_class: write ? 'ZERO_OR_ONE' : 'NONE',
      idempotency: write ? 'INTENT_ID' : 'NONE',
      gates: [
        'supabase-session',
        'alumni-outcomes-activation',
        ...(write ? ['intent-idempotency'] : []),
        'manifest-admission',
      ],
      audit_policy: write
        ? 'mutation-and-denial-audited'
        : 'denial-audited-no-payload',
      signals: ['operation_gate_denied_total'],
      recovery_path: write
        ? 'read the record, then repeat only if it did not change'
        : 'repeat the read',
      purpose,
      resource_scope: 'the caller tenant and leaf school',
      duty_separation: write
        ? 'two distinct people: the submitter never publishes the submission'
        : 'a read under one stored school capability; no second actor',
      projection: 'the stored record only; lists at most 100',
      effect_time_revalidation: ['RELATIONSHIP', 'PROFILE'],
      semantic_digest: `sem.v1:${id}`,
      deny_only: true,
    };
  });

// ---------------------------------------------------------------------------
// Feature 17 employment records (P5-40). PENDING REGISTRATION (ledger BM-242):
// BP-EMPLOYMENT-RECORDS-001 is on no release list, so a release-restricted
// runtime refuses every row.
// ---------------------------------------------------------------------------
function employmentRecordEntries(): CatalogueEntry[] {
  const proposed = 'whoever proposes or edits a link does not confirm it';
  const DUTY: Readonly<Record<string, string>> = {
    'employment.record.exit_cancel':
      'whoever scheduled the exit does not cancel it; never the person leaving',
    'employment.record.link_propose': proposed,
    'employment.record.link_confirm': proposed,
  };
  const row = (
    id: string,
    binding: string,
    purpose: string,
    write: boolean,
    capability: string,
  ): CatalogueEntry => ({
    catalogue_operation_id: id,
    operation_class: 'BUSINESS_HTTP',
    artifact_member: BACKEND_ARTIFACT_MEMBER,
    binding,
    client_versions: [],
    requirement_id: 'BP-EMPLOYMENT-RECORDS-001',
    acceptance_ids: ['BP-EMPLOYMENT-RECORDS-AC-001'],
    scope_kind: 'TENANT_SCHOOL_RESOURCE',
    authentication_class: 'USER',
    dependencies: [],
    data_class: 'TENANT_EMPLOYMENT_RECORD',
    effect_class: write ? 'ZERO_OR_ONE' : 'NONE',
    idempotency: write ? 'INTENT_ID' : 'NONE',
    gates: [
      'supabase-session',
      `stored-school-grant:${capability}`,
      write ? 'intent-idempotency' : 'read-only',
      'tenant-school-predicate',
      'manifest-admission',
    ],
    audit_policy: write
      ? 'append-only-employment-audit-fact'
      : 'denial-audited-no-payload',
    signals: [DENIAL_SIGNAL],
    recovery_path: write
      ? 'intent replay returns the first record'
      : 'stateless read; no effect to replay',
    purpose,
    resource_scope: 'the leaf schools of the session tenant where granted',
    duty_separation:
      DUTY[id] ?? 'one actor: the holder of the named stored school grant',
    projection: 'the declared response fields only',
    effect_time_revalidation: ['ENTITLEMENT', 'RELATIONSHIP', 'PROFILE'],
    semantic_digest: `sem.v1:${id}`,
    // On no release list, so deny-only (default 19).
    deny_only: true,
  });
  return [
    row(
      'employment.record.create',
      'POST /api/v1/hr/employments',
      'record an employment for an existing staff member; grants nothing',
      true,
      'hr.employment.create',
    ),
    row(
      'employment.record.version',
      'POST /api/v1/hr/employments/:id/versions',
      'add a terms version to one employment',
      true,
      'hr.employment.version',
    ),
    row(
      'employment.record.list',
      'GET /api/v1/hr/employments',
      'list employments of the schools held',
      false,
      'hr.employment.read',
    ),
    row(
      'employment.record.read',
      'GET /api/v1/hr/employments/:id',
      'read one employment',
      false,
      'hr.employment.read',
    ),
    row(
      'employment.record.choices_read',
      'GET /api/v1/hr/employment-choices',
      'list staff to pick from, by name',
      false,
      'hr.employment.read',
    ),
    row(
      'employment.record.partition_read',
      'GET /api/v1/hr/staff/:id/partitions/:partition',
      'read one staff data partition for a stated purpose',
      false,
      'hr.partition.<partition>.read',
    ),
    row(
      'employment.record.partition_write',
      'POST /api/v1/hr/employments/:id/partitions/:partition',
      'record the values of one staff data partition',
      true,
      'hr.partition.<partition>.write',
    ),
    row(
      'employment.record.link_proposal_list',
      'GET /api/v1/hr/schools/:organizationId/linkage-proposals',
      'list proposed and confirmed links of one school',
      false,
      'hr.linkage.verify',
    ),
    row(
      'employment.record.link_propose',
      'POST /api/v1/hr/schools/:organizationId/linkage-proposals',
      'propose that two staff records are one person',
      true,
      'hr.linkage.verify',
    ),
    row(
      'employment.record.link_confirm',
      'POST /api/v1/hr/linkage-proposals/:id/confirm',
      'confirm a proposed link as another person',
      true,
      'hr.linkage.verify',
    ),
    row(
      'employment.record.exit_schedule',
      'POST /api/v1/hr/employments/:id/exit',
      'schedule an exit',
      true,
      'hr.exit.schedule',
    ),
    row(
      'employment.record.exit_cancel',
      'DELETE /api/v1/hr/employments/:id/exit',
      'cancel a scheduled exit',
      true,
      'hr.exit.schedule',
    ),
    row(
      'employment.record.link_record',
      'POST /api/v1/hr/linkages',
      'record a verified link; refused until two people act',
      true,
      'none',
    ),
    row(
      'employment.record.link_list',
      'GET /api/v1/hr/linkages',
      'list recorded links',
      false,
      'hr.linkage.read',
    ),
    row(
      'employment.record.duplicate_list',
      'GET /api/v1/hr/linkages/possible-duplicates',
      'list possible duplicate signals',
      false,
      'hr.linkage.read',
    ),
  ];
}

// J109/J110, pending registration BM-242. No release profile selects these.
function purchaseEntry(
  id: string,
  binding: string,
  purpose: string,
  subject: 'REQUEST' | 'SUPPLIER' | 'CURRENCY' = 'REQUEST',
): CatalogueEntry {
  const writes = binding.startsWith('POST ');
  return {
    catalogue_operation_id: id,
    operation_class: 'BUSINESS_HTTP',
    artifact_member: BACKEND_ARTIFACT_MEMBER,
    binding,
    client_versions: [],
    requirement_id: `BP-PROCUREMENT-${subject}-001`,
    acceptance_ids: [`BP-PROCUREMENT-${subject}-AC-001`],
    scope_kind: 'TENANT_SCHOOL_RESOURCE',
    authentication_class: 'USER',
    dependencies: [],
    data_class: 'TENANT_FINANCIAL_RECORD',
    effect_class: writes ? 'ZERO_OR_ONE' : 'NONE',
    idempotency: writes ? 'INTENT_ID' : 'NONE',
    gates: [
      'supabase-session',
      'tenant-school-predicate',
      'named-school-grant',
      'manifest-admission',
      ...(writes ? ['intent-idempotency'] : []),
    ],
    audit_policy: writes
      ? 'atomic-record-version-and-audit'
      : 'denial-audited-no-payload',
    signals: [DENIAL_SIGNAL],
    recovery_path: writes ? 'retry the identical intent' : 'repeat the read',
    purpose,
    resource_scope: 'the finance grant school within the authenticated tenant',
    duty_separation: writes
      ? 'separate school preparer and named approver; independent order receiver'
      : 'read-only school finance grant',
    projection: writes
      ? 'one procurement fact reference'
      : 'one scoped keyset page of procurement records',
    effect_time_revalidation: ['RELATIONSHIP', 'PROFILE'],
    semantic_digest: `sem.v1:${id}`,
  };
}

export const RELEASE_CATALOGUE_ENTRIES: readonly CatalogueEntry[] = [
  ...retainedReportEntries(),
  ...retentionRuleEntries(),
  ...RESEARCH_GOVERNANCE_ENTRIES,
  ...RESEARCH_STAFF_RECORD_ENTRIES,
  tertiarySchoolEntry(
    'tertiary.enrolment.offers',
    'GET /api/v1/tertiary/enrolments/offers',
    'ENROLMENT-OFFERS',
    'list accepted offers awaiting enrolment',
  ),
  tertiarySchoolEntry(
    'tertiary.enrolment.list',
    'GET /api/v1/tertiary/enrolments',
    'ENROLMENT-LIST',
    'list committed programme enrolments',
  ),
  tertiarySchoolEntry(
    'tertiary.enrolment.create',
    'POST /api/v1/tertiary/enrolments',
    'ENROLMENT-CREATE',
    'commit an accepted offer to a programme',
  ),
  tertiarySchoolEntry(
    'tertiary.enrolment.allocate',
    'POST /api/v1/tertiary/enrolments/:id/admission-identifier',
    'ENROLMENT-ALLOCATE',
    'allocate or replay an admission number',
  ),
  tertiarySchoolEntry(
    'tertiary.academic_period.draft',
    'POST /api/v1/tertiary/academic-periods/drafts',
    'ACADEMIC-PERIOD-DRAFT',
    'save an academic calendar draft',
  ),
  tertiarySchoolEntry(
    'tertiary.academic_period.drafts',
    'GET /api/v1/tertiary/academic-periods/drafts',
    'ACADEMIC-PERIOD-DRAFTS',
    'list unpublished calendars',
  ),
  tertiarySchoolEntry(
    'tertiary.academic_period.publish',
    'POST /api/v1/tertiary/academic-periods/versions',
    'ACADEMIC-PERIOD-PUBLISH',
    'publish a reviewed calendar',
  ),
  tertiarySchoolEntry(
    'tertiary.academic_period.versions',
    'GET /api/v1/tertiary/academic-periods/:periodKey/versions',
    'ACADEMIC-PERIOD-VERSIONS',
    'read period history',
  ),
  tertiarySchoolEntry(
    'tertiary.academic_period.effective',
    'GET /api/v1/tertiary/academic-periods/:periodKey/effective',
    'ACADEMIC-PERIOD-EFFECTIVE',
    'resolve a calendar by date',
  ),
  ...employmentRecordEntries(),
  ...RESTRICTED_FUND_CATALOGUE_ENTRIES,
  ...CONTRIBUTION_LINK_CATALOGUE_ENTRIES,
  purchaseEntry(
    'finance.purchase.list',
    'GET /api/v1/finance/purchases',
    'list school requests and active supplier choices',
  ),
  purchaseEntry(
    'finance.purchase.submit',
    'POST /api/v1/finance/purchases',
    'submit typed purchase lines',
  ),
  purchaseEntry(
    'finance.purchase.decide',
    'POST /api/v1/finance/purchases/decisions',
    'decide, withdraw, issue, receive or cancel a school purchase',
  ),
  purchaseEntry(
    'finance.supplier.list',
    'GET /api/v1/finance/suppliers',
    'list suppliers and pending details',
    'SUPPLIER',
  ),
  purchaseEntry(
    'finance.supplier.change',
    'POST /api/v1/finance/suppliers',
    'propose, approve, correct or end a supplier',
    'SUPPLIER',
  ),
  purchaseEntry(
    'finance.purchase_currency.change',
    'POST /api/v1/finance/purchases/currencies',
    'propose or publish a purchasing currency',
    'CURRENCY',
  ),
  ...[
    'list',
    'draft',
    'publish',
    'select',
    'confirm',
    'withdraw',
    'mine',
    'propose',
  ].map((act): CatalogueEntry => {
    const read = act === 'list' || act === 'mine';
    const id = `academic.options.${act}`;
    const requirement = `BP-SUBJECT-OPTIONS-${act.toUpperCase()}`;
    return {
      catalogue_operation_id: id,
      operation_class: 'BUSINESS_HTTP',
      artifact_member: BACKEND_ARTIFACT_MEMBER,
      binding: `${read ? 'GET' : 'POST'} /api/v1/subject-options${act === 'list' ? '' : `/${act}`}`,
      client_versions: [],
      requirement_id: `${requirement}-001`,
      acceptance_ids: [`${requirement}-AC-001`],
      scope_kind: 'TENANT_SCHOOL_RESOURCE',
      authentication_class: 'USER',
      dependencies: [],
      data_class: 'TENANT_LEARNER_RECORD',
      effect_class: read ? 'NONE' : 'ZERO_OR_ONE',
      idempotency: read ? 'NONE' : 'INTENT_ID',
      gates: [
        'supabase-session',
        'tenant-school-predicate',
        'manifest-admission',
      ],
      audit_policy: 'denial-audited-no-payload',
      signals: [DENIAL_SIGNAL],
      recovery_path: read
        ? 'stateless read; no effect to replay'
        : 'reconcile by immutable draft or selection id before retry',
      purpose: `school subject options: ${act}`,
      resource_scope:
        'one granted leaf school or the linked learner in the session tenant',
      duty_separation:
        'named publisher differs from author; staff confirm learner proposals',
      projection: read
        ? 'at most fifty school option picker rows'
        : 'draft or selection reference only',
      effect_time_revalidation: ['RELATIONSHIP', 'PROFILE'],
      semantic_digest: `sem.v1:${id}`,
    };
  }),
  ...HANDOVER_AUTHORITY_ENTRIES,
  ...SCHEMA_VARIANT_ENTRIES,
  ...SCHOOL_INSTITUTION_TYPE_ENTRIES,
  // Amendment 6: scheduler.jobs.drain; closed list membership is not admission.
  {
    catalogue_operation_id: 'scheduler.jobs.drain',
    binding: 'GET /api/v1/internal/jobs/drain',
    operation_class: 'SCHEDULED_JOB',
    artifact_member: BACKEND_ARTIFACT_MEMBER,
    client_versions: [],
    requirement_id: 'BP-RELEASE-TCB-001',
    acceptance_ids: ['BP-RELEASE-AC-007'],
    scope_kind: 'CONTROL_PLANE',
    authentication_class: 'MACHINE',
    dependencies: [],
    data_class: 'CONTROL_PLANE',
    effect_class: 'BOUNDED_GRAPH',
    effect_bound: 1240,
    idempotency: 'INTENT_ID',
    gates: [
      'verified-v3-boot-policy',
      'exact-job-scheduler-credential',
      'durable-run-receipt',
      'item-idempotency',
    ],
    audit_policy: 'control-plane-run-receipt-no-payload',
    signals: [DENIAL_SIGNAL, 'scheduler_run_failed_total'],
    recovery_path:
      'reconcile recorded run and item effects; never repeat an indeterminate effect',
    purpose:
      'drain bounded durable queue, reaper, provisioning and import work',
    resource_scope:
      'server-claimed durable rows; no caller-selected tenant or school',
    duty_separation: 'scheduler ingress admits no child effect by inference',
    projection: 'bounded run outcome only',
    effect_time_revalidation: ['PROFILE'],
    boot_rule: 'TCB_ONLY',
    scheduled_control_plane: {
      purpose: null,
      extra_authority: 'EXACT_JOB_SCHEDULER_CREDENTIAL',
      period_seconds: 60,
      item_idempotency: 'durable item effect ids and compare-and-set leases',
    },
    semantic_digest: 'sem.v1:scheduler.jobs.drain',
  },
  // Amendment 6: scheduler.payments.cleanup.
  {
    catalogue_operation_id: 'scheduler.payments.cleanup',
    binding: 'GET /api/v1/internal/cron/payment-cleanup',
    operation_class: 'SCHEDULED_JOB',
    artifact_member: BACKEND_ARTIFACT_MEMBER,
    client_versions: [],
    requirement_id: 'BP-RELEASE-TCB-001',
    acceptance_ids: ['BP-RELEASE-AC-007'],
    scope_kind: 'CONTROL_PLANE',
    authentication_class: 'MACHINE',
    dependencies: [],
    data_class: 'CONTROL_PLANE',
    effect_class: 'BOUNDED_GRAPH',
    effect_bound: 11000,
    idempotency: 'INTENT_ID',
    gates: [
      'verified-v3-boot-policy',
      'exact-job-scheduler-credential',
      'durable-run-receipt',
      'item-idempotency',
    ],
    audit_policy: 'control-plane-run-receipt-no-payload',
    signals: [DENIAL_SIGNAL, 'scheduler_run_failed_total'],
    recovery_path:
      'reconcile recorded provider observations; never repeat an indeterminate effect',
    purpose: 'reconcile bounded fee and subscription payment observations',
    resource_scope: 'server-selected stale payments and their tenant ownership',
    duty_separation: 'scheduler never supplies settlement authority',
    projection: 'bounded run outcome only',
    effect_time_revalidation: ['PROFILE', 'PROVIDER_GATE'],
    boot_rule: 'TCB_ONLY',
    scheduled_control_plane: {
      purpose: null,
      extra_authority: 'EXACT_JOB_SCHEDULER_CREDENTIAL',
      period_seconds: 300,
      item_idempotency:
        'provider observation and conditional settlement transition',
    },
    semantic_digest: 'sem.v1:scheduler.payments.cleanup',
  },
  // Amendment 6: scheduler.subscriptions.lifecycle.
  {
    catalogue_operation_id: 'scheduler.subscriptions.lifecycle',
    binding: 'GET /api/v1/internal/cron/subscription-lifecycle',
    operation_class: 'SCHEDULED_JOB',
    artifact_member: BACKEND_ARTIFACT_MEMBER,
    client_versions: [],
    requirement_id: 'BP-RELEASE-TCB-001',
    acceptance_ids: ['BP-RELEASE-AC-007'],
    scope_kind: 'CONTROL_PLANE',
    authentication_class: 'MACHINE',
    dependencies: [],
    data_class: 'CONTROL_PLANE',
    effect_class: 'BOUNDED_GRAPH',
    effect_bound: 1100,
    idempotency: 'INTENT_ID',
    gates: [
      'verified-v3-boot-policy',
      'exact-job-scheduler-credential',
      'durable-run-receipt',
      'item-idempotency',
    ],
    audit_policy: 'control-plane-run-receipt-no-payload',
    signals: [DENIAL_SIGNAL, 'scheduler_run_failed_total'],
    recovery_path:
      'resume server-selected pending lifecycle items on a later tick',
    purpose: 'bounded subscription expiry, dunning and due principal transfers',
    resource_scope:
      'server-selected eligible subscriptions and due transfer rows',
    duty_separation:
      'clock alone never grants settlement or suspension authority',
    projection: 'bounded run outcome only',
    effect_time_revalidation: ['PROFILE'],
    boot_rule: 'TCB_ONLY',
    scheduled_control_plane: {
      purpose: null,
      extra_authority: 'EXACT_JOB_SCHEDULER_CREDENTIAL',
      period_seconds: 3600,
      item_idempotency:
        'conditional status transition and dunning episode/channel identity',
    },
    semantic_digest: 'sem.v1:scheduler.subscriptions.lifecycle',
  },
  // Amendment 6: scheduler.events.retention.
  {
    catalogue_operation_id: 'scheduler.events.retention',
    binding: 'GET /api/v1/internal/cron/event-feed-retention',
    operation_class: 'SCHEDULED_JOB',
    artifact_member: BACKEND_ARTIFACT_MEMBER,
    client_versions: [],
    requirement_id: 'BP-RELEASE-TCB-001',
    acceptance_ids: ['BP-RELEASE-AC-007'],
    scope_kind: 'CONTROL_PLANE',
    authentication_class: 'MACHINE',
    dependencies: [],
    data_class: 'CONTROL_PLANE',
    effect_class: 'BOUNDED_GRAPH',
    effect_bound: 25000,
    idempotency: 'INTENT_ID',
    gates: [
      'verified-v3-boot-policy',
      'exact-job-scheduler-credential',
      'durable-run-receipt',
      'item-idempotency',
    ],
    audit_policy: 'control-plane-run-receipt-no-payload',
    signals: [DENIAL_SIGNAL, 'scheduler_run_failed_total'],
    recovery_path:
      'resume expired cursors without decreasing the retention watermark',
    purpose: 'prune expired realtime events in bounded batches',
    resource_scope: 'server-selected expired event cursors',
    duty_separation: 'scheduler never changes retention policy',
    projection: 'bounded run outcome only',
    effect_time_revalidation: ['PROFILE'],
    boot_rule: 'TCB_ONLY',
    scheduled_control_plane: {
      purpose: null,
      extra_authority: 'EXACT_JOB_SCHEDULER_CREDENTIAL',
      period_seconds: 3600,
      item_idempotency:
        'delete by durable cursor; monotonic retention watermark',
    },
    semantic_digest: 'sem.v1:scheduler.events.retention',
  },
  // Amendment 6: scheduler.communication.outbox.
  {
    catalogue_operation_id: 'scheduler.communication.outbox',
    binding: 'GET /api/v1/internal/cron/comm-outbox',
    operation_class: 'SCHEDULED_JOB',
    artifact_member: BACKEND_ARTIFACT_MEMBER,
    client_versions: [],
    requirement_id: 'BP-RELEASE-TCB-001',
    acceptance_ids: ['BP-RELEASE-AC-007'],
    scope_kind: 'CONTROL_PLANE',
    authentication_class: 'MACHINE',
    dependencies: [],
    data_class: 'CONTROL_PLANE',
    effect_class: 'BOUNDED_GRAPH',
    effect_bound: 150,
    idempotency: 'INTENT_ID',
    gates: [
      'verified-v3-boot-policy',
      'exact-job-scheduler-credential',
      'durable-run-receipt',
      'item-idempotency',
    ],
    audit_policy: 'control-plane-run-receipt-no-payload',
    signals: [DENIAL_SIGNAL, 'scheduler_run_failed_total'],
    recovery_path: 'reconcile outbox effect identity before any provider retry',
    purpose: 'bounded outbox reclaim and dispatch',
    resource_scope: 'server-claimed outbox rows and their stored scope',
    duty_separation: 'provider and per-item authority remain independent',
    projection: 'bounded run outcome only',
    effect_time_revalidation: ['PROFILE', 'PROVIDER_GATE'],
    boot_rule: 'TCB_ONLY',
    scheduled_control_plane: {
      purpose: null,
      extra_authority: 'EXACT_JOB_SCHEDULER_CREDENTIAL',
      period_seconds: 60,
      item_idempotency: 'durable outbox effect identity and lease',
    },
    semantic_digest: 'sem.v1:scheduler.communication.outbox',
  },
  // Amendment 6: scheduler.principals.exit_fence.
  {
    catalogue_operation_id: 'scheduler.principals.exit_fence',
    binding: 'GET /api/v1/internal/cron/principal-exit-fence',
    operation_class: 'SCHEDULED_JOB',
    artifact_member: BACKEND_ARTIFACT_MEMBER,
    client_versions: [],
    requirement_id: 'BP-RELEASE-TCB-001',
    acceptance_ids: ['BP-RELEASE-AC-007'],
    scope_kind: 'CONTROL_PLANE',
    authentication_class: 'MACHINE',
    dependencies: [],
    data_class: 'CONTROL_PLANE',
    effect_class: 'BOUNDED_GRAPH',
    effect_bound: 50,
    idempotency: 'INTENT_ID',
    gates: [
      'verified-v3-boot-policy',
      'exact-job-scheduler-credential',
      'durable-run-receipt',
      'item-idempotency',
    ],
    audit_policy: 'control-plane-run-receipt-no-payload',
    signals: [DENIAL_SIGNAL, 'scheduler_run_failed_total'],
    recovery_path: 'resume uncompleted durable exit fences',
    purpose: 'apply due principal exit fences',
    resource_scope: 'due fence rows selected server-side',
    duty_separation: 'the existing fence supplies the revocation authority',
    projection: 'bounded run outcome only',
    effect_time_revalidation: ['PROFILE'],
    boot_rule: 'TCB_ONLY',
    scheduled_control_plane: {
      purpose: null,
      extra_authority: 'EXACT_JOB_SCHEDULER_CREDENTIAL',
      period_seconds: 300,
      item_idempotency:
        'fence state transition with existing grant revocation facts',
    },
    semantic_digest: 'sem.v1:scheduler.principals.exit_fence',
  },
  // Amendment 6: scheduler.exports.generate.
  {
    catalogue_operation_id: 'scheduler.exports.generate',
    binding: 'GET /api/v1/internal/cron/cohort-export-generate',
    operation_class: 'SCHEDULED_JOB',
    artifact_member: BACKEND_ARTIFACT_MEMBER,
    client_versions: [],
    requirement_id: 'BP-RELEASE-TCB-001',
    acceptance_ids: ['BP-RELEASE-AC-007'],
    scope_kind: 'CONTROL_PLANE',
    authentication_class: 'MACHINE',
    dependencies: [],
    data_class: 'CONTROL_PLANE',
    effect_class: 'BOUNDED_GRAPH',
    effect_bound: 100,
    idempotency: 'INTENT_ID',
    gates: [
      'verified-v3-boot-policy',
      'exact-job-scheduler-credential',
      'durable-run-receipt',
      'item-idempotency',
    ],
    audit_policy: 'control-plane-run-receipt-no-payload',
    signals: [DENIAL_SIGNAL, 'scheduler_run_failed_total'],
    recovery_path: 'reconcile the existing export intent and artifact',
    purpose: 'generate bounded pending cohort exports',
    resource_scope: 'stored tenant and school of server-claimed export rows',
    duty_separation:
      'purpose policy, grant and issuer remain independently required',
    projection: 'bounded run outcome only',
    effect_time_revalidation: ['PROFILE', 'RELATIONSHIP'],
    boot_rule: 'TCB_ONLY',
    scheduled_control_plane: {
      purpose: null,
      extra_authority: 'EXACT_JOB_SCHEDULER_CREDENTIAL',
      period_seconds: 60,
      item_idempotency: 'export intent state and stable artifact identity',
    },
    semantic_digest: 'sem.v1:scheduler.exports.generate',
  },
  // Amendment 6: scheduler.communication.evidence_expiry.
  {
    catalogue_operation_id: 'scheduler.communication.evidence_expiry',
    binding: 'GET /api/v1/internal/cron/comm-evidence-expiry',
    operation_class: 'SCHEDULED_JOB',
    artifact_member: BACKEND_ARTIFACT_MEMBER,
    client_versions: [],
    requirement_id: 'BP-RELEASE-TCB-001',
    acceptance_ids: ['BP-RELEASE-AC-007'],
    scope_kind: 'CONTROL_PLANE',
    authentication_class: 'MACHINE',
    dependencies: [],
    data_class: 'CONTROL_PLANE',
    effect_class: 'BOUNDED_GRAPH',
    effect_bound: 100,
    idempotency: 'INTENT_ID',
    gates: [
      'verified-v3-boot-policy',
      'exact-job-scheduler-credential',
      'durable-run-receipt',
      'item-idempotency',
    ],
    audit_policy: 'control-plane-run-receipt-no-payload',
    signals: [DENIAL_SIGNAL, 'scheduler_run_failed_total'],
    recovery_path: 'append only missing due expiry facts; retain snapshots',
    purpose: 'record bounded time-limited evidence hold expiry',
    resource_scope: 'server-selected due non-legal holds',
    duty_separation: 'scheduler cannot end legal holds or delete evidence',
    projection: 'bounded run outcome only',
    effect_time_revalidation: ['PROFILE'],
    boot_rule: 'TCB_ONLY',
    scheduled_control_plane: {
      purpose: null,
      extra_authority: 'EXACT_JOB_SCHEDULER_CREDENTIAL',
      period_seconds: 3600,
      item_idempotency: 'unique append-only hold expiry fact',
    },
    semantic_digest: 'sem.v1:scheduler.communication.evidence_expiry',
  },
  // Amendment 6: scheduler.audit.integrity.
  {
    catalogue_operation_id: 'scheduler.audit.integrity',
    binding: 'GET /api/v1/internal/cron/audit-integrity',
    operation_class: 'SCHEDULED_JOB',
    artifact_member: BACKEND_ARTIFACT_MEMBER,
    client_versions: [],
    requirement_id: 'BP-RELEASE-TCB-001',
    acceptance_ids: ['BP-RELEASE-AC-007'],
    scope_kind: 'CONTROL_PLANE',
    authentication_class: 'MACHINE',
    dependencies: [],
    data_class: 'CONTROL_PLANE',
    effect_class: 'BOUNDED_GRAPH',
    effect_bound: 50,
    idempotency: 'INTENT_ID',
    gates: [
      'verified-v3-boot-policy',
      'exact-job-scheduler-credential',
      'durable-run-receipt',
      'item-idempotency',
    ],
    audit_policy: 'control-plane-run-receipt-no-payload',
    signals: [DENIAL_SIGNAL, 'scheduler_run_failed_total'],
    recovery_path: 'verify existing chain facts; never repair a broken chain',
    purpose: 'seal and verify bounded audit chain scopes',
    resource_scope:
      'platform and server-selected stale tenant chains, four seal batches each',
    duty_separation: 'checkpoint custody remains independently required',
    projection: 'bounded run outcome only',
    effect_time_revalidation: ['PROFILE'],
    boot_rule: 'TCB_ONLY',
    scheduled_control_plane: {
      purpose: null,
      extra_authority: 'EXACT_JOB_SCHEDULER_CREDENTIAL',
      period_seconds: 900,
      item_idempotency:
        'chain sequence/checkpoint identity and single-holder lease',
    },
    semantic_digest: 'sem.v1:scheduler.audit.integrity',
  },
  // Amendment 6: scheduler.attendance.notice_dispatch.
  {
    catalogue_operation_id: 'scheduler.attendance.notice_dispatch',
    binding: 'GET /api/v1/internal/cron/tertiary-notice-dispatch',
    operation_class: 'SCHEDULED_JOB',
    artifact_member: BACKEND_ARTIFACT_MEMBER,
    client_versions: [],
    requirement_id: 'BP-RELEASE-TCB-001',
    acceptance_ids: ['BP-RELEASE-AC-007'],
    scope_kind: 'CONTROL_PLANE',
    authentication_class: 'MACHINE',
    dependencies: [],
    data_class: 'CONTROL_PLANE',
    effect_class: 'BOUNDED_GRAPH',
    effect_bound: 2000,
    idempotency: 'INTENT_ID',
    gates: [
      'verified-v3-boot-policy',
      'exact-job-scheduler-credential',
      'durable-run-receipt',
      'item-idempotency',
    ],
    audit_policy: 'control-plane-run-receipt-no-payload',
    signals: [DENIAL_SIGNAL, 'scheduler_run_failed_total'],
    recovery_path: 'reconcile delivery identity before provider retry',
    purpose: 'dispatch bounded pending tertiary advisory notices',
    resource_scope:
      'at most twenty server-resolved tenant and school scopes, one hundred deliveries each',
    duty_separation:
      'current notice policy, relationship, preference and adapter still decide each item',
    projection: 'bounded run outcome only',
    effect_time_revalidation: ['PROFILE', 'PROVIDER_GATE', 'RELATIONSHIP'],
    boot_rule: 'TCB_ONLY',
    scheduled_control_plane: {
      purpose: null,
      extra_authority: 'EXACT_JOB_SCHEDULER_CREDENTIAL',
      period_seconds: 300,
      item_idempotency: 'conditional pending-delivery transition',
    },
    semantic_digest: 'sem.v1:scheduler.attendance.notice_dispatch',
  },
  // Feature 09 FR-023: registered but absent from FIRST_SCHOOL_PORTAL_V1 (O-09-1).
  {
    catalogue_operation_id: 'communication.dispatch.accept',
    operation_class: 'BUSINESS_HTTP',
    artifact_member: BACKEND_ARTIFACT_MEMBER,
    binding: 'POST /api/v1/communication/dispatches',
    client_versions: [],
    requirement_id: 'BP-COMMS-PROVIDER-CHANNEL-001',
    acceptance_ids: [
      'BP-BLUEPRINT-0301-R02-AC-001',
      'BP-BLUEPRINT-0478-R04-AC-001',
    ],
    scope_kind: 'TENANT_SCHOOL_RESOURCE',
    authentication_class: 'USER',
    dependencies: [],
    data_class: 'TENANT_COMMUNICATION_RECORD',
    effect_class: 'BOUNDED_GRAPH',
    effect_bound: 500,
    idempotency: 'INTENT_ID',
    gates: [
      'supabase-session',
      'communication.dispatch',
      'current-relationship-resource-purpose',
      'intent-idempotency',
      'manifest-admission',
    ],
    audit_policy: 'denial-audited-no-payload',
    signals: [
      DENIAL_SIGNAL,
      'comm_dispatch_state_total',
      'comm_outbox_oldest_age_seconds',
    ],
    recovery_path:
      'same-intent replay; lease/CAS; authenticated reconciliation only after a possible provider effect',
    purpose:
      'dispatch an already-authorized conversation message to its backend-held purpose-specific audience',
    resource_scope:
      'one sender-bound audience at one tenant and leaf school; current conversation participants and recipient relationships only',
    duty_separation:
      'ordinary dispatch grants no moderation or emergency authority; grants deny all until independently admitted',
    projection:
      'opaque message and operation references; aggregate counts, never excluded recipient identities',
    effect_time_revalidation: [
      'RELATIONSHIP',
      'ENTITLEMENT',
      'PROFILE',
      'PROVIDER_GATE',
    ],
    semantic_digest:
      'sem.v2:communication.dispatch.accept:message_ref:audience_ref',
  },
  {
    catalogue_operation_id: 'communication.capability.self.read',
    operation_class: 'BUSINESS_HTTP',
    artifact_member: BACKEND_ARTIFACT_MEMBER,
    binding: 'GET /api/v1/communication/capabilities',
    client_versions: [],
    requirement_id: 'BP-COMMS-REPORT-001',
    acceptance_ids: ['BP-COMMS-REPORT-AC-001'],
    scope_kind: 'TENANT_SCHOOL',
    authentication_class: 'USER',
    dependencies: [],
    data_class: 'PRINCIPAL_AUTHORITY_METADATA',
    effect_class: 'NONE',
    idempotency: 'NONE',
    gates: ['supabase-session', 'own-principal', 'manifest-admission'],
    audit_policy: 'denial-audited-no-payload',
    signals: [DENIAL_SIGNAL],
    recovery_path: 'repeat the read after session or grant refresh',
    purpose:
      'tell the signed-in caller which communication safety capabilities the server would grant',
    resource_scope:
      'authenticated subject only, in the session tenant and one named school of that tenant',
    duty_separation:
      'read-only; no grant is issued or changed and no operation is authorized',
    projection: 'capability ids only: held and undetermined',
    effect_time_revalidation: ['RELATIONSHIP', 'PROFILE'],
    semantic_digest: 'sem.v1:communication.capability.self.read',
  },
  // ------------------------------------------------------------ HEALTH (FR-012)
  {
    catalogue_operation_id: 'meta.health.liveness',
    operation_class: 'PUBLIC',
    artifact_member: BACKEND_ARTIFACT_MEMBER,
    binding: 'GET /api/v1/health',
    client_versions: [],
    requirement_id: 'BP-RELEASE-TCB-001',
    acceptance_ids: ['BP-RELEASE-AC-007', 'BP-BLUEPRINT-0020-R03-AC-001'],
    scope_kind: 'CONTROL_PLANE',
    authentication_class: 'PUBLIC',
    dependencies: [],
    data_class: 'OPERATIONAL_META_NO_TENANT_DATA',
    effect_class: 'NONE',
    idempotency: 'NONE',
    gates: ['release-authority-probe'],
    audit_policy: 'none-probe-no-payload',
    signals: [DENIAL_SIGNAL, 'health_probe_status'],
    recovery_path: 'stateless probe; redeploy the admitted artifact',
    purpose: 'liveness probe for the platform operator and load balancer',
    resource_scope:
      'process liveness only; no tenant, school or principal data',
    duty_separation: 'read-only probe; cannot change any state',
    projection: 'status literal only',
    effect_time_revalidation: ['PROFILE'],
    boot_route_kind: 'HEALTH',
    boot_rule: 'PROBE_NO_TENANT_DATA',
    semantic_digest: 'sem.v1:meta.health.liveness',
  },
  {
    catalogue_operation_id: 'meta.health.readiness',
    operation_class: 'PUBLIC',
    artifact_member: BACKEND_ARTIFACT_MEMBER,
    binding: 'GET /api/v1/health/detailed',
    client_versions: [],
    requirement_id: 'BP-RELEASE-TCB-001',
    acceptance_ids: ['BP-RELEASE-AC-007', 'BP-BLUEPRINT-0020-R03-AC-001'],
    scope_kind: 'CONTROL_PLANE',
    authentication_class: 'PUBLIC',
    dependencies: [],
    data_class: 'OPERATIONAL_META_NO_TENANT_DATA',
    effect_class: 'NONE',
    idempotency: 'NONE',
    gates: ['release-authority-probe'],
    audit_policy: 'none-probe-no-payload',
    signals: [DENIAL_SIGNAL, 'health_probe_status'],
    recovery_path: 'stateless probe; redeploy the admitted artifact',
    purpose: 'readiness probe for the platform operator',
    resource_scope:
      'dependency reachability only; no tenant, school or principal data',
    duty_separation: 'read-only probe; cannot change any state',
    projection: 'component status literals only',
    effect_time_revalidation: ['PROFILE'],
    boot_route_kind: 'HEALTH',
    boot_rule: 'PROBE_NO_TENANT_DATA',
    semantic_digest: 'sem.v1:meta.health.readiness',
  },
  // ---------------------------------------------------- VERSION_POLICY (FR-012)
  {
    catalogue_operation_id: 'meta.version_policy.check',
    operation_class: 'PUBLIC',
    artifact_member: BACKEND_ARTIFACT_MEMBER,
    binding: 'GET /api/v1/app/version-check',
    client_versions: [],
    requirement_id: 'BP-RELEASE-TCB-001',
    acceptance_ids: ['BP-BLUEPRINT-0020-R03-AC-001'],
    scope_kind: 'PUBLICATION',
    authentication_class: 'PUBLIC',
    dependencies: [],
    data_class: 'OPERATIONAL_META_NO_TENANT_DATA',
    effect_class: 'NONE',
    idempotency: 'NONE',
    gates: ['throttle-public', 'manifest-admission'],
    audit_policy: 'denial-audited-no-payload',
    signals: [DENIAL_SIGNAL],
    recovery_path: 'stateless read; clients keep their last known policy',
    purpose: 'tell a native client whether its version is supported',
    resource_scope: 'platform-wide version policy; no tenant data',
    duty_separation:
      'read-only; policy is changed only by a release, never by this route',
    projection: 'support verdict and minimum version only',
    effect_time_revalidation: ['PROFILE'],
    boot_route_kind: 'VERSION_POLICY',
    boot_rule: 'PRE_PRINCIPAL_THROTTLED',
    semantic_digest: 'sem.v1:meta.version_policy.check',
  },
  // -------------------------------------------------------------- LEAD (FR-012)
  {
    catalogue_operation_id: 'public.lead.contact_submit',
    operation_class: 'PUBLIC',
    artifact_member: BACKEND_ARTIFACT_MEMBER,
    binding: 'POST /api/v1/contact',
    client_versions: [],
    requirement_id: 'BP-RELEASE-TCB-001',
    acceptance_ids: ['BP-BLUEPRINT-0020-R03-AC-001'],
    scope_kind: 'PRE_PRINCIPAL',
    authentication_class: 'PUBLIC',
    dependencies: [],
    data_class: 'LEAD_CONTACT_PII',
    effect_class: 'ZERO_OR_ONE',
    idempotency: 'INTENT_ID',
    gates: ['throttle-public', 'manifest-admission'],
    audit_policy: 'denial-audited-no-payload',
    signals: [DENIAL_SIGNAL],
    recovery_path:
      'intent replay returns the recorded outcome; no partial lead row',
    purpose: 'capture one marketing lead from the public site',
    resource_scope: 'one lead record; never reads tenant data',
    duty_separation: 'submitter cannot read or change any stored lead',
    projection: 'acknowledgement only; no stored data echoed',
    effect_time_revalidation: ['PROFILE'],
    boot_route_kind: 'LEAD',
    boot_rule: 'PRE_PRINCIPAL_THROTTLED',
    semantic_digest: 'sem.v1:public.lead.contact_submit',
  },
  // ---------------------------------------------- AUTHENTICATION / BFF (FR-012)
  {
    catalogue_operation_id: 'auth.bff.web_session_login',
    operation_class: 'AUTHENTICATION_BFF',
    artifact_member: BACKEND_ARTIFACT_MEMBER,
    binding: 'POST /api/v1/auth/web-session/login',
    client_versions: [],
    requirement_id: 'BP-RELEASE-TCB-001',
    acceptance_ids: [
      'BP-BLUEPRINT-0020-R03-AC-001',
      PRE_PRINCIPAL_RESPONSE_ACCEPTANCE,
    ],
    scope_kind: 'PUBLICATION',
    authentication_class: 'PRE_PRINCIPAL',
    dependencies: [],
    data_class: 'CREDENTIAL',
    effect_class: 'ZERO_OR_ONE',
    idempotency: 'INTENT_ID',
    gates: ['throttle-auth', 'bff-intake', 'manifest-admission'],
    audit_policy: 'auth-event-audited-no-credential',
    signals: [DENIAL_SIGNAL, 'auth_login_outcome_total'],
    recovery_path: 'failed login creates no session; retry is a new ceremony',
    purpose: 'establish one portal BFF session (ADR-005)',
    resource_scope: 'the presenting principal only',
    duty_separation:
      'a session cannot grant itself capabilities; authorization is server-derived',
    projection:
      'opaque HttpOnly session cookie; no provider token to browser JavaScript',
    effect_time_revalidation: ['ENTITLEMENT', 'PROFILE'],
    boot_route_kind: 'AUTHENTICATION',
    boot_rule: 'PRE_PRINCIPAL_THROTTLED',
    semantic_digest: 'sem.v1:auth.bff.web_session_login',
  },
  {
    catalogue_operation_id: 'auth.bff.web_session_status',
    operation_class: 'AUTHENTICATION_BFF',
    artifact_member: BACKEND_ARTIFACT_MEMBER,
    binding: 'GET /api/v1/auth/web-session/status',
    client_versions: [],
    requirement_id: 'BP-RELEASE-TCB-001',
    acceptance_ids: ['BP-BLUEPRINT-0020-R03-AC-001'],
    scope_kind: 'TENANT_SCHOOL',
    authentication_class: 'USER',
    dependencies: ['auth.bff.web_session_login'],
    data_class: 'CREDENTIAL',
    effect_class: 'NONE',
    idempotency: 'NONE',
    gates: ['throttle-auth', 'bff-intake', 'manifest-admission'],
    audit_policy: 'denial-audited-no-payload',
    signals: [DENIAL_SIGNAL],
    recovery_path: 'stateless read of the current session',
    purpose: 'report the current portal principal and CSRF value',
    resource_scope: 'the caller session only',
    duty_separation: 'read-only',
    projection: 'principal summary and CSRF token; no provider token',
    effect_time_revalidation: ['ENTITLEMENT', 'PROFILE'],
    boot_route_kind: 'AUTHENTICATION',
    boot_rule: 'PRE_PRINCIPAL_THROTTLED',
    semantic_digest: 'sem.v1:auth.bff.web_session_status',
  },
  {
    catalogue_operation_id: 'auth.bff.web_session_refresh',
    operation_class: 'AUTHENTICATION_BFF',
    artifact_member: BACKEND_ARTIFACT_MEMBER,
    binding: 'POST /api/v1/auth/web-session/refresh',
    client_versions: [],
    requirement_id: 'BP-RELEASE-TCB-001',
    acceptance_ids: [
      'BP-BLUEPRINT-0020-R03-AC-001',
      PRE_PRINCIPAL_RESPONSE_ACCEPTANCE,
    ],
    scope_kind: 'PUBLICATION',
    authentication_class: 'PRE_PRINCIPAL',
    dependencies: ['auth.bff.web_session_login'],
    data_class: 'CREDENTIAL',
    effect_class: 'ZERO_OR_ONE',
    idempotency: 'INTENT_ID',
    gates: ['throttle-auth', 'bff-intake', 'manifest-admission'],
    audit_policy: 'auth-event-audited-no-credential',
    signals: [DENIAL_SIGNAL],
    recovery_path:
      'a lost rotation response leaves the new handle authoritative; re-login otherwise',
    purpose: 'rotate the portal session handle',
    resource_scope: 'the caller session only',
    duty_separation: 'rotation cannot widen the session principal or scope',
    projection: 'new opaque cookie only',
    effect_time_revalidation: ['ENTITLEMENT', 'PROFILE'],
    boot_route_kind: 'AUTHENTICATION',
    boot_rule: 'PRE_PRINCIPAL_THROTTLED',
    semantic_digest: 'sem.v1:auth.bff.web_session_refresh',
  },
  {
    catalogue_operation_id: 'auth.bff.web_session_logout',
    operation_class: 'AUTHENTICATION_BFF',
    artifact_member: BACKEND_ARTIFACT_MEMBER,
    binding: 'POST /api/v1/auth/web-session/logout',
    client_versions: [],
    requirement_id: 'BP-RELEASE-TCB-001',
    acceptance_ids: [
      'BP-BLUEPRINT-0020-R03-AC-001',
      PRE_PRINCIPAL_RESPONSE_ACCEPTANCE,
    ],
    scope_kind: 'PUBLICATION',
    authentication_class: 'PRE_PRINCIPAL',
    dependencies: ['auth.bff.web_session_login'],
    data_class: 'CREDENTIAL',
    effect_class: 'ZERO_OR_ONE',
    idempotency: 'INTENT_ID',
    gates: ['throttle-auth', 'bff-intake', 'manifest-admission'],
    audit_policy: 'auth-event-audited-no-credential',
    signals: [DENIAL_SIGNAL],
    recovery_path:
      'logout is terminal; a repeat finds no session and changes nothing',
    purpose: 'end the portal session',
    resource_scope: 'the caller session only',
    duty_separation: 'ends only the presenting session',
    projection: 'cookie cleared; no data returned',
    effect_time_revalidation: ['PROFILE'],
    boot_route_kind: 'AUTHENTICATION',
    boot_rule: 'PRE_PRINCIPAL_THROTTLED',
    semantic_digest: 'sem.v1:auth.bff.web_session_logout',
  },
  // ---------------------------------------------- CALLBACK (FR-012, 0141-R02)
  {
    catalogue_operation_id: 'auth.oauth.provider_callback',
    operation_class: 'PROVIDER_CALLBACK',
    artifact_member: BACKEND_ARTIFACT_MEMBER,
    binding: 'POST /api/v1/auth/oauth/callback',
    client_versions: [],
    requirement_id: 'BP-RELEASE-TCB-001',
    acceptance_ids: [
      'BP-BLUEPRINT-0141-R02-AC-001',
      'BP-BLUEPRINT-0020-R03-AC-001',
    ],
    scope_kind: 'PRE_PRINCIPAL',
    authentication_class: 'PROVIDER_CALLBACK',
    dependencies: [],
    data_class: 'CREDENTIAL',
    effect_class: 'ZERO_OR_ONE',
    idempotency: 'INTENT_ID',
    gates: [
      'provider-signature',
      'tenant-correlation',
      'intent-idempotency',
      'ceremony-release-guard',
      'manifest-admission',
    ],
    audit_policy: 'callback-audited-no-payload',
    signals: [DENIAL_SIGNAL, 'callback_rejected_total'],
    recovery_path:
      'replayed callback returns the recorded outcome and applies nothing',
    purpose:
      'complete an identity-provider ceremony (disabled in release 1, O-05-1)',
    resource_scope: 'the ceremony bound to the presented state value only',
    duty_separation:
      'the provider cannot choose the principal, tenant or school',
    projection: 'ceremony outcome only; no provider token returned',
    effect_time_revalidation: ['PROVIDER_GATE', 'PROFILE'],
    boot_route_kind: 'CALLBACK',
    boot_rule: 'PROVIDER_AUTHENTICATED',
    semantic_digest: 'sem.v1:auth.oauth.provider_callback',
  },
  // Amendment 4 OD-RUNTIME-4/5 and points 6/7: membership is not activation.
  {
    catalogue_operation_id: 'release.authority.admit_artifact',
    operation_class: 'RELEASE_CONTROL',
    artifact_member: BACKEND_ARTIFACT_MEMBER,
    binding: 'POST /api/v1/release-authority/manifests/admit-artifact',
    client_versions: [],
    requirement_id: 'BP-RELEASE-TCB-001',
    acceptance_ids: ['BP-RELEASE-AC-007'],
    scope_kind: 'CONTROL_PLANE',
    authentication_class: 'CONTROL_PLANE',
    dependencies: [],
    data_class: 'CONTROL_PLANE',
    effect_class: 'ZERO_OR_ONE',
    idempotency: 'INTENT_ID',
    gates: [
      'verified-v2-boot-policy',
      'bff-session-csrf',
      'operation-bound-step-up',
      'live-platform-grant',
    ],
    audit_policy: 'control-plane-admission-and-refusal-no-secrets',
    signals: [DENIAL_SIGNAL],
    recovery_path:
      'reconcile the same intent; never retry as a new authority decision',
    purpose: 'admit exact signed artifact evidence, never activate',
    resource_scope:
      'server-derived platform scope; no caller-selected tenant or school',
    duty_separation:
      'a session is ingress accountability, never signing authority',
    projection:
      'operation outcome only; no credentials or tenant business data',
    effect_time_revalidation: ['PROFILE'],
    boot_route_kind: 'BOOTSTRAP',
    boot_rule: 'TCB_ONLY',
    control_plane: {
      kind: 'AUTHORITY',
      bindings: [
        {
          operation: 'control-plane:release-authority.admit-artifact',
          purpose: 'PLATFORM_RELEASE_CONTROL',
          extra_authority: 'LIVE_RELEASE_OWNER',
        },
      ],
    },
    semantic_digest: 'sem.v1:release.authority.admit_artifact',
  },
  {
    catalogue_operation_id: 'release.authority.admit_profile',
    operation_class: 'RELEASE_CONTROL',
    artifact_member: BACKEND_ARTIFACT_MEMBER,
    binding: 'POST /api/v1/release-authority/manifests/admit-profile',
    client_versions: [],
    requirement_id: 'BP-RELEASE-TCB-001',
    acceptance_ids: ['BP-RELEASE-AC-007'],
    scope_kind: 'CONTROL_PLANE',
    authentication_class: 'CONTROL_PLANE',
    dependencies: [],
    data_class: 'CONTROL_PLANE',
    effect_class: 'ZERO_OR_ONE',
    idempotency: 'INTENT_ID',
    gates: [
      'verified-v2-boot-policy',
      'bff-session-csrf',
      'operation-bound-step-up',
      'live-platform-grant',
    ],
    audit_policy: 'control-plane-admission-and-refusal-no-secrets',
    signals: [DENIAL_SIGNAL],
    recovery_path:
      'reconcile the same intent; never retry as a new authority decision',
    purpose: 'admit exact signed profile evidence as DISABLED',
    resource_scope:
      'server-derived platform scope; no caller-selected tenant or school',
    duty_separation:
      'a session is ingress accountability, never signing authority',
    projection:
      'operation outcome only; no credentials or tenant business data',
    effect_time_revalidation: ['PROFILE'],
    boot_route_kind: 'BOOTSTRAP',
    boot_rule: 'TCB_ONLY',
    control_plane: {
      kind: 'AUTHORITY',
      bindings: [
        {
          operation: 'control-plane:release-authority.admit-profile',
          purpose: 'PLATFORM_RELEASE_CONTROL',
          extra_authority: 'LIVE_RELEASE_OWNER',
        },
      ],
    },
    semantic_digest: 'sem.v1:release.authority.admit_profile',
  },
  {
    catalogue_operation_id: 'release.authority.transition',
    operation_class: 'RELEASE_CONTROL',
    artifact_member: BACKEND_ARTIFACT_MEMBER,
    binding: 'POST /api/v1/release-authority/manifests/transitions',
    client_versions: [],
    requirement_id: 'BP-RELEASE-TCB-001',
    acceptance_ids: ['BP-RELEASE-AC-007'],
    scope_kind: 'CONTROL_PLANE',
    authentication_class: 'CONTROL_PLANE',
    dependencies: [],
    data_class: 'CONTROL_PLANE',
    effect_class: 'ZERO_OR_ONE',
    idempotency: 'INTENT_ID',
    gates: [
      'verified-v2-boot-policy',
      'bff-session-csrf',
      'operation-bound-step-up',
      'live-platform-grant',
    ],
    audit_policy: 'control-plane-admission-and-refusal-no-secrets',
    signals: [DENIAL_SIGNAL],
    recovery_path:
      'reconcile the same intent; never retry as a new authority decision',
    purpose: 'apply one authorized transition with a monotonic fence',
    resource_scope:
      'server-derived platform scope; no caller-selected tenant or school',
    duty_separation:
      'a session is ingress accountability, never signing authority',
    projection:
      'operation outcome only; no credentials or tenant business data',
    effect_time_revalidation: ['PROFILE'],
    boot_route_kind: 'BOOTSTRAP',
    boot_rule: 'TCB_ONLY',
    control_plane: {
      kind: 'AUTHORITY',
      bindings: [
        {
          operation: 'control-plane:release-authority.transition',
          purpose: 'PLATFORM_RELEASE_CONTROL',
          extra_authority: 'LIVE_RELEASE_OWNER',
        },
      ],
    },
    semantic_digest: 'sem.v1:release.authority.transition',
  },
  {
    catalogue_operation_id: 'release.authority.recover',
    operation_class: 'RELEASE_CONTROL',
    artifact_member: BACKEND_ARTIFACT_MEMBER,
    binding: 'POST /api/v1/release-authority/manifests/recover',
    client_versions: [],
    requirement_id: 'BP-RELEASE-TCB-001',
    acceptance_ids: ['BP-RELEASE-AC-007'],
    scope_kind: 'CONTROL_PLANE',
    authentication_class: 'CONTROL_PLANE',
    dependencies: [],
    data_class: 'CONTROL_PLANE',
    effect_class: 'ZERO_OR_ONE',
    idempotency: 'INTENT_ID',
    gates: [
      'verified-v2-boot-policy',
      'bff-session-csrf',
      'operation-bound-step-up',
      'live-platform-grant',
    ],
    audit_policy: 'control-plane-admission-and-refusal-no-secrets',
    signals: [DENIAL_SIGNAL],
    recovery_path:
      'reconcile the same intent; never retry as a new authority decision',
    purpose: 'recover only to an admitted successor with root authority',
    resource_scope:
      'server-derived platform scope; no caller-selected tenant or school',
    duty_separation:
      'a session is ingress accountability, never signing authority',
    projection:
      'operation outcome only; no credentials or tenant business data',
    effect_time_revalidation: ['PROFILE'],
    boot_route_kind: 'BOOTSTRAP',
    boot_rule: 'TCB_ONLY',
    control_plane: {
      kind: 'AUTHORITY',
      bindings: [
        {
          operation: 'control-plane:release-authority.recover',
          purpose: 'PLATFORM_RELEASE_CONTROL',
          extra_authority: 'LIVE_RELEASE_OWNER',
        },
      ],
    },
    semantic_digest: 'sem.v1:release.authority.recover',
  },
  // ADR-007 Amendment 7 (draft), D-CP-8 and INV-SEC-267: v4 only.
  {
    catalogue_operation_id: 'release.authority.change_cohort',
    operation_class: 'RELEASE_CONTROL',
    artifact_member: BACKEND_ARTIFACT_MEMBER,
    binding: 'POST /api/v1/release-authority/cohorts/changes',
    client_versions: [],
    requirement_id: 'BP-RELEASE-TCB-001',
    acceptance_ids: ['BP-RELEASE-AC-007'],
    scope_kind: 'CONTROL_PLANE',
    authentication_class: 'CONTROL_PLANE',
    dependencies: [],
    data_class: 'CONTROL_PLANE',
    effect_class: 'ZERO_OR_ONE',
    idempotency: 'INTENT_ID',
    gates: [
      'verified-v4-boot-policy',
      'bff-session-csrf',
      'operation-bound-step-up',
      'live-platform-grant',
    ],
    audit_policy: 'control-plane-admission-and-refusal-no-secrets',
    signals: [DENIAL_SIGNAL],
    recovery_path:
      'reconcile the same intent; never retry as a new authority decision',
    purpose:
      'apply a signed cohort revision with server-classified D-CP-8 authority',
    resource_scope:
      'server-derived platform scope; no caller-selected tenant or school',
    duty_separation:
      'a session is ingress accountability, never signing authority',
    projection:
      'operation outcome only; no credentials or tenant business data',
    effect_time_revalidation: ['PROFILE'],
    boot_route_kind: 'BOOTSTRAP',
    boot_rule: 'TCB_ONLY',
    control_plane: {
      kind: 'AUTHORITY',
      bindings: [
        {
          operation: 'control-plane:release-authority.change-cohort',
          purpose: 'PLATFORM_RELEASE_CONTROL',
          extra_authority: 'LIVE_RELEASE_OWNER',
        },
      ],
    },
    semantic_digest: 'sem.v1:release.authority.change_cohort',
  },
  {
    catalogue_operation_id: 'release.authority.lookup',
    operation_class: 'RELEASE_CONTROL',
    artifact_member: BACKEND_ARTIFACT_MEMBER,
    binding: 'GET /api/v1/release-authority/intents/:intentId',
    client_versions: [],
    requirement_id: 'BP-RELEASE-TCB-001',
    acceptance_ids: ['BP-RELEASE-AC-007'],
    scope_kind: 'CONTROL_PLANE',
    authentication_class: 'CONTROL_PLANE',
    dependencies: [],
    data_class: 'CONTROL_PLANE',
    effect_class: 'ZERO_OR_ONE',
    idempotency: 'INTENT_ID',
    gates: [
      'verified-v2-boot-policy',
      'bff-session-csrf',
      'operation-bound-step-up',
      'live-platform-grant',
    ],
    audit_policy: 'control-plane-admission-and-refusal-no-secrets',
    signals: [DENIAL_SIGNAL],
    recovery_path:
      'reconcile the same intent; never retry as a new authority decision',
    purpose: 'resolve only the original principal intent receipt',
    resource_scope:
      'server-derived platform scope; no caller-selected tenant or school',
    duty_separation:
      'a session is ingress accountability, never signing authority',
    projection:
      'operation outcome only; no credentials or tenant business data',
    effect_time_revalidation: ['PROFILE'],
    boot_route_kind: 'BOOTSTRAP',
    boot_rule: 'TCB_ONLY',
    control_plane: {
      kind: 'AUTHORITY',
      bindings: [
        {
          operation: 'control-plane:release-authority.lookup',
          purpose: 'PLATFORM_RELEASE_CONTROL',
          extra_authority: 'LIVE_RELEASE_OWNER',
        },
      ],
    },
    semantic_digest: 'sem.v1:release.authority.lookup',
  },
  {
    catalogue_operation_id: 'platform.tenant.provision',
    operation_class: 'RELEASE_CONTROL',
    artifact_member: BACKEND_ARTIFACT_MEMBER,
    binding: 'POST /api/v1/platform/tenants/provision',
    client_versions: [],
    requirement_id: 'BP-RELEASE-TCB-001',
    acceptance_ids: ['BP-RELEASE-AC-007'],
    scope_kind: 'CONTROL_PLANE',
    authentication_class: 'CONTROL_PLANE',
    dependencies: [],
    data_class: 'CONTROL_PLANE',
    effect_class: 'ZERO_OR_ONE',
    idempotency: 'INTENT_ID',
    gates: [
      'verified-v2-boot-policy',
      'bff-session-csrf',
      'operation-bound-step-up',
      'live-platform-grant',
    ],
    audit_policy: 'control-plane-admission-and-refusal-no-secrets',
    signals: [DENIAL_SIGNAL],
    recovery_path:
      'reconcile the same intent; never retry as a new authority decision',
    purpose: 'provision the first school under its live provisioning grant',
    resource_scope:
      'server-derived platform scope; no caller-selected tenant or school',
    duty_separation:
      'a session is ingress accountability, never signing authority',
    projection:
      'operation outcome only; no credentials or tenant business data',
    effect_time_revalidation: ['PROFILE'],
    boot_route_kind: 'BOOTSTRAP',
    boot_rule: 'TCB_ONLY',
    control_plane: {
      kind: 'PROVISIONING',
      bindings: [
        {
          operation: 'control-plane:platform.tenant.provision',
          purpose: 'PLATFORM_TENANT_LIFECYCLE',
          extra_authority: 'FIRST_SCHOOL_AND_PROVISION_GRANT',
        },
      ],
    },
    semantic_digest: 'sem.v1:platform.tenant.provision',
  },
  {
    catalogue_operation_id: 'auth.bff.web_session_elevate',
    operation_class: 'AUTHENTICATION_BFF',
    artifact_member: BACKEND_ARTIFACT_MEMBER,
    binding: 'POST /api/v1/auth/web-session/elevate',
    client_versions: [],
    requirement_id: 'BP-RELEASE-TCB-001',
    acceptance_ids: ['BP-RELEASE-AC-007'],
    scope_kind: 'TENANT_SCHOOL',
    authentication_class: 'USER',
    dependencies: [],
    data_class: 'CREDENTIAL',
    effect_class: 'ZERO_OR_ONE',
    idempotency: 'INTENT_ID',
    gates: [
      'verified-v2-boot-policy',
      'bff-session-csrf',
      'operation-bound-step-up',
      'live-platform-grant',
    ],
    audit_policy: 'control-plane-admission-and-refusal-no-secrets',
    signals: [DENIAL_SIGNAL],
    recovery_path:
      'reconcile the same intent; never retry as a new authority decision',
    purpose: 'obtain a step-up bound to one control operation',
    resource_scope:
      'server-derived platform scope; no caller-selected tenant or school',
    duty_separation:
      'a session is ingress accountability, never signing authority',
    projection:
      'operation outcome only; no credentials or tenant business data',
    effect_time_revalidation: ['PROFILE'],
    boot_route_kind: 'BOOTSTRAP',
    boot_rule: 'TCB_ONLY',
    control_plane: {
      kind: 'PREREQUISITE',
      bindings: [
        {
          operation: 'control-plane:release-authority.admit-artifact',
          purpose: 'PLATFORM_RELEASE_CONTROL',
          extra_authority: 'LIVE_RELEASE_OWNER',
        },
        {
          operation: 'control-plane:release-authority.admit-profile',
          purpose: 'PLATFORM_RELEASE_CONTROL',
          extra_authority: 'LIVE_RELEASE_OWNER',
        },
        {
          operation: 'control-plane:release-authority.transition',
          purpose: 'PLATFORM_RELEASE_CONTROL',
          extra_authority: 'LIVE_RELEASE_OWNER',
        },
        {
          operation: 'control-plane:release-authority.recover',
          purpose: 'PLATFORM_RELEASE_CONTROL',
          extra_authority: 'LIVE_RELEASE_OWNER',
        },
        {
          operation: 'control-plane:release-authority.lookup',
          purpose: 'PLATFORM_RELEASE_CONTROL',
          extra_authority: 'LIVE_RELEASE_OWNER',
        },
        {
          operation: 'control-plane:platform.tenant.provision',
          purpose: 'PLATFORM_TENANT_LIFECYCLE',
          extra_authority: 'FIRST_SCHOOL_AND_PROVISION_GRANT',
        },
        {
          operation: 'control-plane:release-authority.change-cohort',
          purpose: 'PLATFORM_RELEASE_CONTROL',
          extra_authority: 'LIVE_RELEASE_OWNER',
        },
        {
          operation: 'identity.platform_administrator.invitation_issue',
          purpose: 'PLATFORM_ROLE_GRANT',
          extra_authority: 'FIRST_SCHOOL_AND_PROVISION_GRANT',
        },
      ],
    },
    semantic_digest: 'sem.v1:auth.bff.web_session_elevate',
  },
  {
    catalogue_operation_id: 'auth.bff.web_session_mfa_challenge',
    operation_class: 'AUTHENTICATION_BFF',
    artifact_member: BACKEND_ARTIFACT_MEMBER,
    binding: 'POST /api/v1/auth/web-session/mfa/challenge',
    client_versions: [],
    requirement_id: 'BP-RELEASE-TCB-001',
    acceptance_ids: ['BP-RELEASE-AC-007'],
    scope_kind: 'TENANT_SCHOOL',
    authentication_class: 'USER',
    dependencies: [],
    data_class: 'CREDENTIAL',
    effect_class: 'ZERO_OR_ONE',
    idempotency: 'INTENT_ID',
    gates: [
      'verified-v2-boot-policy',
      'bff-session-csrf',
      'operation-bound-step-up',
      'live-platform-grant',
    ],
    audit_policy: 'control-plane-admission-and-refusal-no-secrets',
    signals: [DENIAL_SIGNAL],
    recovery_path:
      'reconcile the same intent; never retry as a new authority decision',
    purpose: 'challenge the current factor only for a pending bound elevation',
    resource_scope:
      'server-derived platform scope; no caller-selected tenant or school',
    duty_separation:
      'a session is ingress accountability, never signing authority',
    projection:
      'operation outcome only; no credentials or tenant business data',
    effect_time_revalidation: ['PROFILE'],
    boot_route_kind: 'BOOTSTRAP',
    boot_rule: 'TCB_ONLY',
    control_plane: {
      kind: 'PREREQUISITE',
      bindings: [
        {
          operation: 'control-plane:release-authority.admit-artifact',
          purpose: 'PLATFORM_RELEASE_CONTROL',
          extra_authority: 'LIVE_RELEASE_OWNER',
        },
        {
          operation: 'control-plane:release-authority.admit-profile',
          purpose: 'PLATFORM_RELEASE_CONTROL',
          extra_authority: 'LIVE_RELEASE_OWNER',
        },
        {
          operation: 'control-plane:release-authority.transition',
          purpose: 'PLATFORM_RELEASE_CONTROL',
          extra_authority: 'LIVE_RELEASE_OWNER',
        },
        {
          operation: 'control-plane:release-authority.recover',
          purpose: 'PLATFORM_RELEASE_CONTROL',
          extra_authority: 'LIVE_RELEASE_OWNER',
        },
        {
          operation: 'control-plane:release-authority.lookup',
          purpose: 'PLATFORM_RELEASE_CONTROL',
          extra_authority: 'LIVE_RELEASE_OWNER',
        },
        {
          operation: 'control-plane:platform.tenant.provision',
          purpose: 'PLATFORM_TENANT_LIFECYCLE',
          extra_authority: 'FIRST_SCHOOL_AND_PROVISION_GRANT',
        },
        {
          operation: 'control-plane:release-authority.change-cohort',
          purpose: 'PLATFORM_RELEASE_CONTROL',
          extra_authority: 'LIVE_RELEASE_OWNER',
        },
        {
          operation: 'identity.platform_administrator.invitation_issue',
          purpose: 'PLATFORM_ROLE_GRANT',
          extra_authority: 'FIRST_SCHOOL_AND_PROVISION_GRANT',
        },
      ],
    },
    semantic_digest: 'sem.v1:auth.bff.web_session_mfa_challenge',
  },
  {
    catalogue_operation_id: 'auth.bff.web_session_mfa_verify',
    operation_class: 'AUTHENTICATION_BFF',
    artifact_member: BACKEND_ARTIFACT_MEMBER,
    binding: 'POST /api/v1/auth/web-session/mfa/verify',
    client_versions: [],
    requirement_id: 'BP-RELEASE-TCB-001',
    acceptance_ids: ['BP-RELEASE-AC-007'],
    scope_kind: 'TENANT_SCHOOL',
    authentication_class: 'USER',
    dependencies: [],
    data_class: 'CREDENTIAL',
    effect_class: 'ZERO_OR_ONE',
    idempotency: 'INTENT_ID',
    gates: [
      'verified-v2-boot-policy',
      'bff-session-csrf',
      'operation-bound-step-up',
      'live-platform-grant',
    ],
    audit_policy: 'control-plane-admission-and-refusal-no-secrets',
    signals: [DENIAL_SIGNAL],
    recovery_path:
      'reconcile the same intent; never retry as a new authority decision',
    purpose: 'verify the current factor only for a pending bound elevation',
    resource_scope:
      'server-derived platform scope; no caller-selected tenant or school',
    duty_separation:
      'a session is ingress accountability, never signing authority',
    projection:
      'operation outcome only; no credentials or tenant business data',
    effect_time_revalidation: ['PROFILE'],
    boot_route_kind: 'BOOTSTRAP',
    boot_rule: 'TCB_ONLY',
    control_plane: {
      kind: 'PREREQUISITE',
      bindings: [
        {
          operation: 'control-plane:release-authority.admit-artifact',
          purpose: 'PLATFORM_RELEASE_CONTROL',
          extra_authority: 'LIVE_RELEASE_OWNER',
        },
        {
          operation: 'control-plane:release-authority.admit-profile',
          purpose: 'PLATFORM_RELEASE_CONTROL',
          extra_authority: 'LIVE_RELEASE_OWNER',
        },
        {
          operation: 'control-plane:release-authority.transition',
          purpose: 'PLATFORM_RELEASE_CONTROL',
          extra_authority: 'LIVE_RELEASE_OWNER',
        },
        {
          operation: 'control-plane:release-authority.recover',
          purpose: 'PLATFORM_RELEASE_CONTROL',
          extra_authority: 'LIVE_RELEASE_OWNER',
        },
        {
          operation: 'control-plane:release-authority.lookup',
          purpose: 'PLATFORM_RELEASE_CONTROL',
          extra_authority: 'LIVE_RELEASE_OWNER',
        },
        {
          operation: 'control-plane:platform.tenant.provision',
          purpose: 'PLATFORM_TENANT_LIFECYCLE',
          extra_authority: 'FIRST_SCHOOL_AND_PROVISION_GRANT',
        },
        {
          operation: 'control-plane:release-authority.change-cohort',
          purpose: 'PLATFORM_RELEASE_CONTROL',
          extra_authority: 'LIVE_RELEASE_OWNER',
        },
        {
          operation: 'identity.platform_administrator.invitation_issue',
          purpose: 'PLATFORM_ROLE_GRANT',
          extra_authority: 'FIRST_SCHOOL_AND_PROVISION_GRANT',
        },
      ],
    },
    semantic_digest: 'sem.v1:auth.bff.web_session_mfa_verify',
  },
  {
    catalogue_operation_id: 'auth.bff.web_session_mfa_factors',
    operation_class: 'AUTHENTICATION_BFF',
    artifact_member: BACKEND_ARTIFACT_MEMBER,
    binding: 'GET /api/v1/auth/web-session/mfa/factors',
    client_versions: [],
    requirement_id: 'BP-IDENTITY-MFA-001',
    acceptance_ids: ['BP-RELEASE-AC-007'],
    scope_kind: 'TENANT_SCHOOL',
    authentication_class: 'USER',
    dependencies: [],
    data_class: 'CREDENTIAL',
    effect_class: 'NONE',
    idempotency: 'NONE',
    gates: ['throttle-auth', 'bff-intake', 'manifest-admission'],
    audit_policy: 'denial-audited-no-payload',
    signals: [DENIAL_SIGNAL],
    recovery_path: 'stateless read of own active factor references',
    purpose: 'list current session principal factors before MFA proof',
    resource_scope: 'durable school relationship and caller session only',
    duty_separation: 'read-only; no factor material',
    projection: 'own factor references only; no provider token',
    effect_time_revalidation: ['PROFILE'],
    boot_route_kind: 'AUTHENTICATION',
    boot_rule: 'PRE_PRINCIPAL_THROTTLED',
    semantic_digest: 'sem.v1:auth.bff.web_session_mfa_factors',
  },
  {
    catalogue_operation_id: 'auth.bff.web_session_mfa_enroll',
    operation_class: 'AUTHENTICATION_BFF',
    artifact_member: BACKEND_ARTIFACT_MEMBER,
    binding: 'POST /api/v1/auth/web-session/mfa/enroll',
    client_versions: [],
    requirement_id: 'BP-IDENTITY-MFA-001',
    acceptance_ids: ['BP-RELEASE-AC-007'],
    scope_kind: 'TENANT_SCHOOL',
    authentication_class: 'USER',
    dependencies: [],
    data_class: 'CREDENTIAL',
    effect_class: 'ZERO_OR_ONE',
    idempotency: 'INTENT_ID',
    gates: ['throttle-auth', 'bff-session-csrf', 'manifest-admission'],
    audit_policy: 'denial-audited-no-payload',
    signals: [DENIAL_SIGNAL],
    recovery_path: 'resume the same session-bound enrollment intent',
    purpose:
      'enroll a factor for the current session principal before MFA proof',
    resource_scope: 'durable school relationship and caller session only',
    duty_separation: 'pending factor requires verification before activation',
    projection:
      'session-bound pending factor and enrollment URI; no provider token',
    effect_time_revalidation: ['PROFILE'],
    boot_route_kind: 'AUTHENTICATION',
    boot_rule: 'PRE_PRINCIPAL_THROTTLED',
    semantic_digest: 'sem.v1:auth.bff.web_session_mfa_enroll',
  },
  {
    catalogue_operation_id: 'auth.bff.web_session_mfa_replace',
    operation_class: 'AUTHENTICATION_BFF',
    artifact_member: BACKEND_ARTIFACT_MEMBER,
    binding: 'POST /api/v1/auth/web-session/mfa/replace',
    client_versions: [],
    requirement_id: 'BP-IDENTITY-MFA-001',
    acceptance_ids: ['BP-RELEASE-AC-007'],
    scope_kind: 'TENANT_SCHOOL',
    authentication_class: 'USER',
    dependencies: [],
    data_class: 'CREDENTIAL',
    effect_class: 'ZERO_OR_ONE',
    idempotency: 'INTENT_ID',
    gates: [
      'throttle-auth',
      'bff-session-csrf',
      'manifest-admission',
      'operation-bound-step-up',
    ],
    audit_policy: 'denial-audited-no-payload',
    signals: [DENIAL_SIGNAL],
    recovery_path: 'resume the same session-bound replacement intent',
    purpose: 'replace an owned factor after FACTOR_CHANGE elevation',
    resource_scope: 'durable school relationship and caller session only',
    duty_separation: 'replacement requires elevation and verification',
    projection:
      'session-bound pending factor and enrollment URI; no provider token',
    effect_time_revalidation: ['PROFILE'],
    boot_route_kind: 'AUTHENTICATION',
    boot_rule: 'PRE_PRINCIPAL_THROTTLED',
    semantic_digest: 'sem.v1:auth.bff.web_session_mfa_replace',
  },
  // ------------------------------- BOOTSTRAP / release control (FR-012, FR-015)
  {
    catalogue_operation_id: 'release.control.admit_manifest',
    deny_only: true,
    operation_class: 'RELEASE_CONTROL',
    artifact_member: BACKEND_ARTIFACT_MEMBER,
    binding: 'POST /api/v1/release-control/admissions',
    client_versions: [],
    requirement_id: 'BP-RELEASE-TCB-001',
    acceptance_ids: ['BP-RELEASE-AC-007', 'BP-BLUEPRINT-0020-R01-AC-001'],
    scope_kind: 'CONTROL_PLANE',
    authentication_class: 'CONTROL_PLANE',
    dependencies: [],
    data_class: 'CONTROL_PLANE',
    effect_class: 'ZERO_OR_ONE',
    idempotency: 'INTENT_ID',
    gates: ['operator-role', 'bff-channel', 'boot-policy'],
    audit_policy: 'release_admission_receipts',
    signals: [DENIAL_SIGNAL, 'release_admission_refused_total'],
    recovery_path:
      'append-only manifest row plus receipt; lost response reconciles via receipts',
    purpose: 'admit a signed release manifest into the store (not activation)',
    resource_scope: 'release control plane only',
    duty_separation:
      'manifest signers are not the admitting operator; a manifest never chooses its own root',
    projection: 'receipt only',
    effect_time_revalidation: ['PROFILE'],
    boot_route_kind: 'BOOTSTRAP',
    boot_rule: 'TCB_ONLY',
    semantic_digest: 'sem.v1:release.control.admit_manifest',
  },
  {
    catalogue_operation_id: 'release.control.activate_manifest',
    deny_only: true,
    operation_class: 'RELEASE_CONTROL',
    artifact_member: BACKEND_ARTIFACT_MEMBER,
    binding: 'POST /api/v1/release-control/activations',
    client_versions: [],
    requirement_id: 'BP-RELEASE-TCB-001',
    acceptance_ids: ['BP-RELEASE-AC-007', 'BP-BLUEPRINT-0020-R01-AC-001'],
    scope_kind: 'CONTROL_PLANE',
    authentication_class: 'CONTROL_PLANE',
    dependencies: ['release.control.admit_manifest'],
    data_class: 'CONTROL_PLANE',
    effect_class: 'ZERO_OR_ONE',
    idempotency: 'INTENT_ID',
    gates: [
      'operator-role',
      'bff-channel',
      'boot-policy',
      'compare-and-swap-generation',
    ],
    audit_policy: 'release_admission_receipts',
    signals: [DENIAL_SIGNAL, 'release_activation_refused_total'],
    recovery_path:
      'compare-and-swap on generation; lost response reconciles via receipts',
    purpose: 'activate one admitted manifest generation',
    resource_scope: 'release control plane only',
    duty_separation:
      'activation needs a separately admitted manifest and the boot policy',
    projection: 'receipt only',
    effect_time_revalidation: ['PROFILE'],
    boot_route_kind: 'BOOTSTRAP',
    boot_rule: 'TCB_ONLY',
    semantic_digest: 'sem.v1:release.control.activate_manifest',
  },
  {
    catalogue_operation_id: 'release.control.rollback_manifest',
    deny_only: true,
    operation_class: 'RELEASE_CONTROL',
    artifact_member: BACKEND_ARTIFACT_MEMBER,
    binding: 'POST /api/v1/release-control/rollbacks',
    client_versions: [],
    requirement_id: 'BP-RELEASE-TCB-001',
    acceptance_ids: ['BP-RELEASE-AC-007', 'BP-BLUEPRINT-0020-R01-AC-001'],
    scope_kind: 'CONTROL_PLANE',
    authentication_class: 'CONTROL_PLANE',
    dependencies: ['release.control.activate_manifest'],
    data_class: 'CONTROL_PLANE',
    effect_class: 'ZERO_OR_ONE',
    idempotency: 'INTENT_ID',
    gates: [
      'operator-role',
      'bff-channel',
      'boot-policy',
      'compare-and-swap-generation',
    ],
    audit_policy: 'release_admission_receipts',
    signals: [DENIAL_SIGNAL, 'release_rollback_refused_total'],
    recovery_path:
      're-admit the previous compatible manifest; never route an incompatible client',
    purpose: 're-activate a previous compatible manifest generation',
    resource_scope: 'release control plane only',
    duty_separation: 'rollback target must be an admitted, compatible manifest',
    projection: 'receipt only',
    effect_time_revalidation: ['PROFILE'],
    boot_route_kind: 'BOOTSTRAP',
    boot_rule: 'TCB_ONLY',
    semantic_digest: 'sem.v1:release.control.rollback_manifest',
  },
  // -------------------------------------------- EMERGENCY_DISABLE (FR-012/015)
  {
    catalogue_operation_id: 'release.control.emergency_disable',
    deny_only: true,
    operation_class: 'RELEASE_CONTROL',
    artifact_member: BACKEND_ARTIFACT_MEMBER,
    binding: 'POST /api/v1/release-control/emergency-disable',
    client_versions: [],
    requirement_id: 'BP-RELEASE-TCB-001',
    acceptance_ids: ['BP-RELEASE-AC-007', 'BP-BLUEPRINT-0020-R03-AC-001'],
    scope_kind: 'CONTROL_PLANE',
    authentication_class: 'CONTROL_PLANE',
    dependencies: [],
    data_class: 'CONTROL_PLANE',
    effect_class: 'ZERO_OR_ONE',
    idempotency: 'INTENT_ID',
    gates: ['operator-role', 'bff-channel', 'pre-admitted-local-policy'],
    audit_policy: 'release_admission_receipts',
    signals: [DENIAL_SIGNAL, 'release_emergency_disable_total'],
    recovery_path: 'cleared only by a committed activation',
    purpose: 'disable every product operation without the key registry',
    resource_scope: 'release control plane only',
    duty_separation: 'can only remove availability; never enables an operation',
    projection: 'receipt only',
    effect_time_revalidation: ['PROFILE'],
    boot_route_kind: 'EMERGENCY_DISABLE',
    boot_rule: 'OPERATOR_LOCAL_POLICY',
    semantic_digest: 'sem.v1:release.control.emergency_disable',
  },
  // --------------------------------------------- RECONCILIATION (FR-012/013)
  {
    catalogue_operation_id: 'release.control.list_receipts',
    deny_only: true,
    operation_class: 'RELEASE_CONTROL',
    artifact_member: BACKEND_ARTIFACT_MEMBER,
    binding: 'GET /api/v1/release-control/receipts',
    client_versions: [],
    requirement_id: 'BP-RELEASE-TCB-001',
    acceptance_ids: ['BP-RELEASE-AC-007'],
    scope_kind: 'CONTROL_PLANE',
    authentication_class: 'CONTROL_PLANE',
    dependencies: [],
    data_class: 'CONTROL_PLANE',
    effect_class: 'NONE',
    idempotency: 'NONE',
    gates: ['operator-role', 'bff-channel', 'pre-admitted-local-policy'],
    audit_policy: 'denial-audited-no-payload',
    signals: [DENIAL_SIGNAL],
    recovery_path:
      'read-only; used to reconcile a lost release-control response',
    purpose: 'reconcile release-control intents whose response was lost',
    resource_scope: 'release control plane receipts only',
    duty_separation: 'read-only',
    projection: 'receipt rows without manifest bodies',
    effect_time_revalidation: ['PROFILE'],
    boot_route_kind: 'RECONCILIATION',
    boot_rule: 'OPERATOR_LOCAL_POLICY',
    semantic_digest: 'sem.v1:release.control.list_receipts',
  },
  {
    catalogue_operation_id: 'sync.reconciliation.conflict_read',
    operation_class: 'RECONCILIATION_RECOVERY',
    artifact_member: BACKEND_ARTIFACT_MEMBER,
    binding: 'GET /api/v1/sync/conflicts/:table/:id',
    client_versions: [],
    requirement_id: 'BP-RELEASE-TCB-001',
    acceptance_ids: ['BP-RELEASE-AC-007', 'BP-BLUEPRINT-0386-R01-AC-001'],
    scope_kind: 'TENANT_SCHOOL_RESOURCE',
    authentication_class: 'RECONCILIATION',
    dependencies: [],
    data_class: 'TENANT_RECORD',
    effect_class: 'NONE',
    idempotency: 'NONE',
    gates: ['supabase-session', 'tenant-school-predicate', 'sync-tenant-scope'],
    audit_policy: 'denial-audited-no-payload',
    signals: [DENIAL_SIGNAL],
    recovery_path:
      'read-only; stays reachable under emergency disable and TCB fault',
    purpose:
      'read the server copy of a conflicting record to resolve an initiated effect',
    resource_scope: 'one record inside the caller tenant and leaf school',
    duty_separation:
      'read-only; resolving the conflict is a separate catalogued operation',
    projection: 'the caller-visible projection of the conflicting record',
    effect_time_revalidation: ['RELATIONSHIP', 'ENTITLEMENT'],
    boot_route_kind: 'RECONCILIATION',
    boot_rule: 'RECONCILE_INITIATED_ONLY',
    semantic_digest: 'sem.v1:sync.reconciliation.conflict_read',
  },
  // ------------------- FEATURE 18 finance bindings (23 catalogue rows)
  //
  // FINANCE_ADJUSTMENTS_OPERATIONS (finance-adjustments.catalogue.ts) declares every
  // id below; each row keeps its own requirement and acceptance ids. Every row is
  // release DISABLED and carries a PENDING global-acceptance cell, so this listing
  // only names the binding; it does not admit it.

  financeOperation({
    id: 'finance.settlement.record_manual',
    binding: 'POST /api/v1/finance/settlements/manual',
    requirement: 'BP-FIN-MANUAL-SETTLEMENT-001',
    effect: 'ZERO_OR_ONE',
    gates: F18_WRITE_GATES,
    purpose:
      'record one manual cash or bank settlement with the receipt/reference evidence the school holds',
    resourceScope:
      'one settlement and its evidence inside the caller tenant and leaf school',
    dutySeparation:
      'the preparer of a correction or reversal cannot decide that same correction or reversal',
    projection:
      'the recorded settlement, its evidence reference and its unallocated remainder',
    recovery:
      'intent replay returns the recorded settlement; a lost response stays indeterminate, never a second receipt',
    signal: 'finance_settlement_recorded_total',
  }),
  financeOperation({
    id: 'finance.settlement.get',
    binding: 'GET /api/v1/finance/settlements/:id',
    requirement: 'BP-FIN-MANUAL-SETTLEMENT-001',
    effect: 'NONE',
    gates: F18_READ_GATES,
    purpose:
      'read one manual settlement with its receipt evidence and allocation state',
    resourceScope: 'one settlement inside the caller tenant and leaf school',
    dutySeparation:
      'read-only; recording, allocation and reversal are separate catalogued operations',
    projection:
      'the settlement, its evidence reference and its allocation remainder',
    recovery: 'stateless read; no effect to replay',
    signal: 'finance_settlement_read_total',
  }),
  financeOperation({
    id: 'finance.correction.prepare',
    binding: 'POST /api/v1/finance/corrections',
    requirement: 'BP-FIN-CORRECTION-001',
    effect: 'ZERO_OR_ONE',
    gates: F18_WRITE_GATES,
    purpose:
      'append one balanced financial correction with its reason and evidence',
    resourceScope:
      'one correction against the settlement or obligation it names, inside the caller scope',
    dutySeparation: 'the preparer cannot approve the same correction',
    projection: 'the appended correction, its reason and its approval state',
    recovery:
      'intent replay returns the appended correction; a partial append is refused, never rounded to success',
    signal: 'finance_correction_appended_total',
  }),
  financeOperation({
    id: 'finance.correction.approve',
    binding: 'POST /api/v1/finance/corrections/:id/approve',
    requirement: 'BP-FIN-CORRECTION-001',
    effect: 'ZERO_OR_ONE',
    gates: F18_WRITE_GATES,
    purpose:
      'approve one prepared financial correction as a distinct finance approver',
    resourceScope:
      'one prepared correction inside the caller tenant and leaf school',
    dutySeparation: 'the approver is never the preparer of the same correction',
    projection: 'the recorded approval; the corrected balance moves once',
    recovery:
      'intent replay returns the recorded approval; the balance moves at most once',
    signal: 'finance_correction_approved_total',
  }),
  financeOperation({
    id: 'finance.correction.list',
    binding: 'GET /api/v1/finance/corrections',
    requirement: 'BP-FIN-CORRECTION-001',
    effect: 'NONE',
    gates: F18_READ_GATES,
    purpose: 'list corrections for the caller school with their approval state',
    resourceScope: 'correction rows inside the caller tenant and leaf school',
    dutySeparation:
      'read-only; preparing and approving are separate catalogued operations',
    projection: "correction headers without another school's rows",
    recovery: 'stateless read; no effect to replay',
    signal: 'finance_correction_read_total',
  }),
  financeOperation({
    id: 'finance.correction.get',
    binding: 'GET /api/v1/finance/corrections/:id',
    requirement: 'BP-FIN-CORRECTION-001',
    effect: 'NONE',
    gates: F18_READ_GATES,
    purpose: 'read one correction with its reason, lines and approval state',
    resourceScope: 'one correction inside the caller tenant and leaf school',
    dutySeparation: 'read-only',
    projection: 'the correction with its balanced lines',
    recovery: 'stateless read; no effect to replay',
    signal: 'finance_correction_read_total',
  }),
  financeOperation({
    id: 'finance.report.view',
    binding: 'GET /api/v1/finance/ledger-reports/:kind',
    requirement: 'BP-FIN-VIEW-001',
    effect: 'NONE',
    gates: F18_READ_GATES,
    purpose: 'read one financial report projection for the caller school',
    resourceScope:
      'report rows inside the caller tenant and leaf school for one currency grouping',
    dutySeparation:
      'read-only; totals are currency-grouped and pending is never reported as settled',
    projection: 'currency-grouped totals with pending separated from settled',
    recovery: 'stateless read; no effect to replay',
    signal: 'finance_report_read_total',
  }),
  financeOperation({
    id: 'finance.export.generate',
    binding: 'POST /api/v1/finance/exports',
    requirement: 'BP-FIN-EXPORT-001',
    effect: 'ZERO_OR_ONE',
    gates: F18_WRITE_GATES,
    purpose:
      'generate one financial export under the caller school data class and retention rules',
    resourceScope:
      'one export artifact over the caller tenant and leaf school rows',
    dutySeparation:
      'the requester cannot widen the export beyond their own scope or read another school',
    projection:
      'the export identity and status only; bytes are delivered through the export capability',
    recovery:
      'intent replay returns the same export identity; a lost response is reconciled by id',
    signal: 'finance_export_generated_total',
  }),
  financeOperation({
    id: 'finance.export.retrieve',
    binding: 'GET /api/v1/finance/exports/:id',
    requirement: 'BP-FIN-EXPORT-001',
    effect: 'NONE',
    gates: F18_READ_GATES,
    purpose: 'retrieve one previously generated export artifact',
    resourceScope:
      'one export artifact the caller requested inside their scope',
    dutySeparation: 'read-only; retrieval never recreates or extends an export',
    projection: 'the export artifact bytes or its signed capability reference',
    recovery: 'stateless read of an existing artifact',
    signal: 'finance_export_read_total',
  }),
  financeOperation({
    id: 'finance.export.revoke',
    binding: 'POST /api/v1/finance/exports/:id/revoke',
    requirement: 'BP-FIN-EXPORT-001',
    effect: 'ZERO_OR_ONE',
    gates: F18_WRITE_GATES,
    purpose: 'revoke one generated export so its capability stops resolving',
    resourceScope:
      'one export artifact inside the caller tenant and leaf school',
    dutySeparation: 'revocation needs the same authority as generation',
    projection: 'revocation receipt only',
    recovery:
      'intent replay returns the recorded revocation; revocation is idempotent',
    signal: 'finance_export_revoked_total',
  }),
  financeOperation({
    id: 'finance.approval_policy.prepare',
    binding: 'POST /api/v1/finance/approval-policies',
    requirement: 'BP-FINANCE-APPROVAL-POLICY-001',
    effect: 'ZERO_OR_ONE',
    gates: F18_WRITE_GATES,
    purpose: 'prepare one school approval policy version with its thresholds',
    resourceScope: 'one policy version for the caller school',
    dutySeparation: 'the preparer cannot approve the same policy version',
    projection: 'the prepared policy version and its state',
    recovery:
      'intent replay returns the same version; a concurrent prepare fails the compare-and-set',
    signal: 'finance_policy_prepared_total',
  }),
  financeOperation({
    id: 'finance.approval_policy.approve',
    binding: 'POST /api/v1/finance/approval-policies/:id/approve',
    requirement: 'BP-FINANCE-APPROVAL-POLICY-001',
    effect: 'ZERO_OR_ONE',
    gates: F18_WRITE_GATES,
    purpose: 'approve one prepared approval policy version',
    resourceScope: 'one prepared policy version for the caller school',
    dutySeparation: 'the approver is never the preparer of the same version',
    projection: 'the approved policy version and its effective state',
    recovery:
      'intent replay returns the recorded approval; the version activates once',
    signal: 'finance_policy_approved_total',
  }),
  financeOperation({
    id: 'finance.collection_policy.prepare',
    binding: 'POST /api/v1/finance/collection-policies',
    requirement: 'BP-FINANCE-DEBT-ACTION-001',
    effect: 'ZERO_OR_ONE',
    gates: F18_WRITE_GATES,
    purpose: 'prepare one school debt-action policy version',
    resourceScope: 'one policy version for the caller school',
    dutySeparation: 'the preparer cannot approve the same policy version',
    projection: 'the prepared policy version and its state',
    recovery:
      'intent replay returns the same version; a concurrent prepare fails the compare-and-set',
    signal: 'finance_collection_policy_prepared_total',
  }),
  financeOperation({
    id: 'finance.plan_agreement.propose',
    binding: 'POST /api/v1/finance/plan-agreements',
    requirement: 'BP-FINANCE-PAYMENT-PLAN-001',
    effect: 'ZERO_OR_ONE',
    gates: F18_WRITE_GATES,
    purpose: 'propose one payment-plan agreement over named obligations',
    resourceScope:
      'one agreement for the named obligations inside the caller tenant and leaf school',
    dutySeparation:
      "the proposer cannot accept the same agreement on the school's behalf",
    projection: 'the proposed agreement and its installment schedule',
    recovery:
      'intent replay returns the same agreement; a lost response is reconciled by id',
    signal: 'finance_plan_agreement_proposed_total',
  }),
  financeOperation({
    id: 'finance.plan_agreement.accept',
    binding: 'POST /api/v1/finance/plan-agreements/:id/accept',
    requirement: 'BP-FINANCE-PAYMENT-PLAN-001',
    effect: 'ZERO_OR_ONE',
    gates: F18_WRITE_GATES,
    purpose: 'accept one proposed payment-plan agreement',
    resourceScope:
      'one proposed agreement inside the caller tenant and leaf school',
    dutySeparation: 'acceptance is a distinct act from proposing the agreement',
    projection: 'the accepted agreement and its active schedule',
    recovery:
      'intent replay returns the recorded acceptance; the schedule activates once',
    signal: 'finance_plan_agreement_accepted_total',
  }),
  financeOperation({
    id: 'finance.plan_agreement.renegotiate',
    binding: 'POST /api/v1/finance/plan-agreements/:id/renegotiate',
    requirement: 'BP-FINANCE-PAYMENT-PLAN-001',
    effect: 'ZERO_OR_ONE',
    gates: F18_WRITE_GATES,
    purpose: 'renegotiate one active agreement into a new version',
    resourceScope:
      'one active agreement inside the caller tenant and leaf school',
    dutySeparation:
      'a renegotiation needs the same separation as the original agreement',
    projection: 'the replacement agreement version and its state',
    recovery:
      'intent replay returns the same replacement version; the prior version stays auditable',
    signal: 'finance_plan_agreement_renegotiated_total',
  }),
  financeOperation({
    id: 'finance.plan_agreement.missed',
    binding: 'POST /api/v1/finance/plan-agreements/:id/missed-installment',
    requirement: 'BP-FINANCE-PAYMENT-PLAN-001',
    effect: 'ZERO_OR_ONE',
    gates: F18_WRITE_GATES,
    purpose: 'record one missed installment against an active agreement',
    resourceScope:
      'one agreement installment inside the caller tenant and leaf school',
    dutySeparation:
      'recording a miss grants no authority to charge or to change the plan',
    projection: 'the recorded miss and the resulting plan state',
    recovery:
      'intent replay returns the recorded miss; a repeat is the same record',
    signal: 'finance_plan_missed_total',
  }),
  financeOperation({
    id: 'finance.plan_referral.create',
    binding: 'POST /api/v1/finance/plan-agreements/:id/referrals',
    requirement: 'BP-FINANCE-PAYMENT-PLAN-001',
    effect: 'ZERO_OR_ONE',
    gates: F18_WRITE_GATES,
    purpose:
      'refer one payment-plan case to one named recipient for support or aid',
    resourceScope:
      'one agreement inside the caller tenant and leaf school, one named recipient',
    dutySeparation:
      'the recipient is never the authorising actor and gains no plan, payer or finance authority',
    projection:
      'the referral record: plan, purpose, recipient, authority, created and revoked times',
    recovery:
      'intent replay returns the same referral; a reused intent with a different body is refused',
    signal: 'finance_plan_referral_created_total',
  }),
  financeOperation({
    id: 'finance.plan_referral.revoke',
    binding: 'POST /api/v1/finance/plan-referrals/:id/revoke',
    requirement: 'BP-FINANCE-PAYMENT-PLAN-001',
    effect: 'ZERO_OR_ONE',
    gates: F18_WRITE_GATES,
    purpose: 'revoke one referral so its recipient can no longer read it',
    resourceScope: 'one referral inside the caller tenant and leaf school',
    dutySeparation:
      'revoking a referral changes neither the agreed plan history nor the learner access',
    projection: 'the referral record with its revoked time',
    recovery:
      'intent replay returns the recorded revocation; a second revocation is refused',
    signal: 'finance_plan_referral_revoked_total',
  }),
  financeOperation({
    id: 'finance.plan_referral.read',
    binding: 'GET /api/v1/finance/plan-referrals/:id',
    requirement: 'BP-FINANCE-PAYMENT-PLAN-001',
    effect: 'NONE',
    gates: F18_READ_GATES,
    purpose: 'the named recipient reads the minimum fields of one referral',
    resourceScope:
      'one un-revoked referral naming the caller inside the caller tenant and leaf school',
    dutySeparation:
      'read-only; the recipient sees no payer history, private terms or family finance evidence',
    projection:
      'referral id, purpose, learner id and created time; nothing else',
    recovery: 'stateless read; no effect to replay',
    signal: 'finance_plan_referral_read_total',
  }),
  financeOperation({
    id: 'aid.policy.publish',
    binding: 'POST /api/v1/aid/policies',
    requirement: 'BP-AID-POLICY-001',
    effect: 'ZERO_OR_ONE',
    gates: F18_WRITE_GATES,
    purpose: 'publish one financial-aid policy version for the caller school',
    resourceScope: 'one aid policy version for the caller school',
    dutySeparation:
      'publishing changes no recorded award; a decision is recorded by a reviewer who is not the applicant or a conflicted reviewer',
    projection: 'the published policy version and its state',
    recovery:
      'intent replay returns the same version; a concurrent publish fails the compare-and-set',
    signal: 'finance_aid_policy_published_total',
  }),
  financeOperation({
    id: 'aid.application.submit',
    binding: 'POST /api/v1/aid/applications',
    requirement: 'BP-AID-APPLICATION-001',
    effect: 'ZERO_OR_ONE',
    gates: F18_WRITE_GATES,
    purpose: 'submit one financial-aid application',
    resourceScope:
      'one application for the named learner inside the caller tenant and leaf school',
    dutySeparation: 'the submitter cannot decide their own application',
    projection: 'the submitted application and its state',
    recovery:
      'intent replay returns the same application; a partial submit is refused',
    signal: 'finance_aid_application_submitted_total',
  }),
  financeOperation({
    id: 'aid.decision.record',
    binding: 'POST /api/v1/aid/decisions',
    requirement: 'BP-AID-DECISION-001',
    effect: 'ZERO_OR_ONE',
    gates: F18_WRITE_GATES,
    purpose: 'record one financial-aid decision with its evidence and reason',
    resourceScope:
      'one application decision inside the caller tenant and leaf school',
    dutySeparation:
      'the decision maker is never the applicant or the submitter',
    projection: 'the recorded decision and its reason',
    recovery:
      'intent replay returns the recorded decision; a repeat is the same decision',
    signal: 'finance_aid_decision_recorded_total',
  }),
  financeOperation({
    id: 'aid.credit.apply',
    binding: 'POST /api/v1/aid/credits',
    requirement: 'BP-AID-CREDIT-001',
    effect: 'ZERO_OR_ONE',
    gates: F18_WRITE_GATES,
    purpose: 'apply one approved aid award as an exact ledger credit',
    resourceScope:
      'one exact credit against the named obligation inside the caller tenant and leaf school',
    dutySeparation:
      'an award creates no payment success; the credit is a distinct ledger fact',
    projection: 'the applied credit and the balance consequence',
    recovery:
      'intent replay returns the same credit; the balance moves at most once',
    signal: 'finance_aid_credit_applied_total',
  }),
  financeOperation({
    id: 'aid.award.sponsor_link',
    binding: 'POST /api/v1/aid/decisions/:id/sponsorships',
    requirement: 'BP-AID-CREDIT-001',
    effect: 'ZERO_OR_ONE',
    gates: F18_WRITE_GATES,
    purpose:
      'record which sponsor relationship funded one existing aid award, so a sponsor reads only its own funded credits',
    resourceScope:
      'one award and one live sponsor relationship of the award learner inside the caller tenant and leaf school',
    dutySeparation:
      'the link changes no amount, balance or ledger row; an award with no link is shown to no sponsor',
    projection: 'the link record id and its state only',
    recovery:
      'intent replay returns the same link; a second link of the same pair is refused',
    signal: 'finance_aid_sponsor_link_total',
  }),
  financeOperation({
    id: 'aid.award.sponsor_link_revoke',
    binding: 'POST /api/v1/aid/sponsorships/:id/revoke',
    requirement: 'BP-AID-CREDIT-001',
    effect: 'ZERO_OR_ONE',
    gates: F18_WRITE_GATES,
    purpose:
      'revoke one wrong sponsor link so its sponsor can no longer read the award credits',
    resourceScope: 'one sponsor link inside the caller tenant and leaf school',
    dutySeparation:
      'revoking a link changes no amount, balance or ledger row and never changes the link record',
    projection: 'the link record id and its revoked state only',
    recovery:
      'intent replay returns the recorded revocation; a second revocation is refused',
    signal: 'finance_aid_sponsor_link_revoked_total',
  }),
  financeOperation({
    id: 'aid.credit.sponsor_read',
    binding: 'GET /api/v1/aid/sponsor-credits',
    requirement: 'BP-AID-CREDIT-001',
    effect: 'NONE',
    gates: F18_READ_GATES,
    purpose:
      'a sponsor reads the minimum disclosure of the funded credits it holds a live relationship to',
    resourceScope:
      'credits of awards for learners the caller sponsors, inside the caller tenant and granted school',
    dutySeparation:
      'read-only; a sponsor reads no learner, payer, family or academic detail by funding a credit',
    projection:
      'award id, exact amount and currency, status and dates of each funded credit; no total',
    recovery: 'stateless read; no effect to replay',
    signal: 'finance_aid_sponsor_credit_read_total',
  }),
  financeOperation({
    id: 'aid.appeal.submit',
    binding: 'POST /api/v1/aid/appeals',
    requirement: 'BP-AID-APPEAL-001',
    effect: 'ZERO_OR_ONE',
    gates: F18_WRITE_GATES,
    purpose: 'submit one appeal against a recorded aid decision',
    resourceScope:
      'one appeal for one decision inside the caller tenant and leaf school',
    dutySeparation: 'the appellant cannot decide the appeal',
    projection: 'the submitted appeal and its state',
    recovery:
      'intent replay returns the same appeal; a partial submit is refused',
    signal: 'finance_aid_appeal_submitted_total',
  }),
  financeOperation({
    id: 'aid.appeal.decide',
    binding: 'POST /api/v1/aid/appeals/:id/decide',
    requirement: 'BP-AID-APPEAL-001',
    effect: 'ZERO_OR_ONE',
    gates: F18_WRITE_GATES,
    purpose: 'decide one submitted aid appeal with its reason',
    resourceScope: 'one appeal inside the caller tenant and leaf school',
    dutySeparation:
      'the decider is never the appellant or the original decision maker',
    projection: 'the recorded appeal decision and its reason',
    recovery:
      'intent replay returns the recorded decision; a repeat is the same outcome',
    signal: 'finance_aid_appeal_decided_total',
  }),
  // ------------------- FEATURE 19 finance bindings (21 catalogue rows)
  //
  // FINANCE_COLLECTION_OPERATION_CATALOGUE
  // (finance-collection/contracts/finance-collection-operation.catalogue.ts) declares
  // every id below. The three /payments entries are that feature's provider initiate,
  // reconcile and callback bindings (US-19.6, US-19.7).

  financeOperation({
    id: 'finance.fee_item.create',
    binding: 'POST /api/v1/finance/fee-items',
    requirement: 'BP-FEE-ITEM-001',
    effect: 'ZERO_OR_ONE',
    gates: F19_WRITE_GATES,
    purpose: 'create one fee item version with one exact currency',
    resourceScope:
      'the named school and academic period inside the caller tenant, re-checked in scope',
    dutySeparation:
      'the creator or last editor of a fee-policy draft cannot publish that draft',
    projection: 'the fee item version and its currency',
    recovery:
      'intent replay returns the same fee item version; a lost response is reconciled by id',
    signal: 'finance_fee_item_created_total',
  }),
  financeOperation({
    id: 'finance.fee_item.supersede',
    binding: 'POST /api/v1/finance/fee-items/:id/supersede',
    requirement: 'BP-FEE-ITEM-001',
    effect: 'ZERO_OR_ONE',
    gates: F19_WRITE_GATES,
    purpose:
      'supersede one fee item version by a new version under a compare-and-set',
    resourceScope:
      'one fee item version (path id) inside the caller tenant and leaf school',
    dutySeparation: 'superseding never edits the prior version in place',
    projection:
      'the superseding version and the retire marker of the prior version',
    recovery:
      'intent replay returns the same superseding version; a stale expected_version is refused',
    signal: 'finance_fee_item_superseded_total',
  }),
  financeOperation({
    id: 'finance.fee_policy_draft.create',
    binding: 'POST /api/v1/finance/fee-policy-drafts',
    requirement: 'BP-FEE-POLICY-DRAFT-001',
    effect: 'ZERO_OR_ONE',
    gates: F19_WRITE_GATES,
    purpose: 'create one fee-policy draft at version 1 for the caller school',
    resourceScope:
      'the caller school taken from the server session, never from the body',
    dutySeparation: 'the drafter cannot publish the same draft',
    projection: 'the draft identity and its version',
    recovery:
      'intent replay returns the same draft; a concurrent create fails the compare-and-set',
    signal: 'finance_fee_policy_draft_created_total',
  }),
  financeOperation({
    id: 'finance.fee_policy_draft.revise',
    binding: 'PATCH /api/v1/finance/fee-policy-drafts/:id',
    requirement: 'BP-FEE-POLICY-DRAFT-001',
    effect: 'ZERO_OR_ONE',
    gates: F19_WRITE_GATES,
    purpose:
      'revise one fee-policy draft into the next version under a compare-and-set',
    resourceScope:
      'one draft (path id) inside the caller tenant and leaf school',
    dutySeparation: 'the reviser cannot publish the same draft',
    projection: 'the new draft version',
    recovery:
      'intent replay returns the same new version; a stale expected_version is refused',
    signal: 'finance_fee_policy_draft_revised_total',
  }),
  financeOperation({
    id: 'finance.fee_policy.publish',
    binding: 'POST /api/v1/finance/fee-policy-drafts/:id/publish',
    requirement: 'BP-FEE-POLICY-PUBLISH-001',
    effect: 'ZERO_OR_ONE',
    gates: F19_WRITE_GATES,
    purpose: 'publish one frozen fee-policy version from a draft',
    resourceScope:
      'one draft (path id) inside the caller tenant and leaf school',
    dutySeparation:
      'a different finance approver publishes what the preparer drafted',
    projection:
      'the frozen policy version; a concurrent publish returns the same frozen version',
    recovery:
      'intent replay returns the frozen version; publishing freezes once and never mutates the draft',
    signal: 'finance_fee_policy_published_total',
    dependencies: ['finance.fee_policy_draft.create'],
  }),
  financeOperation({
    id: 'finance.obligation.batch.create',
    binding: 'POST /api/v1/finance/obligation-batches',
    requirement: 'BP-INVOICE-ISSUE-001',
    effect: 'ZERO_OR_ONE',
    gates: F19_WRITE_GATES,
    purpose:
      'issue learner obligations from one published fee version as one batch',
    resourceScope:
      'one batch over the frozen cohort inside the caller tenant and leaf school',
    dutySeparation:
      'issuing never marks funds as settled; each cohort member gets one obligation or one recorded refusal',
    projection:
      'the batch, its frozen cohort and the per-member outcome counts',
    recovery:
      'intent replay returns the same batch; members without an outcome stay visibly incomplete',
    signal: 'finance_obligation_batch_issued_total',
    dependencies: ['finance.fee_policy.publish'],
  }),
  financeOperation({
    id: 'finance.obligation.batch.resume',
    binding: 'POST /api/v1/finance/obligation-batches/:id/resume',
    requirement: 'BP-INVOICE-ISSUE-001',
    effect: 'ZERO_OR_ONE',
    gates: F19_WRITE_GATES,
    purpose: 'resume the remaining members of an incomplete obligation batch',
    resourceScope:
      'one batch (path id) inside the caller tenant and leaf school',
    dutySeparation: 'resume adds no new effect beyond the original batch graph',
    projection: 'the remaining per-member outcomes only',
    recovery:
      'the original batch digest applies; resume never expands the frozen cohort',
    signal: 'finance_obligation_batch_resumed_total',
    dependencies: ['finance.obligation.batch.create'],
  }),
  financeOperation({
    id: 'finance.settlement.allocate',
    binding: 'POST /api/v1/finance/settlements/:id/allocations',
    requirement: 'BP-PAYMENT-ALLOCATE-001',
    effect: 'ZERO_OR_ONE',
    gates: F19_WRITE_GATES,
    purpose:
      'allocate one manual settlement across obligations under an atomic headroom compare',
    resourceScope:
      'one settlement (path id) and its obligations inside the caller tenant and leaf school',
    dutySeparation:
      'allocation is an explicit preparer act; no automatic or default allocation exists',
    projection: 'the allocation set and the remaining unallocated amount',
    recovery:
      'intent replay returns the same allocation set; concurrent allocation never exceeds headroom',
    signal: 'finance_settlement_allocated_total',
    dependencies: ['finance.settlement.record_manual'],
  }),
  financeOperation({
    id: 'finance.credit.request',
    binding: 'POST /api/v1/finance/credits',
    requirement: 'BP-INVOICE-CREDIT-001',
    effect: 'ZERO_OR_ONE',
    gates: F19_WRITE_GATES,
    purpose: 'request one credit against a named obligation',
    resourceScope:
      'one obligation (body id) inside the caller tenant and leaf school',
    dutySeparation: 'the requester cannot decide the same credit',
    projection: 'the requested credit and its state',
    recovery:
      'intent replay returns the same request; a repeat is the same credit',
    signal: 'finance_credit_requested_total',
  }),
  financeOperation({
    id: 'finance.credit.decide',
    binding: 'POST /api/v1/finance/credits/:id/decision',
    requirement: 'BP-INVOICE-CREDIT-001',
    effect: 'ZERO_OR_ONE',
    gates: F19_WRITE_GATES,
    purpose: 'decide one requested credit as a distinct finance approver',
    resourceScope:
      'one credit (path id) inside the caller tenant and leaf school',
    dutySeparation: 'the decider is never the requester of the same credit',
    projection: 'the recorded decision and the balance consequence',
    recovery:
      'intent replay returns the recorded decision; the balance moves at most once',
    signal: 'finance_credit_decided_total',
    dependencies: ['finance.credit.request'],
  }),
  financeOperation({
    id: 'finance.waiver.request',
    binding: 'POST /api/v1/finance/waivers',
    requirement: 'BP-INVOICE-WAIVER-001',
    effect: 'ZERO_OR_ONE',
    gates: F19_WRITE_GATES,
    purpose: 'request one waiver against a named obligation',
    resourceScope:
      'one obligation (body id) inside the caller tenant and leaf school',
    dutySeparation: 'the requester cannot decide the same waiver',
    projection: 'the requested waiver and its state',
    recovery:
      'intent replay returns the same request; a repeat is the same waiver',
    signal: 'finance_waiver_requested_total',
  }),
  financeOperation({
    id: 'finance.waiver.decide',
    binding: 'POST /api/v1/finance/waivers/:id/decision',
    requirement: 'BP-INVOICE-WAIVER-001',
    effect: 'ZERO_OR_ONE',
    gates: F19_WRITE_GATES,
    purpose: 'decide one requested waiver as a distinct finance approver',
    resourceScope:
      'one waiver (path id) inside the caller tenant and leaf school',
    dutySeparation: 'the decider is never the requester of the same waiver',
    projection: 'the recorded decision and the balance consequence',
    recovery:
      'intent replay returns the recorded decision; the balance moves at most once',
    signal: 'finance_waiver_decided_total',
    dependencies: ['finance.waiver.request'],
  }),
  financeOperation({
    id: 'finance.provider.initiate',
    binding: 'POST /api/v1/payments/intents',
    requirement: 'BP-PAYMENT-INITIATE-001',
    effect: 'ZERO_OR_ONE',
    gates: PROVIDER_WRITE_GATES,
    purpose:
      'reserve and initiate one payment intent against one admitted provider operation and account',
    resourceScope:
      'one obligation (body id) against one admitted provider operation/account inside the caller tenant',
    dutySeparation:
      'initiation never settles; only the authenticated ledger transition settles',
    projection: 'the reserved intent and its server effect_id',
    recovery:
      'a lost initiation response stays indeterminate with the reservation retained; no second charge',
    signal: 'finance_provider_intent_initiated_total',
    revalidation: ['PROVIDER_GATE', 'ENTITLEMENT', 'PROFILE'],
  }),
  financeOperation({
    id: 'finance.provider.reconcile',
    binding: 'POST /api/v1/payments/intents/:id/reconcile',
    requirement: 'BP-PAYMENT-RECONCILE-001',
    effect: 'ZERO_OR_ONE',
    gates: PROVIDER_WRITE_GATES,
    purpose: 'reconcile one provider intent from authoritative provider status',
    resourceScope:
      'one provider intent (path id) inside the caller tenant and leaf school',
    dutySeparation:
      'reconciliation reads authoritative status and never starts a charge',
    projection: 'one recorded state transition of the existing intent',
    recovery:
      'intent replay returns the same transition; an unreadable provider stays indeterminate',
    signal: 'finance_provider_intent_reconciled_total',
    dependencies: ['finance.provider.initiate'],
    revalidation: ['PROVIDER_GATE', 'ENTITLEMENT', 'PROFILE'],
  }),
  financeOperation({
    id: 'finance.reversal.record',
    binding: 'POST /api/v1/finance/reversals',
    requirement: 'BP-PAYMENT-REVERSAL-001',
    effect: 'ZERO_OR_ONE',
    gates: F19_WRITE_GATES,
    purpose: 'record one requested reversal of a settlement',
    resourceScope:
      'one settlement (body id) inside the caller tenant and leaf school',
    dutySeparation: 'the requester cannot decide the same reversal',
    projection: 'the requested reversal and its state',
    recovery:
      'intent replay returns the same request; a repeat is the same reversal',
    signal: 'finance_reversal_requested_total',
  }),
  financeOperation({
    id: 'finance.reversal.decide',
    binding: 'POST /api/v1/finance/reversals/:id/decision',
    requirement: 'BP-PAYMENT-REVERSAL-001',
    effect: 'ZERO_OR_ONE',
    gates: F19_WRITE_GATES,
    purpose: 'decide one requested reversal as a distinct finance approver',
    resourceScope:
      'one reversal (path id) inside the caller tenant and leaf school',
    dutySeparation:
      'the approver is a finance approver who is not the preparer',
    projection: 'the recorded decision and the ledger consequence',
    recovery:
      'intent replay returns the recorded decision; the reversal applies at most once',
    signal: 'finance_reversal_decided_total',
    dependencies: ['finance.reversal.record'],
  }),
  financeOperation({
    id: 'finance.reversal.list',
    binding: 'GET /api/v1/finance/reversals',
    requirement: 'BP-PAYMENT-REVERSAL-001',
    effect: 'NONE',
    gates: F18_READ_GATES,
    purpose:
      'list reversal facts for the approver queue, filtered by status, in the caller scope',
    resourceScope:
      'reversal rows inside the caller tenant and leaf school (cursor page, max 100)',
    dutySeparation:
      'read-only; recording and deciding are separate catalogued operations',
    projection:
      'reversal headers with their status and version, no other school rows',
    recovery: 'stateless read; no effect to replay',
    signal: 'finance_reversal_read_total',
  }),
  financeOperation({
    id: 'finance.dispute.open',
    binding: 'POST /api/v1/finance/disputes',
    requirement: 'BP-PAYMENT-DISPUTE-001',
    effect: 'ZERO_OR_ONE',
    gates: F19_WRITE_GATES,
    purpose: 'open one dispute over a payment',
    resourceScope:
      'one payment (body id) inside the caller tenant and leaf school',
    dutySeparation: 'the opener cannot resolve the same dispute',
    projection: 'the open dispute and its state',
    recovery: 'intent replay returns the same open dispute',
    signal: 'finance_dispute_opened_total',
  }),
  financeOperation({
    id: 'finance.dispute.resolve',
    binding: 'POST /api/v1/finance/disputes/:id/resolution',
    requirement: 'BP-PAYMENT-DISPUTE-001',
    effect: 'ZERO_OR_ONE',
    gates: F19_WRITE_GATES,
    purpose: 'resolve one open dispute with its reason',
    resourceScope:
      'one dispute (path id) inside the caller tenant and leaf school',
    dutySeparation: 'the resolver is never the opener of the same dispute',
    projection: 'the recorded resolution and its ledger consequence',
    recovery:
      'intent replay returns the recorded resolution; the dispute resolves at most once',
    signal: 'finance_dispute_resolved_total',
    dependencies: ['finance.dispute.open'],
  }),
  financeOperation({
    id: 'finance.refund.request',
    binding: 'POST /api/v1/finance/refunds',
    requirement: 'BP-PAYMENT-REFUND-001',
    effect: 'ZERO_OR_ONE',
    gates: F19_WRITE_GATES,
    purpose: 'request one refund under a settlement headroom compare-and-set',
    resourceScope:
      'one settlement (body id) inside the caller tenant and leaf school',
    dutySeparation:
      'the requester cannot approve the same refund; a refund never exceeds captured headroom',
    projection: 'the requested refund and its state',
    recovery:
      'intent replay returns the same request; a lost response stays indeterminate, never a second refund',
    signal: 'finance_refund_requested_total',
  }),
  financeOperation({
    id: 'finance.due_policy.record',
    binding: 'POST /api/v1/finance/due-policies',
    requirement: 'BP-FINANCE-DUE-POLICY-001',
    effect: 'ZERO_OR_ONE',
    gates: F19_WRITE_GATES,
    purpose: 'record one due-policy version for the caller school',
    resourceScope: 'the caller school (body id), re-checked in scope',
    dutySeparation:
      'recording a due policy invents no fine or penalty the school has not supplied',
    projection: 'the due-policy version and its state',
    recovery:
      'intent replay returns the same version; a concurrent record fails the compare-and-set',
    signal: 'finance_due_policy_recorded_total',
  }),
  financeOperation({
    id: 'finance.provider.callback',
    binding: 'POST /api/v1/payments/providers/:operationId/callbacks',
    requirement: 'BP-PAYMENT-CALLBACK-001',
    effect: 'ZERO_OR_ONE',
    gates: PROVIDER_CALLBACK_GATES,
    purpose:
      'accept one authenticated provider callback for an admitted provider operation',
    resourceScope:
      'the ceremony bound to the authenticated provider event and its merchant account',
    dutySeparation:
      'the provider cannot choose the principal, tenant or school; a replay applies nothing',
    projection: 'the ceremony outcome only; no provider credential is returned',
    recovery:
      'a replayed callback returns the recorded outcome and applies nothing; an unknown outcome stays indeterminate',
    signal: 'finance_provider_callback_total',
    revalidation: ['PROVIDER_GATE', 'ENTITLEMENT', 'PROFILE'],
    providerCallback: true,
  }),

  // ------------------- ACADEMIC PUBLICATION READ-BACKS (feature 01, list A)
  academicPublicationRead({
    id: 'publication.grade.published.read',
    binding: 'GET /api/v1/academic-publication/grades/published',
    requirement: 'BP-GRADE-PUBLISH-001',
    acceptanceIds: [
      'BP-GRADE-PUBLISH-AC-001',
      'BP-BLUEPRINT-0055-R05-AC-001',
      'BP-BLUEPRINT-0177-R04-AC-001',
      'BP-BLUEPRINT-0182-R01-AC-001',
      'BP-BLUEPRINT-0317-R03-AC-001',
      'BP-BLUEPRINT-0474-R05-AC-001',
      'BP-BLUEPRINT-0659-R02-AC-001',
    ],
    purpose:
      'read back the current published projection of one assessment the caller school published',
    resourceScope:
      'published version rows of one assessment inside the caller tenant and leaf school',
    dutySeparation:
      'read-only; only the publish duty changes what this read returns, and it never returns a draft',
    projection:
      'published version rows and their state only; no rank, ability or risk field',
  }),
  // FR-022, DISABLED: BP-GRADE-PUBLICATION-LIST-001 is PENDING REGISTRATION
  // (ledger BM-242) and on no release list; the publish row is on list A.
  academicPublicationRead({
    id: 'publication.grade.awaiting.read',
    binding: 'GET /api/v1/academic-publication/grades/awaiting-publication',
    requirement: 'BP-GRADE-PUBLICATION-LIST-001',
    acceptanceIds: ['BP-GRADE-PUBLICATION-LIST-AC-001'],
    purpose:
      'list the approved, unpublished grade versions the publisher may publish',
    resourceScope:
      'newest approved version of each grade chain inside the caller tenant and leaf school',
    dutySeparation:
      'read-only; publishing stays its own operation and refuses the preparer',
    projection:
      'approved version rows with assessment, subject and learner display name of the caller school; no rank, ability or risk field',
  }),
  academicPublicationRead({
    id: 'publication.grade.history.read',
    binding: 'GET /api/v1/academic-publication/grades/history/:learnerId',
    requirement: 'BP-GRADE-APPROVE-001',
    acceptanceIds: [
      'BP-GRADE-APPROVE-AC-001',
      'BP-BLUEPRINT-0055-R04-AC-001',
      'BP-BLUEPRINT-0177-R03-AC-001',
      'BP-BLUEPRINT-0179-R01-AC-001',
      'BP-BLUEPRINT-0474-R04-AC-001',
    ],
    purpose:
      'read back the version history of one learner grade that the approve, correct and withdraw duties append',
    resourceScope:
      'version rows of one learner inside the caller tenant and leaf school',
    dutySeparation:
      'read-only; it appends no version — approve, correct and withdraw are separate catalogued operations',
    projection:
      'version rows newest first with their state and reason; no rank, ability or risk field',
  }),
  academicPublicationRead({
    id: 'publication.grade.draft.cohort.read',
    binding:
      'GET /api/v1/academic-publication/grades/drafts/:assessmentId/cohort',
    requirement: 'BP-GRADE-DRAFT-001',
    acceptanceIds: [
      'BP-GRADE-DRAFT-AC-001',
      'BP-BLUEPRINT-0055-R01-AC-001',
      'BP-BLUEPRINT-0176-R01-AC-001',
      'BP-BLUEPRINT-0178-R02-AC-001',
      'BP-BLUEPRINT-0184-R01-AC-001',
      'BP-BLUEPRINT-0185-R01-AC-001',
      'BP-BLUEPRINT-0317-R01-AC-001',
      'BP-BLUEPRINT-0474-R01-AC-001',
    ],
    purpose:
      'read back the roster the draft duty accepts and the newest version per listed learner for one assessment',
    resourceScope:
      'the draft roster of one assessment inside the caller tenant and leaf school, at most 100 learners per response',
    dutySeparation:
      'read-only; the draft duty alone changes what this read returns, and the draft grant admits no other duty read',
    projection:
      'roster labels, the exact maximum and each listed learner newest version; no rank, ability or risk field',
  }),
  // FR-023 (provisional): the teacher's way into list A row 30. Whether the
  // first-release manifest names it is the owner's (BM-028).
  academicPublicationRead({
    id: 'publication.grade.draft.assessments.read',
    binding: 'GET /api/v1/academic-publication/grades/draft-assessments',
    requirement: 'BP-GRADE-DRAFT-001',
    acceptanceIds: ['BP-GRADE-DRAFT-AC-001'],
    purpose:
      'list the assessments of the drafter own current teaching assignments, to open grade entry from',
    resourceScope:
      'assessments matching the caller current class and subject assignments inside the caller tenant and leaf school',
    dutySeparation:
      'read-only; assignment and definition change what this read returns, never the draft duty',
    projection:
      'assessment identifier, name, subject, class and maximum; no learner data',
  }),

  {
    catalogue_operation_id: 'academic.assessment_definition.list',
    operation_class: 'BUSINESS_HTTP',
    artifact_member: BACKEND_ARTIFACT_MEMBER,
    binding: 'GET /api/v1/academic/assessments',
    client_versions: [],
    requirement_id: 'BP-ASSESSMENT-DEFINITION-LIST-001',
    acceptance_ids: ['BP-ASSESSMENT-DEFINITION-LIST-AC-001'],
    scope_kind: 'TENANT_SCHOOL_RESOURCE',
    authentication_class: 'USER',
    dependencies: [],
    data_class: 'TENANT_ACADEMIC_RECORD',
    effect_class: 'NONE',
    idempotency: 'NONE',
    gates: [
      'supabase-session',
      'school-capability',
      'tenant-school-predicate',
      'manifest-admission',
    ],
    audit_policy: 'denial-audited-no-payload',
    signals: [DENIAL_SIGNAL],
    recovery_path: 'repeat the read after session or grant refresh',
    purpose: 'list the assessment definitions of one period to choose one',
    resource_scope:
      'definitions of one period at one school inside the session tenant; a grant-only teacher sees only assigned subject and cohort pairs; at most 100 per response',
    duty_separation: 'read-only; define and change are separate operations',
    projection: 'definition version views only; no learner or grade row',
    effect_time_revalidation: ['ENTITLEMENT', 'RELATIONSHIP', 'PROFILE'],
    semantic_digest: 'sem.v1:academic.assessment_definition.list',
  },
  {
    catalogue_operation_id: 'academic.assessment_assignment.list_mine',
    operation_class: 'BUSINESS_HTTP',
    artifact_member: BACKEND_ARTIFACT_MEMBER,
    binding: 'GET /api/v1/academic/assessment-assignments',
    client_versions: [],
    requirement_id: 'BP-ASSESSMENT-ASSIGNMENT-MINE-LIST-001',
    acceptance_ids: ['BP-ASSESSMENT-ASSIGNMENT-MINE-LIST-AC-001'],
    scope_kind: 'TENANT_SCHOOL_RESOURCE',
    authentication_class: 'USER',
    dependencies: [],
    data_class: 'TENANT_ACADEMIC_RECORD',
    effect_class: 'NONE',
    idempotency: 'NONE',
    gates: [
      'supabase-session',
      'school-capability',
      'tenant-school-predicate',
      'manifest-admission',
    ],
    audit_policy: 'denial-audited-no-payload',
    signals: [DENIAL_SIGNAL],
    recovery_path: 'repeat the read after session or grant refresh',
    purpose:
      "list the caller's own subject and cohort assignments to enter marks against",
    resource_scope:
      "the caller's own live assignments at one school inside the session tenant, at most 100 per page",
    duty_separation:
      'read-only; publishing, superseding and ending an assignment are separate operations',
    projection: "the caller's assignment ids with subject and cohort labels",
    effect_time_revalidation: ['ENTITLEMENT', 'RELATIONSHIP', 'PROFILE'],
    semantic_digest: 'sem.v1:academic.assessment_assignment.list_mine',
  },
  // The class form reads: the same literals as fragments/class-form.entries.ts.
  classFormEntry(
    'classes.class_form.class_list',
    'GET /api/v1/classes/form/classes',
    'CLASS',
    {
      purpose: 'list the classes of the granted school on the class form',
      projection:
        'class id, name, grade level, room, capacity, class teacher and enrolled count',
    },
  ),
  classFormEntry(
    'classes.class_form.grade_level_list',
    'GET /api/v1/classes/form/grade-levels',
    'GRADE-LEVEL',
    {
      purpose: 'offer the grade levels the class form chooses from',
      projection: 'grade level rows of the school and the tenant-wide ones',
    },
  ),
  // Learner roster batches: the same literals as fragments/learner-batch.entries.ts.
  learnerBatchEntry(
    'enrolment.batch.create',
    'POST /api/v1/enrollments/batches',
    'CREATE',
    true,
    {
      purpose: 'record one learner roster batch and its checked rows',
      recovery_path:
        'a repeat of the key with the same rows returns the stored batch; other rows answer a conflict',
      duty_separation: 'no enrolment is written until the commit operation',
    },
  ),
  learnerBatchEntry(
    'enrolment.batch.commit',
    'POST /api/v1/enrollments/batches/:batchId/commit',
    'COMMIT',
    true,
    {
      purpose: 'write the accepted rows of one checked batch',
      recovery_path:
        'the same intent returns the same outcome; an uncertain one is read back on the batch',
      duty_separation: 'creating and committing are separate operations',
    },
  ),
  learnerBatchEntry(
    'enrolment.batch.cancel',
    'POST /api/v1/enrollments/batches/:batchId/cancel',
    'CANCEL',
    true,
    {
      purpose: 'cancel one batch that has not committed',
      recovery_path: 'the same intent returns the same cancelled batch',
      duty_separation: 'cancelling writes no enrolment',
    },
  ),
  learnerBatchEntry(
    'enrolment.batch.item.supersede',
    'POST /api/v1/enrollments/batches/:batchId/items/:itemIndex/supersede',
    'ITEM-SUPERSEDE',
    true,
    {
      purpose: 'replace one row of a batch with a corrected row',
      recovery_path: 'the same intent returns the same replacement',
      duty_separation: 'the replaced row is kept',
    },
  ),
  learnerBatchEntry(
    'enrolment.batch.read',
    'GET /api/v1/enrollments/batches/:batchId',
    'READ',
    false,
    {
      purpose: 'read one batch and its counts',
      recovery_path: 'stateless read; no effect to replay',
      duty_separation: 'read-only',
    },
  ),
  learnerBatchEntry(
    'enrolment.batch.item.list',
    'GET /api/v1/enrollments/batches/:batchId/items',
    'ITEM-LIST',
    false,
    {
      purpose: 'read the checked rows of one batch',
      recovery_path: 'stateless read; no effect to replay',
      duty_separation: 'read-only',
    },
  ),
  // PENDING REGISTRATION (ledger BM-296): its own id, on no release list.
  academicPublicationRead({
    id: 'publication.grade.review_queue.read',
    binding: 'GET /api/v1/academic-publication/grades/review-queue',
    requirement: 'BP-GRADE-REVIEW-QUEUE-READ-001',
    acceptanceIds: ['BP-GRADE-REVIEW-QUEUE-READ-AC-001'],
    purpose:
      'read the submitted versions of one assessment that are waiting for review or approval',
    resourceScope:
      'non-draft version rows of one assessment inside the caller tenant and leaf school, at most 100 per response',
    dutySeparation:
      'read-only; moderation and decision are separate operations and a preparer is flagged on each row',
    projection:
      'version rows, review outcomes and policy stages; no rank, ability or risk field',
  }),

  // ------------------ LEARNER BATCH INPUT CHOICES (feature 96, INV-AUTHZ-046)
  //
  // The learner roster batch is a list A row (BP-LEARNER-ONBOARD-BATCH-001);
  // its only input reference read returns the academic years and class sections
  // a school administrator may choose, bound to that one live school grant. The
  // batch contract is register row BP-BLUEPRINT-0472-001 (the profile rows for
  // this batch are not register rows yet), so the entry carries that row and its
  // acceptance id. The route has no catalogued sibling: this entry follows the
  // same INV-AUTHZ-046 read classification as the feature 01 read-backs above.
  // Listing is not enabling: the binding is served only when the active
  // manifest admits its exact operation id.
  {
    catalogue_operation_id: 'enrolment.batch.options.read',
    operation_class: 'BUSINESS_HTTP',
    artifact_member: BACKEND_ARTIFACT_MEMBER,
    binding: 'GET /api/v1/enrollments/batches/options',
    client_versions: [],
    requirement_id: 'BP-BLUEPRINT-0472-001',
    acceptance_ids: ['BP-BLUEPRINT-0472-AC-001'],
    scope_kind: 'TENANT_SCHOOL_RESOURCE',
    authentication_class: 'USER',
    dependencies: [],
    data_class: 'TENANT_ACADEMIC_RECORD',
    effect_class: 'NONE',
    idempotency: 'NONE',
    gates: [
      'supabase-session',
      'release-applicability',
      'release-capability',
      'read-only',
      'tenant-school-predicate',
      'manifest-admission',
    ],
    audit_policy: 'denial-audited-no-payload',
    signals: [DENIAL_SIGNAL],
    recovery_path: 'stateless read; no effect to replay',
    purpose:
      'list the academic years and class sections a school administrator may choose for one learner roster batch',
    resource_scope:
      'academic years and class sections of the requested leaf school inside the caller tenant, at most 100 each',
    duty_separation:
      'read-only; batch create, commit, read, cancel and supersede are separate catalogued operations',
    projection:
      'reference choices only (id, label, period, capacity) plus truncation and cursor; no learner, grade or rank data',
    effect_time_revalidation: ['ENTITLEMENT', 'RELATIONSHIP', 'PROFILE'],
    semantic_digest: 'sem.v1:enrolment.batch.options.read',
  },

  // BP-SAAS-ACTIVATE-001: operator activation from approved written terms.
  // Publication admission never substitutes for the live platform grant,
  // current-session step-up, AAL2 or validation of the addressed tenant.
  {
    catalogue_operation_id: 'platform.tenant.subscription_activate',
    operation_class: 'BUSINESS_HTTP',
    artifact_member: BACKEND_ARTIFACT_MEMBER,
    binding: 'POST /api/v1/platform/tenants/:tenantId/subscriptions',
    client_versions: [],
    requirement_id: 'BP-SAAS-ACTIVATE-001',
    acceptance_ids: ['BP-SAAS-ACTIVATE-AC-001'],
    scope_kind: 'PUBLICATION',
    authentication_class: 'CONTROL_PLANE',
    dependencies: [],
    data_class: 'TENANT_SUBSCRIPTION_TERMS',
    effect_class: 'ZERO_OR_ONE',
    idempotency: 'INTENT_ID',
    gates: [
      'bff-session-csrf',
      'live-platform-grant',
      'recent-reauth',
      'aal2',
      'validated-tenant-leaf',
      'manifest-admission',
    ],
    audit_policy: 'atomic-terms-subscription-tenant-status-and-lifecycle-fact',
    signals: [DENIAL_SIGNAL],
    recovery_path:
      'same intent replays the recorded terms; pending collection evidence reconciles only the matching tenant and effect',
    purpose:
      'a live platform operator activates the one subscription from approved written terms under OWNER-COMMERCIAL-001',
    resource_scope:
      'deployment-target publication admission; the handler validates the addressed tenant and its tenant-specific approved offer before any effect',
    duty_separation:
      'live saas.activate platform grant and current-session AAL2 step-up; no client-selected price, entitlement end or unapproved offer',
    projection:
      'recorded subscription terms and the activated subscription view, or pending_evidence with no subscription',
    effect_time_revalidation: ['ENTITLEMENT', 'RELATIONSHIP', 'PROFILE'],
    semantic_digest: 'sem.v1:platform.tenant.subscription_activate',
  },
  {
    catalogue_operation_id: 'platform.tenant.activation_offers_read',
    operation_class: 'BUSINESS_HTTP',
    artifact_member: BACKEND_ARTIFACT_MEMBER,
    binding: 'GET /api/v1/platform/tenants/:tenantId/activation-offers',
    client_versions: [],
    requirement_id: 'BP-SAAS-ACTIVATE-001',
    acceptance_ids: ['BP-SAAS-ACTIVATE-AC-001'],
    scope_kind: 'PUBLICATION',
    authentication_class: 'CONTROL_PLANE',
    dependencies: [],
    data_class: 'TENANT_SUBSCRIPTION_TERMS',
    effect_class: 'NONE',
    idempotency: 'NONE',
    gates: [
      'bff-session-csrf',
      'live-platform-grant',
      'recent-reauth',
      'aal2',
      'validated-tenant-leaf',
      'manifest-admission',
    ],
    audit_policy:
      'redacted-authorization-denial-no-offer-or-tenant-identifiers',
    signals: [DENIAL_SIGNAL],
    recovery_path:
      'repeat the bounded read after connectivity or authorization recovery',
    purpose:
      'provide only the approved terms the addressed tenant may activate',
    resource_scope:
      'deployment-target publication admission; exact server-validated tenant and eligible_tenant_id predicate, at most 100 choices',
    duty_separation:
      'read-only live saas.activate platform grant and current-session AAL2 step-up; offer authoring and approval are separate operations',
    projection:
      'approved activation offer choices and terms digests, excluding intent and request digests, plus truncation',
    effect_time_revalidation: ['ENTITLEMENT', 'RELATIONSHIP', 'PROFILE'],
    semantic_digest: 'sem.v1:platform.tenant.activation_offers_read',
  },
  // The six platform pricing routes (FR-031, FR-032, FR-034), all DISABLED:
  // listing is not enabling. PlatformPricingModule serves them; a release
  // runtime refuses all six. Each cites its OWN requirement id, PENDING
  // REGISTRATION (ledger BM-242) and on no release list.
  {
    catalogue_operation_id: 'platform.pricing.version.list',
    operation_class: 'BUSINESS_HTTP',
    artifact_member: BACKEND_ARTIFACT_MEMBER,
    binding: 'GET /api/v1/platform/pricing/versions',
    client_versions: [],
    requirement_id: 'BP-PRICING-LIST-001',
    acceptance_ids: ['BP-PRICING-LIST-AC-001'],
    scope_kind: 'PUBLICATION',
    authentication_class: 'CONTROL_PLANE',
    dependencies: [],
    data_class: 'PLATFORM_PRICE_CATALOGUE',
    effect_class: 'NONE',
    idempotency: 'NONE',
    gates: [
      'supabase-session',
      'live-platform-grant',
      'catalogue-capability',
      'read-only',
      'manifest-admission',
    ],
    audit_policy: 'denial-audited-no-payload',
    signals: [DENIAL_SIGNAL],
    recovery_path: 'stateless read; no effect to replay',
    purpose:
      'list the price list, region map and trial terms versions and drafts',
    resource_scope: 'the platform price catalogue, keyset paged at 100 at most',
    duty_separation: 'only a live operator grant holding saas.catalog.manage',
    projection: 'the declared version page fields only',
    effect_time_revalidation: ['ENTITLEMENT', 'RELATIONSHIP', 'PROFILE'],
    deny_only: true,
    semantic_digest: 'sem.v1:platform.pricing.version.list',
  },
  {
    catalogue_operation_id: 'platform.pricing.version.in_force_read',
    operation_class: 'BUSINESS_HTTP',
    artifact_member: BACKEND_ARTIFACT_MEMBER,
    binding: 'GET /api/v1/platform/pricing/versions/in-force',
    client_versions: [],
    requirement_id: 'BP-PRICING-READ-001',
    acceptance_ids: ['BP-PRICING-READ-AC-001'],
    scope_kind: 'PUBLICATION',
    authentication_class: 'CONTROL_PLANE',
    dependencies: [],
    data_class: 'PLATFORM_PRICE_CATALOGUE',
    effect_class: 'NONE',
    idempotency: 'NONE',
    gates: [
      'supabase-session',
      'live-platform-grant',
      'catalogue-capability',
      'read-only',
      'manifest-admission',
    ],
    audit_policy: 'denial-audited-no-payload',
    signals: [DENIAL_SIGNAL],
    recovery_path: 'stateless read; no effect to replay',
    purpose: 'read the approved versions in force now',
    resource_scope:
      'the approved versions in force at the database transaction time',
    duty_separation: 'only a live operator grant holding saas.catalog.manage',
    projection: 'the declared in-force fields only',
    effect_time_revalidation: ['ENTITLEMENT', 'RELATIONSHIP', 'PROFILE'],
    deny_only: true,
    semantic_digest: 'sem.v1:platform.pricing.version.in_force_read',
  },
  {
    catalogue_operation_id: 'platform.pricing.version.draft',
    operation_class: 'BUSINESS_HTTP',
    artifact_member: BACKEND_ARTIFACT_MEMBER,
    binding: 'POST /api/v1/platform/pricing/versions',
    client_versions: [],
    requirement_id: 'BP-PRICING-DRAFT-001',
    acceptance_ids: ['BP-PRICING-DRAFT-AC-001'],
    scope_kind: 'PUBLICATION',
    authentication_class: 'CONTROL_PLANE',
    dependencies: [],
    data_class: 'PLATFORM_PRICE_CATALOGUE',
    effect_class: 'ZERO_OR_ONE',
    idempotency: 'INTENT_ID',
    gates: [
      'supabase-session',
      'live-platform-grant',
      'catalogue-capability',
      'aal2',
      'intent-idempotency',
      'manifest-admission',
    ],
    audit_policy: 'draft-row-with-actor-and-intent',
    signals: [DENIAL_SIGNAL],
    recovery_path:
      'intent replay returns the first draft; a reused key with another request is refused',
    purpose:
      'draft one price list, region map or trial terms version, not in force',
    resource_scope: 'one new draft of the platform price catalogue',
    duty_separation:
      'a live operator grant holding saas.catalog.manage; drafting never publishes',
    projection: 'the declared version fields only',
    effect_time_revalidation: ['ENTITLEMENT', 'RELATIONSHIP', 'PROFILE'],
    deny_only: true,
    semantic_digest: 'sem.v1:platform.pricing.version.draft',
  },
  {
    catalogue_operation_id: 'platform.pricing.version.approve',
    operation_class: 'BUSINESS_HTTP',
    artifact_member: BACKEND_ARTIFACT_MEMBER,
    binding: 'POST /api/v1/platform/pricing/versions/:draftId/approve',
    client_versions: [],
    requirement_id: 'BP-PRICING-APPROVE-001',
    acceptance_ids: ['BP-PRICING-APPROVE-AC-001'],
    scope_kind: 'PUBLICATION',
    authentication_class: 'CONTROL_PLANE',
    dependencies: [],
    data_class: 'PLATFORM_PRICE_CATALOGUE',
    effect_class: 'ZERO_OR_ONE',
    idempotency: 'INTENT_ID',
    gates: [
      'supabase-session',
      'live-platform-grant',
      'catalogue-capability',
      'aal2',
      'intent-idempotency',
      'manifest-admission',
    ],
    audit_policy: 'append-only-publication-and-approval-fact',
    signals: [DENIAL_SIGNAL],
    recovery_path:
      'intent replay returns the first approval; an approved version is only superseded',
    purpose: 'publish one draft by a second operator approval',
    resource_scope: 'one draft of the platform price catalogue',
    duty_separation:
      'a live operator grant holding saas.catalog.approve, never the drafter',
    projection: 'the declared version fields only',
    effect_time_revalidation: ['ENTITLEMENT', 'RELATIONSHIP', 'PROFILE'],
    deny_only: true,
    semantic_digest: 'sem.v1:platform.pricing.version.approve',
  },
  {
    catalogue_operation_id: 'platform.pricing.school_offer.draft',
    operation_class: 'BUSINESS_HTTP',
    artifact_member: BACKEND_ARTIFACT_MEMBER,
    binding: 'POST /api/v1/platform/pricing/schools/:schoolId/offers',
    client_versions: [],
    requirement_id: 'BP-SCHOOL-OFFER-DRAFT-001',
    acceptance_ids: ['BP-SCHOOL-OFFER-DRAFT-AC-001'],
    scope_kind: 'PUBLICATION',
    authentication_class: 'CONTROL_PLANE',
    dependencies: [],
    data_class: 'TENANT_SUBSCRIPTION_TERMS',
    effect_class: 'ZERO_OR_ONE',
    idempotency: 'INTENT_ID',
    gates: [
      'supabase-session',
      'live-platform-grant',
      'catalogue-capability',
      'aal2',
      'intent-idempotency',
      'manifest-admission',
    ],
    audit_policy: 'offer-draft-row-with-actor-and-intent',
    signals: [DENIAL_SIGNAL],
    recovery_path: 'intent replay returns the first offer draft',
    purpose:
      'draft one school offer priced from the approved versions in force',
    resource_scope:
      'one offer of the school the server resolves from the addressed id',
    duty_separation:
      'a live operator grant holding saas.catalog.manage; price and count are never caller supplied',
    projection: 'the declared offer fields only',
    effect_time_revalidation: ['ENTITLEMENT', 'RELATIONSHIP', 'PROFILE'],
    deny_only: true,
    semantic_digest: 'sem.v1:platform.pricing.school_offer.draft',
  },
  {
    catalogue_operation_id: 'platform.pricing.school_offer.approve',
    operation_class: 'BUSINESS_HTTP',
    artifact_member: BACKEND_ARTIFACT_MEMBER,
    binding: 'POST /api/v1/platform/pricing/school-offers/:offerId/approve',
    client_versions: [],
    requirement_id: 'BP-SCHOOL-OFFER-APPROVE-001',
    acceptance_ids: ['BP-SCHOOL-OFFER-APPROVE-AC-001'],
    scope_kind: 'PUBLICATION',
    authentication_class: 'CONTROL_PLANE',
    dependencies: [],
    data_class: 'TENANT_SUBSCRIPTION_TERMS',
    effect_class: 'ZERO_OR_ONE',
    idempotency: 'INTENT_ID',
    gates: [
      'supabase-session',
      'live-platform-grant',
      'catalogue-capability',
      'aal2',
      'intent-idempotency',
      'manifest-admission',
    ],
    audit_policy: 'append-only-offer-approval-fact',
    signals: [DENIAL_SIGNAL],
    recovery_path: 'intent replay returns the first approval',
    purpose: 'approve one school offer as a second operator',
    resource_scope: 'one drafted school offer',
    duty_separation:
      'a live operator grant holding saas.catalog.approve, never the drafter',
    projection: 'the declared offer fields only',
    effect_time_revalidation: ['ENTITLEMENT', 'RELATIONSHIP', 'PROFILE'],
    deny_only: true,
    semantic_digest: 'sem.v1:platform.pricing.school_offer.approve',
  },
  ...planEntitlementEntries(),
  ...featureCatalogueEntries(),
  {
    catalogue_operation_id: 'owner.billing.contract_read',
    operation_class: 'BUSINESS_HTTP',
    artifact_member: BACKEND_ARTIFACT_MEMBER,
    binding: 'GET /api/v1/owner/billing/contract',
    client_versions: [],
    requirement_id: 'owner.billing.contract_read',
    acceptance_ids: ['owner.billing.contract_read'],
    scope_kind: 'TENANT_SCHOOL_RESOURCE',
    authentication_class: 'USER',
    dependencies: [],
    data_class: 'TENANT_SUBSCRIPTION_TERMS',
    effect_class: 'NONE',
    idempotency: 'NONE',
    gates: [
      'supabase-session',
      'tenant.lifecycle.read',
      'tenant-owner-step-up',
      'manifest-admission',
    ],
    audit_policy: 'denial-audited-no-payload',
    signals: [DENIAL_SIGNAL],
    recovery_path: 'repeat the read after verification',
    purpose:
      'show the school plan issued from accepted terms to its tenant owner',
    resource_scope:
      'session tenant and the exact school bound to its approved offer',
    duty_separation: 'read only; no issue, renewal or price decision',
    projection: 'school name, contracted plan code, state and window only',
    effect_time_revalidation: ['ENTITLEMENT', 'RELATIONSHIP', 'PROFILE'],
    semantic_digest: 'sem.v1:owner.billing.contract_read',
  },

  // ------------- INVITATIONS AND ROLE GRANTS (FIRST_SCHOOL_PORTAL_V1 rows 10-14)
  //
  // The tenant/school rows retain their exact P2 bindings. OWNER-INVITE-002
  // adds the separate platform bootstrap binding, and Amendment 5 row 11 is
  // setup-complete, never the separate identity/invitations/accept handler.
  // Both new publication adapters are dormant until signed admission. Listing is not
  // enabling: each binding is served only when the active manifest admits its
  // exact operation id.
  {
    // OWNER-INVITE-002 / INV-AUTHZ-170: listed, initially DISABLED. Not one of
    // Amendment 4's boot/control-plane bypass operations.
    catalogue_operation_id: 'identity.platform_administrator.invitation_issue',
    operation_class: 'BUSINESS_HTTP',
    artifact_member: BACKEND_ARTIFACT_MEMBER,
    binding:
      'POST /api/v1/platform/tenants/:tenantId/administrator-invitations',
    client_versions: [],
    requirement_id: 'BP-INVITATION-ISSUE-001',
    acceptance_ids: ['BP-INVITATION-ISSUE-AC-001'],
    scope_kind: 'PUBLICATION',
    authentication_class: 'CONTROL_PLANE',
    dependencies: [],
    data_class: 'TENANT_IDENTITY_ACCESS_RECORD',
    effect_class: 'ZERO_OR_ONE',
    idempotency: 'INTENT_ID',
    gates: [
      'bff-session-csrf',
      'live-platform-grant',
      'recent-reauth',
      'aal2',
      'validated-tenant-leaf',
      'invitation-quota',
      'manifest-admission',
    ],
    audit_policy: 'atomic-tenant-issue-and-redacted-platform-refusal-no-link',
    signals: [DENIAL_SIGNAL],
    recovery_path:
      'same intent returns metadata without the link; authorized revoke and reissue replaces a lost link and preserves only recorded setup lineage',
    purpose:
      'a live platform operator invites exactly one school administrator under OWNER-INVITE-002',
    resource_scope:
      'deployment-target publication admission; the handler independently validates one target tenant and its leaf school before any effect',
    duty_separation:
      'non-impersonating AAL2 operator; no self-invitation or caller-selected ceiling; the ceiling is school_administrator only',
    projection:
      'id, state, expires_at, version and link_shown; setup_link only in the first no-store authenticated 201, never in replay, logs or response caches',
    effect_time_revalidation: ['ENTITLEMENT', 'RELATIONSHIP', 'PROFILE'],
    semantic_digest: 'sem.v1:identity.platform_administrator.invitation_issue',
  },
  {
    // Amendment 5 row 11. A non-boot signed PUBLICATION manifest is required;
    // the boot baseline remains exactly the original three operations.
    catalogue_operation_id: 'auth.bff.setup_complete',
    operation_class: 'AUTHENTICATION_BFF',
    artifact_member: BACKEND_ARTIFACT_MEMBER,
    binding: 'POST /api/v1/auth/web-session/setup/complete',
    client_versions: [],
    requirement_id: 'BP-INVITATION-ACCEPT-001',
    acceptance_ids: ['BP-INVITATION-ACCEPT-AC-001'],
    scope_kind: 'PUBLICATION',
    authentication_class: 'PRE_PRINCIPAL',
    dependencies: [],
    data_class: 'TENANT_IDENTITY_ACCESS_RECORD',
    effect_class: 'ZERO_OR_ONE',
    idempotency: 'INTENT_ID',
    gates: [
      'same-origin-fetch-metadata',
      'ceremony-throttle',
      'unexpired-invitation-claim',
      'claim-owned-provider-subject',
      'current-inviter-ceiling',
      'manifest-admission',
    ],
    audit_policy:
      'claim-completion-and-existing-subject-not-bound-no-identifiers-in-answer',
    signals: [DENIAL_SIGNAL],
    recovery_path:
      'same unexpired claim resumes only its recorded subject and grants once; expired claims require authorized lineage-preserving reissue',
    purpose:
      'complete invitation account setup and row 11 acceptance in one ceremony; never a separate invitation accept HTTP request',
    resource_scope:
      'fixed deployment publication; only the hashed invitation selects its server-owned tenant, school and intended grant',
    duty_separation:
      'pre-existing subjects are not bound or credentialed; no contact-derived recovery; fresh sign-in and separately admitted MFA follow setup',
    projection:
      'the opaque completion message only; no session, cookie, subject, grant, tenant, school or contact in the response',
    effect_time_revalidation: ['ENTITLEMENT', 'RELATIONSHIP', 'PROFILE'],
    boot_route_kind: 'AUTHENTICATION',
    boot_rule: 'MANIFEST_ADMITTED',
    semantic_digest: 'sem.v1:auth.bff.setup_complete',
  },
  {
    catalogue_operation_id: 'identity.invitation.issue',
    operation_class: 'BUSINESS_HTTP',
    artifact_member: BACKEND_ARTIFACT_MEMBER,
    binding: 'POST /api/v1/identity/invitations',
    client_versions: [],
    requirement_id: 'BP-INVITATION-ISSUE-001',
    acceptance_ids: [
      'BP-INVITATION-ISSUE-AC-001',
      'BP-BLUEPRINT-0047-R01-AC-001',
      'BP-BLUEPRINT-0108-R01-AC-001',
      'BP-BLUEPRINT-0469-R01-AC-001',
    ],
    scope_kind: 'TENANT_SCHOOL_RESOURCE',
    authentication_class: 'USER',
    dependencies: [],
    data_class: 'TENANT_IDENTITY_ACCESS_RECORD',
    effect_class: 'ZERO_OR_ONE',
    idempotency: 'INTENT_ID',
    gates: [
      'supabase-session',
      'release-applicability',
      'school-capability',
      'recent-reauth',
      'intent-idempotency',
      'manifest-admission',
    ],
    audit_policy: 'denial-audited-no-payload',
    signals: [DENIAL_SIGNAL],
    recovery_path:
      'intent replay returns the same pending invitation; a lost response is reconciled by intent id, never a second invitation',
    purpose:
      'issue one hashed, scope-bound pending staff invitation within the inviter delegation ceiling',
    resource_scope:
      'one invitation bound to the named leaf school inside the caller tenant; tenant and inviter come from the session',
    duty_separation:
      'the inviter cannot widen their own ceiling; acceptance and revocation are separate operations',
    projection:
      'the invitation id, state, expiry and version; never the token or the invitee address',
    effect_time_revalidation: ['ENTITLEMENT', 'RELATIONSHIP', 'PROFILE'],
    semantic_digest: 'sem.v1:identity.invitation.issue',
  },
  {
    catalogue_operation_id: 'identity.invitation.revoke',
    operation_class: 'BUSINESS_HTTP',
    artifact_member: BACKEND_ARTIFACT_MEMBER,
    binding: 'POST /api/v1/identity/invitations/:id/revoke',
    client_versions: [],
    requirement_id: 'BP-INVITATION-REVOKE-001',
    acceptance_ids: [
      'BP-INVITATION-REVOKE-AC-001',
      'BP-BLUEPRINT-0469-R03-AC-001',
    ],
    scope_kind: 'TENANT_SCHOOL_RESOURCE',
    authentication_class: 'USER',
    dependencies: ['identity.invitation.issue'],
    data_class: 'TENANT_IDENTITY_ACCESS_RECORD',
    effect_class: 'ZERO_OR_ONE',
    idempotency: 'INTENT_ID',
    gates: [
      'supabase-session',
      'release-applicability',
      'school-capability',
      'recent-reauth',
      'tenant-school-predicate',
      'intent-idempotency',
      'manifest-admission',
    ],
    audit_policy: 'denial-audited-no-payload',
    signals: [DENIAL_SIGNAL],
    recovery_path:
      'intent replay returns the first outcome; a stale expected_version is refused under the compare-and-set',
    purpose: 'revoke one unused pending invitation issued at the caller school',
    resource_scope:
      'one invitation (path id) inside the caller tenant and the resolved school scope',
    duty_separation:
      'revocation alters no independently active principal, grant or session',
    projection: 'the invitation id, state, expiry and version only',
    effect_time_revalidation: ['ENTITLEMENT', 'RELATIONSHIP', 'PROFILE'],
    semantic_digest: 'sem.v1:identity.invitation.revoke',
  },
  {
    // Owner ruling O10 (email off): replace a pending invitation whose one-time
    // link was lost with a new one, in one transaction. Disabled until a signed
    // profile admits this exact id (INV-SEC-221).
    catalogue_operation_id: 'identity.invitation.reissue',
    operation_class: 'BUSINESS_HTTP',
    artifact_member: BACKEND_ARTIFACT_MEMBER,
    binding: 'POST /api/v1/identity/invitations/:id/reissue',
    client_versions: [],
    requirement_id: 'BP-INVITATION-REISSUE-001',
    acceptance_ids: ['BP-INVITATION-REISSUE-AC-001'],
    scope_kind: 'TENANT_SCHOOL_RESOURCE',
    authentication_class: 'USER',
    dependencies: ['identity.invitation.issue', 'identity.invitation.revoke'],
    data_class: 'TENANT_IDENTITY_ACCESS_RECORD',
    effect_class: 'ZERO_OR_ONE',
    idempotency: 'INTENT_ID',
    gates: [
      'supabase-session',
      'release-applicability',
      'school-capability',
      'recent-reauth',
      'tenant-school-predicate',
      'intent-idempotency',
      'manifest-admission',
    ],
    audit_policy: 'denial-audited-no-payload',
    signals: [DENIAL_SIGNAL],
    recovery_path:
      'intent replay returns the replacement invitation without its link; a stale expected_version is refused under the compare-and-set',
    purpose:
      'revoke one pending invitation and issue its replacement at the caller school in one transaction',
    resource_scope:
      'one invitation (path id) inside the caller tenant and the resolved school scope; contact, ceiling and purpose are copied from the revoked row',
    duty_separation:
      'the actor must hold the issue and the revoke capability and be an authorized grantor of the invitation ceiling',
    projection:
      'the replacement invitation id, state, expiry and version, and its one-time link once; never the token afterwards or the invitee address',
    effect_time_revalidation: ['ENTITLEMENT', 'RELATIONSHIP', 'PROFILE'],
    semantic_digest: 'sem.v1:identity.invitation.reissue',
  },
  {
    // Owner ruling O10 (email off): staff hand a one-time reset link to a member
    // of their own school. Disabled until a signed profile admits this exact id
    // (INV-SEC-220, INV-AUTHZ-154).
    catalogue_operation_id: 'identity.recovery_link.issue',
    operation_class: 'BUSINESS_HTTP',
    artifact_member: BACKEND_ARTIFACT_MEMBER,
    binding: 'POST /api/v1/identity/users/:userId/recovery-link',
    client_versions: [],
    requirement_id: 'BP-IDENTITY-RECOVERY-ASSIST-001',
    acceptance_ids: ['BP-IDENTITY-RECOVERY-ASSIST-AC-001'],
    scope_kind: 'TENANT_SCHOOL_RESOURCE',
    authentication_class: 'USER',
    dependencies: [],
    data_class: 'TENANT_IDENTITY_ACCESS_RECORD',
    effect_class: 'ZERO_OR_ONE',
    idempotency: 'INTENT_ID',
    gates: [
      'supabase-session',
      'release-applicability',
      'school-capability',
      'recent-reauth',
      'tenant-school-predicate',
      'intent-idempotency',
      'manifest-admission',
    ],
    audit_policy: 'denial-audited-no-payload',
    signals: [DENIAL_SIGNAL],
    recovery_path:
      'each call retires the previous live reset link of the account and issues a new one; a lost response is recovered by calling again within the hourly cap of 3',
    purpose:
      'create one one-time password-reset link for an account of the caller school',
    resource_scope:
      'one account (path id) that is a profile of the caller tenant and holds a live grant at a leaf inside the caller school scope',
    duty_separation:
      'never the caller own account; refused when the account holds a grant the caller may not grant',
    projection:
      'the account id and the one-time link once; never stored, logged or audited',
    effect_time_revalidation: ['ENTITLEMENT', 'RELATIONSHIP', 'PROFILE'],
    semantic_digest: 'sem.v1:identity.recovery_link.issue',
  },
  {
    catalogue_operation_id: 'access.role_grant.issue',
    operation_class: 'BUSINESS_HTTP',
    artifact_member: BACKEND_ARTIFACT_MEMBER,
    binding: 'POST /api/v1/access/role-grants',
    client_versions: [],
    requirement_id: 'BP-GRANT-ISSUE-001',
    acceptance_ids: [
      'BP-GRANT-ISSUE-AC-001',
      'BP-BLUEPRINT-0045-R01-AC-001',
      'BP-BLUEPRINT-0131-R01-AC-001',
      'BP-BLUEPRINT-0132-R01-AC-001',
      'BP-BLUEPRINT-0133-R01-AC-001',
      'BP-BLUEPRINT-0220-R01-AC-001',
    ],
    scope_kind: 'TENANT_SCHOOL_RESOURCE',
    authentication_class: 'USER',
    dependencies: [],
    data_class: 'TENANT_IDENTITY_ACCESS_RECORD',
    effect_class: 'ZERO_OR_ONE',
    idempotency: 'INTENT_ID',
    gates: [
      'supabase-session',
      'recent-reauth',
      'throttle-grant-write',
      'grantor-authority',
      'intent-idempotency',
      'manifest-admission',
    ],
    audit_policy: 'denial-audited-no-payload',
    signals: [DENIAL_SIGNAL],
    recovery_path:
      'intent replay returns the first grant; a concurrent duplicate is a typed conflict, never a second grant',
    purpose:
      'issue one effective-dated first-school role grant at one leaf school (OWNER-GRANT-001 option A)',
    resource_scope:
      'one grant at the named leaf school inside the grantor tenant, re-checked as an active leaf school',
    duty_separation:
      'no self-grant; preparer and approver are never granted together; only the grantor role of that role may issue it',
    projection:
      'the issued grant view; no role label or rank creates authority',
    effect_time_revalidation: ['ENTITLEMENT', 'RELATIONSHIP', 'PROFILE'],
    semantic_digest: 'sem.v1:access.role_grant.issue',
  },
  {
    catalogue_operation_id: 'access.role_grant.revoke',
    operation_class: 'BUSINESS_HTTP',
    artifact_member: BACKEND_ARTIFACT_MEMBER,
    binding: 'POST /api/v1/access/role-grants/:id/revocations',
    client_versions: [],
    requirement_id: 'BP-GRANT-REVOKE-001',
    acceptance_ids: [
      'BP-GRANT-REVOKE-AC-001',
      'BP-BLUEPRINT-0045-R03-AC-001',
      'BP-BLUEPRINT-0220-R02-AC-001',
      'BP-BLUEPRINT-0243-R02-AC-001',
      'BP-BLUEPRINT-0360-R02-AC-001',
    ],
    scope_kind: 'TENANT_SCHOOL_RESOURCE',
    authentication_class: 'USER',
    dependencies: ['access.role_grant.issue'],
    data_class: 'TENANT_IDENTITY_ACCESS_RECORD',
    effect_class: 'ZERO_OR_ONE',
    idempotency: 'INTENT_ID',
    gates: [
      'supabase-session',
      'recent-reauth',
      'throttle-grant-write',
      'grantor-authority',
      'intent-idempotency',
      'manifest-admission',
    ],
    audit_policy: 'denial-audited-no-payload',
    signals: [DENIAL_SIGNAL],
    recovery_path:
      'intent replay returns the recorded revocation; the grant row and principal stay',
    purpose: 'revoke one live school role grant by appending a revocation fact',
    resource_scope:
      'one school role grant (path id) inside the caller tenant at its leaf school',
    duty_separation:
      'only a grantor of that role may revoke it; the last current school administrator is never revoked',
    projection: 'the revoked grant view only',
    effect_time_revalidation: ['ENTITLEMENT', 'RELATIONSHIP', 'PROFILE'],
    semantic_digest: 'sem.v1:access.role_grant.revoke',
  },
  // The three approver naming routes (feature-30), all DISABLED: listing is not
  // enabling. ApproverGrantsHttpModule mounts them; a release runtime refuses
  // all three until a signed manifest lists them.
  // BP-NAMED-CAPABILITY-001 is PENDING REGISTRATION (ledger BM-139) and on no
  // release list: the role-grant ids are on list A and would join the first one.
  {
    catalogue_operation_id: 'access.named_approver.read',
    operation_class: 'BUSINESS_HTTP',
    artifact_member: BACKEND_ARTIFACT_MEMBER,
    binding: 'GET /api/v1/access/schools/:organizationId/approvers',
    client_versions: [],
    requirement_id: 'BP-NAMED-CAPABILITY-001',
    acceptance_ids: ['BP-NAMED-CAPABILITY-AC-001'],
    scope_kind: 'TENANT_SCHOOL_RESOURCE',
    authentication_class: 'USER',
    dependencies: [],
    data_class: 'TENANT_IDENTITY_ACCESS_RECORD',
    effect_class: 'NONE',
    idempotency: 'NONE',
    gates: [
      'supabase-session',
      'school-administrator-authority',
      'read-only',
      'tenant-school-predicate',
      'manifest-admission',
    ],
    audit_policy: 'denial-audited-no-payload',
    signals: [DENIAL_SIGNAL],
    recovery_path: 'stateless read; no effect to replay',
    purpose: 'list the approvers one school has named, ended ones included',
    resource_scope: 'the nominations of one leaf school of the session tenant',
    duty_separation: 'only a current school administrator of that school',
    projection: 'the declared nomination page fields only',
    effect_time_revalidation: ['ENTITLEMENT', 'RELATIONSHIP', 'PROFILE'],
    semantic_digest: 'sem.v1:access.named_approver.read',
  },
  {
    catalogue_operation_id: 'access.named_approver.issue',
    operation_class: 'BUSINESS_HTTP',
    artifact_member: BACKEND_ARTIFACT_MEMBER,
    binding: 'POST /api/v1/access/schools/:organizationId/approvers',
    client_versions: [],
    requirement_id: 'BP-NAMED-CAPABILITY-001',
    acceptance_ids: ['BP-NAMED-CAPABILITY-AC-001'],
    scope_kind: 'TENANT_SCHOOL_RESOURCE',
    authentication_class: 'USER',
    dependencies: [],
    data_class: 'TENANT_IDENTITY_ACCESS_RECORD',
    effect_class: 'ZERO_OR_ONE',
    idempotency: 'INTENT_ID',
    gates: [
      'supabase-session',
      'recent-reauth',
      'throttle-grant-write',
      'school-administrator-authority',
      'intent-idempotency',
      'tenant-school-predicate',
      'manifest-admission',
    ],
    audit_policy: 'append-only-grant-event-and-audit-fact',
    signals: [DENIAL_SIGNAL],
    recovery_path:
      'intent replay returns the first nomination; a second live one is a typed conflict',
    purpose: 'name one person to approve one family at one leaf school',
    resource_scope: 'one nomination at the session leaf school',
    duty_separation:
      'nobody names themselves; a forbidden duty pair refuses the naming',
    projection: 'the declared nomination fields only',
    effect_time_revalidation: ['ENTITLEMENT', 'RELATIONSHIP', 'PROFILE'],
    semantic_digest: 'sem.v1:access.named_approver.issue',
  },
  {
    catalogue_operation_id: 'access.named_approver.withdraw',
    operation_class: 'BUSINESS_HTTP',
    artifact_member: BACKEND_ARTIFACT_MEMBER,
    binding:
      'POST /api/v1/access/schools/:organizationId/approvers/:id/withdrawals',
    client_versions: [],
    requirement_id: 'BP-NAMED-CAPABILITY-001',
    acceptance_ids: ['BP-NAMED-CAPABILITY-AC-001'],
    scope_kind: 'TENANT_SCHOOL_RESOURCE',
    authentication_class: 'USER',
    dependencies: [],
    data_class: 'TENANT_IDENTITY_ACCESS_RECORD',
    effect_class: 'ZERO_OR_ONE',
    idempotency: 'INTENT_ID',
    gates: [
      'supabase-session',
      'recent-reauth',
      'throttle-grant-write',
      'school-administrator-authority',
      'intent-idempotency',
      'tenant-school-predicate',
      'manifest-admission',
    ],
    audit_policy: 'append-only-revocation-event-and-audit-fact',
    signals: [DENIAL_SIGNAL],
    recovery_path:
      'intent replay returns the recorded withdrawal; the nomination row stays',
    purpose: 'end one nomination by appending its withdrawal',
    resource_scope: 'one nomination (path id) at the session leaf school',
    duty_separation: 'nobody withdraws their own nomination',
    projection: 'the declared nomination fields only',
    effect_time_revalidation: ['ENTITLEMENT', 'RELATIONSHIP', 'PROFILE'],
    semantic_digest: 'sem.v1:access.named_approver.withdraw',
  },
  // Feature 30 FR-086: the school capability routes, DISABLED. The same two
  // rows as fragments/school-capability-grants.entries.ts.
  {
    catalogue_operation_id: 'access.school_capability.issue',
    operation_class: 'BUSINESS_HTTP',
    artifact_member: BACKEND_ARTIFACT_MEMBER,
    binding: 'POST /api/v1/access/schools/:organizationId/capabilities',
    client_versions: [],
    requirement_id: 'BP-NAMED-CAPABILITY-001',
    acceptance_ids: ['BP-NAMED-CAPABILITY-AC-001'],
    scope_kind: 'TENANT_SCHOOL_RESOURCE',
    authentication_class: 'USER',
    dependencies: [],
    data_class: 'TENANT_IDENTITY_ACCESS_RECORD',
    effect_class: 'ZERO_OR_ONE',
    idempotency: 'INTENT_ID',
    gates: [
      'supabase-session',
      'recent-reauth',
      'throttle-grant-write',
      'school-administrator-authority',
      'intent-idempotency',
      'tenant-school-predicate',
      'manifest-admission',
    ],
    audit_policy: 'append-only-grant-event-and-audit-fact',
    signals: [DENIAL_SIGNAL],
    recovery_path:
      'intent replay returns the first grant; a second live one is a typed conflict',
    purpose: 'grant one named capability to one person at one leaf school',
    resource_scope: 'one grant at the session leaf school',
    duty_separation:
      'nobody grants to themselves; a forbidden duty pair refuses the grant',
    projection: 'the declared grant fields only',
    effect_time_revalidation: ['ENTITLEMENT', 'RELATIONSHIP', 'PROFILE'],
    semantic_digest: 'sem.v1:access.school_capability.issue',
  },
  {
    catalogue_operation_id: 'access.school_capability.withdraw',
    operation_class: 'BUSINESS_HTTP',
    artifact_member: BACKEND_ARTIFACT_MEMBER,
    binding:
      'POST /api/v1/access/schools/:organizationId/capabilities/:id/withdrawals',
    client_versions: [],
    requirement_id: 'BP-NAMED-CAPABILITY-001',
    acceptance_ids: ['BP-NAMED-CAPABILITY-AC-001'],
    scope_kind: 'TENANT_SCHOOL_RESOURCE',
    authentication_class: 'USER',
    dependencies: [],
    data_class: 'TENANT_IDENTITY_ACCESS_RECORD',
    effect_class: 'ZERO_OR_ONE',
    idempotency: 'INTENT_ID',
    gates: [
      'supabase-session',
      'recent-reauth',
      'throttle-grant-write',
      'school-administrator-authority',
      'intent-idempotency',
      'tenant-school-predicate',
      'manifest-admission',
    ],
    audit_policy: 'append-only-revocation-event-and-audit-fact',
    signals: [DENIAL_SIGNAL],
    recovery_path:
      'intent replay returns the recorded withdrawal; the grant row stays',
    purpose: 'end one capability grant by appending its withdrawal',
    resource_scope: 'one grant (path id) at the session leaf school',
    duty_separation: 'nobody withdraws their own grant',
    projection: 'the declared grant fields only',
    effect_time_revalidation: ['ENTITLEMENT', 'RELATIONSHIP', 'PROFILE'],
    semantic_digest: 'sem.v1:access.school_capability.withdraw',
  },
  {
    catalogue_operation_id: 'access.school_capability.catalogue.read',
    operation_class: 'BUSINESS_HTTP',
    artifact_member: BACKEND_ARTIFACT_MEMBER,
    binding:
      'GET /api/v1/access/schools/:organizationId/capabilities/catalogue',
    client_versions: [],
    requirement_id: 'BP-BLUEPRINT-0420-001',
    acceptance_ids: ['BP-BLUEPRINT-0420-AC-001'],
    scope_kind: 'TENANT_SCHOOL_RESOURCE',
    authentication_class: 'USER',
    dependencies: [],
    data_class: 'TENANT_IDENTITY_ACCESS_RECORD',
    effect_class: 'NONE',
    idempotency: 'NONE',
    gates: [
      'supabase-session',
      'school-administrator-authority',
      'read-only',
      'tenant-school-predicate',
      'manifest-admission',
    ],
    audit_policy: 'denial-audited-no-payload',
    signals: [DENIAL_SIGNAL],
    recovery_path: 'stateless read; no effect to replay',
    purpose: 'list the capabilities a school may grant, in words',
    resource_scope: 'the closed catalogue, read for one leaf school',
    duty_separation:
      'only a current staff school administrator of that school, not impersonated',
    projection: 'the declared catalogue page fields only',
    effect_time_revalidation: ['ENTITLEMENT', 'RELATIONSHIP', 'PROFILE'],
    semantic_digest: 'sem.v1:access.school_capability.catalogue.read',
  },
  {
    catalogue_operation_id: 'access.school_capability.grant.read',
    operation_class: 'BUSINESS_HTTP',
    artifact_member: BACKEND_ARTIFACT_MEMBER,
    binding: 'GET /api/v1/access/schools/:organizationId/capabilities/grants',
    client_versions: [],
    requirement_id: 'BP-BLUEPRINT-0420-001',
    acceptance_ids: ['BP-BLUEPRINT-0420-AC-001'],
    scope_kind: 'TENANT_SCHOOL_RESOURCE',
    authentication_class: 'USER',
    dependencies: [],
    data_class: 'TENANT_IDENTITY_ACCESS_RECORD',
    effect_class: 'NONE',
    idempotency: 'NONE',
    gates: [
      'supabase-session',
      'school-administrator-authority',
      'read-only',
      'tenant-school-predicate',
      'manifest-admission',
    ],
    audit_policy: 'denial-audited-no-payload',
    signals: [DENIAL_SIGNAL],
    recovery_path: 'stateless read; no effect to replay',
    purpose: 'list the named capability grants of one school',
    resource_scope: 'the named grants of one leaf school of the session tenant',
    duty_separation:
      'only a current staff school administrator of that school, not impersonated',
    projection: 'the declared grant page fields only',
    effect_time_revalidation: ['ENTITLEMENT', 'RELATIONSHIP', 'PROFILE'],
    semantic_digest: 'sem.v1:access.school_capability.grant.read',
  },
  {
    catalogue_operation_id: 'access.school_capability.grantee.read',
    operation_class: 'BUSINESS_HTTP',
    artifact_member: BACKEND_ARTIFACT_MEMBER,
    binding: 'GET /api/v1/access/schools/:organizationId/capabilities/people',
    client_versions: [],
    requirement_id: 'BP-BLUEPRINT-0420-001',
    acceptance_ids: ['BP-BLUEPRINT-0420-AC-001'],
    scope_kind: 'TENANT_SCHOOL_RESOURCE',
    authentication_class: 'USER',
    dependencies: [],
    data_class: 'TENANT_IDENTITY_ACCESS_RECORD',
    effect_class: 'NONE',
    idempotency: 'NONE',
    gates: [
      'supabase-session',
      'school-administrator-authority',
      'read-only',
      'tenant-school-predicate',
      'manifest-admission',
    ],
    audit_policy: 'denial-audited-no-payload',
    signals: [DENIAL_SIGNAL],
    recovery_path: 'stateless read; no effect to replay',
    purpose: 'list the staff of one school a capability may be granted to',
    resource_scope: 'live staff of one leaf school of the session tenant',
    duty_separation:
      'only a current staff school administrator of that school, not impersonated',
    projection: 'person id and display name only',
    effect_time_revalidation: ['ENTITLEMENT', 'RELATIONSHIP', 'PROFILE'],
    semantic_digest: 'sem.v1:access.school_capability.grantee.read',
  },
  // Rows 16 and 17 school-date reads (BP-GLOBAL-AC-006): the version in force on
  // the school's calendar date. Read only (effect NONE), so they are not part of
  // the rows 15-22 atomic-effect block below; tenant and school bound, admitted
  // only with the locale-policy operation LOCALE_*_READ that backs them.
  {
    catalogue_operation_id: 'academic.level_structure.in_force',
    operation_class: 'BUSINESS_HTTP',
    artifact_member: BACKEND_ARTIFACT_MEMBER,
    binding: 'GET /api/v1/academic/level-structures/in-force',
    client_versions: [],
    requirement_id: 'BP-ACADEMIC-LEVEL-001',
    acceptance_ids: [
      'BP-ACADEMIC-LEVEL-AC-001',
      'BP-BLUEPRINT-0351-R01-AC-001',
    ],
    scope_kind: 'TENANT_SCHOOL_RESOURCE',
    authentication_class: 'USER',
    dependencies: [],
    data_class: 'TENANT_ACADEMIC_RECORD',
    effect_class: 'NONE',
    idempotency: 'NONE',
    gates: [
      'locale-policy-admission',
      'supabase-session',
      'locale-policy-capability',
      'read-only',
      'tenant-school-predicate',
      'manifest-admission',
    ],
    audit_policy: 'denial-audited-no-payload',
    signals: [DENIAL_SIGNAL],
    recovery_path: 'stateless read; no effect to replay',
    purpose:
      "the level structure version in force on the school's calendar date today",
    resource_scope:
      'the level structure versions of one leaf school inside the caller tenant; the school date is derived in the tenant timezone',
    duty_separation:
      'read-only; supersede and create change what this read returns and this read changes nothing',
    projection: 'the school date and the one version in force (or null) only',
    effect_time_revalidation: ['ENTITLEMENT', 'RELATIONSHIP', 'PROFILE'],
    semantic_digest: 'sem.v1:academic.level_structure.in_force',
  },
  {
    catalogue_operation_id: 'academic.subject.in_force',
    operation_class: 'BUSINESS_HTTP',
    artifact_member: BACKEND_ARTIFACT_MEMBER,
    binding: 'GET /api/v1/academic/subject-versions/in-force',
    client_versions: [],
    requirement_id: 'BP-ACADEMIC-SUBJECT-001',
    acceptance_ids: [
      'BP-ACADEMIC-SUBJECT-AC-001',
      'BP-BLUEPRINT-0351-R02-AC-001',
    ],
    scope_kind: 'TENANT_SCHOOL_RESOURCE',
    authentication_class: 'USER',
    dependencies: [],
    data_class: 'TENANT_ACADEMIC_RECORD',
    effect_class: 'NONE',
    idempotency: 'NONE',
    gates: [
      'locale-policy-admission',
      'supabase-session',
      'locale-policy-capability',
      'read-only',
      'tenant-school-predicate',
      'manifest-admission',
    ],
    audit_policy: 'denial-audited-no-payload',
    signals: [DENIAL_SIGNAL],
    recovery_path: 'stateless read; no effect to replay',
    purpose:
      "the subject versions in force on the school's calendar date today",
    resource_scope:
      'the subject versions of one leaf school inside the caller tenant, keyset and at most 100 per page; the school date is derived in the tenant timezone',
    duty_separation:
      'read-only; create, supersede and archive change what this read returns and this read changes nothing',
    projection:
      'the school date and the subject versions in force only (no history)',
    effect_time_revalidation: ['ENTITLEMENT', 'RELATIONSHIP', 'PROFILE'],
    semantic_digest: 'sem.v1:academic.subject.in_force',
  },
  // Rows 16 and 17 lists and by-id reads (feature 24 LG-6, PROVISIONAL): the
  // forms that write a version need them. Read only, tenant and school bound.
  {
    catalogue_operation_id: 'academic.level_structure.list',
    operation_class: 'BUSINESS_HTTP',
    artifact_member: BACKEND_ARTIFACT_MEMBER,
    binding: 'GET /api/v1/academic/level-structures',
    client_versions: [],
    requirement_id: 'BP-ACADEMIC-LEVEL-001',
    acceptance_ids: [
      'BP-ACADEMIC-LEVEL-AC-001',
      'BP-BLUEPRINT-0351-R01-AC-001',
    ],
    scope_kind: 'TENANT_SCHOOL_RESOURCE',
    authentication_class: 'USER',
    dependencies: [],
    data_class: 'TENANT_ACADEMIC_RECORD',
    effect_class: 'NONE',
    idempotency: 'NONE',
    gates: [
      'locale-policy-admission',
      'supabase-session',
      'locale-policy-capability',
      'read-only',
      'tenant-school-predicate',
      'manifest-admission',
    ],
    audit_policy: 'denial-audited-no-payload',
    signals: [DENIAL_SIGNAL],
    recovery_path: 'stateless read; no effect to replay',
    purpose: "list the school's level structure versions",
    resource_scope:
      'the level structure versions of one leaf school inside the caller tenant, keyset and at most 100 per page',
    duty_separation:
      'read-only; the write operations change what this read returns and this read changes nothing',
    projection:
      'level structure version views (id, version, effective dates, levels) and the cursor',
    effect_time_revalidation: ['ENTITLEMENT', 'RELATIONSHIP', 'PROFILE'],
    semantic_digest: 'sem.v1:academic.level_structure.list',
  },
  {
    catalogue_operation_id: 'academic.level_structure.read',
    operation_class: 'BUSINESS_HTTP',
    artifact_member: BACKEND_ARTIFACT_MEMBER,
    binding: 'GET /api/v1/academic/level-structures/:id',
    client_versions: [],
    requirement_id: 'BP-ACADEMIC-LEVEL-001',
    acceptance_ids: [
      'BP-ACADEMIC-LEVEL-AC-001',
      'BP-BLUEPRINT-0351-R01-AC-001',
    ],
    scope_kind: 'TENANT_SCHOOL_RESOURCE',
    authentication_class: 'USER',
    dependencies: [],
    data_class: 'TENANT_ACADEMIC_RECORD',
    effect_class: 'NONE',
    idempotency: 'NONE',
    gates: [
      'locale-policy-admission',
      'supabase-session',
      'locale-policy-capability',
      'read-only',
      'tenant-school-predicate',
      'manifest-admission',
    ],
    audit_policy: 'denial-audited-no-payload',
    signals: [DENIAL_SIGNAL],
    recovery_path: 'stateless read; no effect to replay',
    purpose: 'read one level structure version with its levels',
    resource_scope:
      'one level structure version of one leaf school inside the caller tenant',
    duty_separation:
      'read-only; the write operations change what this read returns and this read changes nothing',
    projection:
      'one level structure version view (id, version, effective dates, levels) only',
    effect_time_revalidation: ['ENTITLEMENT', 'RELATIONSHIP', 'PROFILE'],
    semantic_digest: 'sem.v1:academic.level_structure.read',
  },
  {
    catalogue_operation_id: 'academic.subject.list',
    operation_class: 'BUSINESS_HTTP',
    artifact_member: BACKEND_ARTIFACT_MEMBER,
    binding: 'GET /api/v1/academic/subject-versions',
    client_versions: [],
    requirement_id: 'BP-ACADEMIC-SUBJECT-001',
    acceptance_ids: [
      'BP-ACADEMIC-SUBJECT-AC-001',
      'BP-BLUEPRINT-0351-R02-AC-001',
    ],
    scope_kind: 'TENANT_SCHOOL_RESOURCE',
    authentication_class: 'USER',
    dependencies: [],
    data_class: 'TENANT_ACADEMIC_RECORD',
    effect_class: 'NONE',
    idempotency: 'NONE',
    gates: [
      'locale-policy-admission',
      'supabase-session',
      'locale-policy-capability',
      'read-only',
      'tenant-school-predicate',
      'manifest-admission',
    ],
    audit_policy: 'denial-audited-no-payload',
    signals: [DENIAL_SIGNAL],
    recovery_path: 'stateless read; no effect to replay',
    purpose: "list the school's subject versions",
    resource_scope:
      'the subject versions of one leaf school inside the caller tenant, keyset and at most 100 per page',
    duty_separation:
      'read-only; the write operations change what this read returns and this read changes nothing',
    projection: 'subject version views and the cursor',
    effect_time_revalidation: ['ENTITLEMENT', 'RELATIONSHIP', 'PROFILE'],
    semantic_digest: 'sem.v1:academic.subject.list',
  },
  {
    catalogue_operation_id: 'academic.subject.read',
    operation_class: 'BUSINESS_HTTP',
    artifact_member: BACKEND_ARTIFACT_MEMBER,
    binding: 'GET /api/v1/academic/subject-versions/:id',
    client_versions: [],
    requirement_id: 'BP-ACADEMIC-SUBJECT-001',
    acceptance_ids: [
      'BP-ACADEMIC-SUBJECT-AC-001',
      'BP-BLUEPRINT-0351-R02-AC-001',
    ],
    scope_kind: 'TENANT_SCHOOL_RESOURCE',
    authentication_class: 'USER',
    dependencies: [],
    data_class: 'TENANT_ACADEMIC_RECORD',
    effect_class: 'NONE',
    idempotency: 'NONE',
    gates: [
      'locale-policy-admission',
      'supabase-session',
      'locale-policy-capability',
      'read-only',
      'tenant-school-predicate',
      'manifest-admission',
    ],
    audit_policy: 'denial-audited-no-payload',
    signals: [DENIAL_SIGNAL],
    recovery_path: 'stateless read; no effect to replay',
    purpose: 'read one subject version',
    resource_scope:
      'one subject version of one leaf school inside the caller tenant',
    duty_separation:
      'read-only; the write operations change what this read returns and this read changes nothing',
    projection: 'one subject version view only',
    effect_time_revalidation: ['ENTITLEMENT', 'RELATIONSHIP', 'PROFILE'],
    semantic_digest: 'sem.v1:academic.subject.read',
  },
  {
    catalogue_operation_id: 'academic.locale_policy.read',
    operation_class: 'BUSINESS_HTTP',
    artifact_member: BACKEND_ARTIFACT_MEMBER,
    binding: 'GET /api/v1/settings/locale-policy',
    client_versions: [],
    requirement_id: 'BP-ACADEMIC-LEVEL-001',
    acceptance_ids: [
      'BP-ACADEMIC-LEVEL-AC-001',
      'BP-BLUEPRINT-0351-R01-AC-001',
    ],
    scope_kind: 'TENANT_SCHOOL_RESOURCE',
    authentication_class: 'USER',
    dependencies: [],
    data_class: 'TENANT_ACADEMIC_RECORD',
    effect_class: 'NONE',
    idempotency: 'NONE',
    gates: [
      'locale-policy-admission',
      'supabase-session',
      'locale-policy-capability',
      'read-only',
      'tenant-school-predicate',
      'manifest-admission',
    ],
    audit_policy: 'denial-audited-no-payload',
    signals: [DENIAL_SIGNAL],
    recovery_path: 'stateless read; no effect to replay',
    purpose: "read the school's locale settings view",
    resource_scope:
      'the institution type, jurisdiction and curriculum variants that apply to one leaf school inside the caller tenant',
    duty_separation:
      'read-only; the write operations change what this read returns and this read changes nothing',
    projection:
      'the locale settings view (variants bounded and marked when truncated)',
    effect_time_revalidation: ['ENTITLEMENT', 'RELATIONSHIP', 'PROFILE'],
    semantic_digest: 'sem.v1:academic.locale_policy.read',
  },
  // PRODUCT_SPEC §7.2.1 / feature 22 O-22-5, CTO 2026-12-15:
  // mapping grants no profile authority; PROFILE-R2 remains an owner decision.
  {
    catalogue_operation_id: 'learner.onboard.create',
    operation_class: 'BUSINESS_HTTP',
    artifact_member: BACKEND_ARTIFACT_MEMBER,
    binding: 'POST /api/v1/schools/:organizationId/learner-onboarding',
    client_versions: [],
    requirement_id: 'BP-LEARNER-ONBOARD-001',
    acceptance_ids: ['BP-LEARNER-ONBOARD-AC-001'],
    scope_kind: 'TENANT_SCHOOL',
    authentication_class: 'USER',
    dependencies: [],
    data_class: 'TENANT_LEARNER_RECORD',
    effect_class: 'ZERO_OR_ONE',
    idempotency: 'INTENT_ID',
    gates: [
      'supabase-session',
      'school-capability',
      'tenant-school-predicate',
      'intent-idempotency',
      'manifest-admission',
    ],
    audit_policy: 'denial-audited-no-payload',
    signals: [DENIAL_SIGNAL],
    recovery_path:
      'validate has no effect; replay the same commit intent_id and payload after a lost response; changed intent payload is refused',
    purpose:
      'validate or create one minimum-data learner record without a membership',
    resource_scope:
      'one school learner number at the path organizationId, covered by a live school capability grant inside the session tenant',
    duty_separation:
      'school administrator capability only; no membership, guardian, payer, login or imported history is created',
    projection: 'mode, outcome, optional learner_action and learner_id only',
    effect_time_revalidation: ['ENTITLEMENT', 'RELATIONSHIP', 'PROFILE'],
    semantic_digest: 'sem.v1:learner.onboard.create',
  },
  // Supporting read only: draft/sign still lack the durable intent contract.
  {
    catalogue_operation_id: 'publication.policy.current.read',
    operation_class: 'BUSINESS_HTTP',
    artifact_member: BACKEND_ARTIFACT_MEMBER,
    binding: 'GET /api/v1/academic-publication/policy/current',
    client_versions: [],
    requirement_id: 'BP-ASSESSMENT-POLICY-001',
    acceptance_ids: ['BP-ASSESSMENT-POLICY-AC-001'],
    scope_kind: 'TENANT_SCHOOL',
    authentication_class: 'USER',
    dependencies: [],
    data_class: 'TENANT_ACADEMIC_RECORD',
    effect_class: 'NONE',
    idempotency: 'NONE',
    gates: [
      'supabase-session',
      'school-capability',
      'read-only',
      'tenant-school-predicate',
      'manifest-admission',
    ],
    audit_policy: 'denial-audited-no-payload',
    signals: [DENIAL_SIGNAL],
    recovery_path: 'stateless read; no effect to replay',
    purpose: "read the caller school's current signed publication policy",
    resource_scope:
      'one leaf school inside the session tenant, derived from the server-owned profile and live policy capability grants; no caller-selected school',
    duty_separation:
      'read-only by one school policy capability holder; no signing, supersession or second approving actor',
    projection:
      'the current signed, non-superseded policy body and version, or explicit null; never a template or another school policy',
    effect_time_revalidation: ['ENTITLEMENT', 'RELATIONSHIP', 'PROFILE'],
    semantic_digest: 'sem.v1:publication.policy.current.read',
  },
  // Feature 31 FR-003.b and FR-001.b: what the academic set-up screens pick
  // from. Read only, so outside the atomic-effect block below.
  {
    catalogue_operation_id: 'academic.assignment.staff_choices',
    operation_class: 'BUSINESS_HTTP',
    artifact_member: BACKEND_ARTIFACT_MEMBER,
    binding: 'GET /api/v1/academic/staff-choices',
    client_versions: [],
    requirement_id: 'BP-ACADEMIC-ASSIGNMENT-001',
    acceptance_ids: [
      'BP-ACADEMIC-ASSIGNMENT-AC-001',
      'BP-BLUEPRINT-0050-R03-AC-001',
      'BP-BLUEPRINT-0087-R01-AC-001',
      'BP-BLUEPRINT-0130-R03-AC-001',
      'BP-BLUEPRINT-0178-R01-AC-001',
    ],
    scope_kind: 'TENANT_SCHOOL',
    authentication_class: 'USER',
    dependencies: [],
    data_class: 'TENANT_ACADEMIC_RECORD',
    effect_class: 'NONE',
    idempotency: 'NONE',
    gates: [
      'supabase-session',
      'school-capability',
      'read-only',
      'tenant-school-predicate',
      'manifest-admission',
    ],
    audit_policy: 'denial-audited-no-payload',
    signals: [DENIAL_SIGNAL],
    recovery_path: 'stateless read; no effect to replay',
    purpose: 'choose the staff member a teaching assignment names',
    resource_scope:
      'the live staff records of the one resolved school of the session tenant',
    duty_separation:
      'read-only; employment changes change who is listed and this read changes nothing',
    projection: 'staff id and display name only',
    effect_time_revalidation: ['ENTITLEMENT', 'RELATIONSHIP', 'PROFILE'],
    semantic_digest: 'sem.v1:academic.assignment.staff_choices',
  },
  {
    catalogue_operation_id: 'academic.calendar.list',
    operation_class: 'BUSINESS_HTTP',
    artifact_member: BACKEND_ARTIFACT_MEMBER,
    binding: 'GET /api/v1/academic/calendars',
    client_versions: [],
    requirement_id: 'BP-ACADEMIC-CALENDAR-001',
    acceptance_ids: [
      'BP-ACADEMIC-CALENDAR-AC-001',
      'BP-BLUEPRINT-0050-R01-AC-001',
      'BP-BLUEPRINT-0173-R01-AC-001',
      'BP-BLUEPRINT-0351-R03-AC-001',
    ],
    scope_kind: 'TENANT_SCHOOL_RESOURCE',
    authentication_class: 'USER',
    dependencies: [],
    data_class: 'TENANT_ACADEMIC_RECORD',
    effect_class: 'NONE',
    idempotency: 'NONE',
    gates: [
      'supabase-session',
      'school-capability',
      'read-only',
      'tenant-school-predicate',
      'manifest-admission',
    ],
    audit_policy: 'denial-audited-no-payload',
    signals: [DENIAL_SIGNAL],
    recovery_path: 'stateless read; no effect to replay',
    purpose: 'list the calendar versions of one academic year',
    resource_scope:
      'the calendar versions of the one resolved school inside the session tenant, for the named year',
    duty_separation:
      'read-only; drafting and publication change what this read returns and this read changes nothing',
    projection: 'calendar version views with their terms',
    effect_time_revalidation: ['ENTITLEMENT', 'RELATIONSHIP', 'PROFILE'],
    semantic_digest: 'sem.v1:academic.calendar.list',
  },
  {
    catalogue_operation_id: 'academic.calendar.validation',
    operation_class: 'BUSINESS_HTTP',
    artifact_member: BACKEND_ARTIFACT_MEMBER,
    binding: 'GET /api/v1/academic/calendars/:id/validation',
    client_versions: [],
    requirement_id: 'BP-ACADEMIC-CALENDAR-001',
    acceptance_ids: [
      'BP-ACADEMIC-CALENDAR-AC-001',
      'BP-BLUEPRINT-0050-R01-AC-001',
      'BP-BLUEPRINT-0173-R01-AC-001',
      'BP-BLUEPRINT-0351-R03-AC-001',
    ],
    scope_kind: 'TENANT_SCHOOL_RESOURCE',
    authentication_class: 'USER',
    dependencies: [],
    data_class: 'TENANT_ACADEMIC_RECORD',
    effect_class: 'NONE',
    idempotency: 'NONE',
    gates: [
      'supabase-session',
      'school-capability',
      'read-only',
      'tenant-school-predicate',
      'manifest-admission',
    ],
    audit_policy: 'denial-audited-no-payload',
    signals: [DENIAL_SIGNAL],
    recovery_path: 'stateless read; no effect to replay',
    purpose:
      'show the draft errors of one calendar version before it is published',
    resource_scope:
      'one calendar version of the one resolved school inside the session tenant, with its year bounds',
    duty_separation:
      'read-only; drafting changes what this read returns and publication stays a separate operation',
    projection: 'version id, status and the draft error codes only',
    effect_time_revalidation: ['ENTITLEMENT', 'RELATIONSHIP', 'PROFILE'],
    semantic_digest: 'sem.v1:academic.calendar.validation',
  },
  {
    catalogue_operation_id: 'academic.class_teacher.list',
    operation_class: 'BUSINESS_HTTP',
    artifact_member: BACKEND_ARTIFACT_MEMBER,
    binding: 'GET /api/v1/academic/class-teachers',
    client_versions: [],
    requirement_id: 'BP-ACADEMIC-ASSIGNMENT-001',
    acceptance_ids: [
      'BP-ACADEMIC-ASSIGNMENT-AC-001',
      'BP-BLUEPRINT-0050-R03-AC-001',
      'BP-BLUEPRINT-0087-R01-AC-001',
      'BP-BLUEPRINT-0130-R03-AC-001',
      'BP-BLUEPRINT-0178-R01-AC-001',
    ],
    scope_kind: 'TENANT_SCHOOL_RESOURCE',
    authentication_class: 'USER',
    dependencies: [],
    data_class: 'TENANT_ACADEMIC_RECORD',
    effect_class: 'NONE',
    idempotency: 'NONE',
    gates: [
      'supabase-session',
      'school-capability',
      'read-only',
      'tenant-school-predicate',
      'manifest-admission',
    ],
    audit_policy: 'denial-audited-no-payload',
    signals: [DENIAL_SIGNAL],
    recovery_path: 'stateless read; no effect to replay',
    purpose: 'list the sections of a school with their class teacher',
    resource_scope:
      'the active sections of the one resolved school inside the session tenant',
    duty_separation:
      'read-only; naming and clearing change what this read returns and this read changes nothing',
    projection:
      'section, class and year names with the class teacher id and name',
    effect_time_revalidation: ['ENTITLEMENT', 'RELATIONSHIP', 'PROFILE'],
    semantic_digest: 'sem.v1:academic.class_teacher.list',
  },
  // ------------- ACADEMIC SETUP AND ENROLMENT (FIRST_SCHOOL_PORTAL_V1 rows 15-22)
  //
  // P2 CTO decision OPEN-2 (corrected): every entry maps to exactly one row,
  // and a row has one entry per route that is part of its atomic effect
  // (create plus supersede, draft plus publish, assign plus change plus end).
  // Every route predicates the session tenant plus one school. Rows:
  //   15 BP-ACADEMIC-CALENDAR-001   draft + publish (academic-versions)
  //   16 BP-ACADEMIC-LEVEL-001      create + supersede (locale-policy)
  //   17 BP-ACADEMIC-SUBJECT-001    create + supersede + archive (locale-policy)
  //   18 BP-ACADEMIC-COHORT-001     publish + supersede (academic-versions)
  //   19 BP-ACADEMIC-ASSIGNMENT-001 assign + supersede + end (academic-versions)
  //   21 BP-ENROLMENT-CREATE-001    one membership create
  //   22 BP-PROGRESSION-WITHDRAW-001 one enrolment withdrawal
  // Row 20 (BP-ASSESSMENT-POLICY-001) has no write entry. The delegated
  // 2026-12-11 decision selects academic-publication policy, but its draft/sign
  // writers still lack durable intent/replay. The other assessment policy store
  // stays out. The effect-free current publication-policy read above admits
  // neither writer and does not resolve their missing effect contract.
  // The legacy unversioned CRUD routes (/academic/grade-levels,
  // /classes/grade-levels, /academic/subjects, /academic/terms,
  // /academic-years) are not this block's rows and stay uncatalogued.
  // Listing is not enabling: each binding is served only when the active
  // manifest admits its exact operation id, and the feature-24 admission guard
  // (rows 16, 17) still refuses every locale-policy operation until its own
  // catalogue admits it.
  // PENDING REGISTRATION (B1229, ledger BM-242): on no release list, so every
  // release-restricted runtime refuses it.
  {
    catalogue_operation_id: 'academic.year.choices_read',
    operation_class: 'BUSINESS_HTTP',
    artifact_member: BACKEND_ARTIFACT_MEMBER,
    binding: 'GET /api/v1/academic/calendar-years',
    client_versions: [],
    requirement_id: 'BP-ACADEMIC-YEAR-CHOICES-001',
    acceptance_ids: ['BP-ACADEMIC-YEAR-CHOICES-AC-001'],
    scope_kind: 'TENANT_SCHOOL',
    authentication_class: 'USER',
    dependencies: [],
    data_class: 'TENANT_ACADEMIC_RECORD',
    effect_class: 'NONE',
    idempotency: 'NONE',
    gates: [
      'supabase-session',
      'school-role-scope',
      'tenant-school-predicate',
      'manifest-admission',
    ],
    audit_policy: 'denial-audited-no-payload',
    signals: [DENIAL_SIGNAL],
    recovery_path: 'read the page again; nothing is written',
    purpose:
      'offer the academic years and published calendars a school administrator chooses from',
    resource_scope:
      'session tenant years; calendar versions of the granted school only, at most 100 years a page',
    duty_separation:
      'read-only; creating a year, publishing a calendar and publishing a cohort are separate operations',
    projection:
      'year id, name, start and end dates, and the published calendar id and version number',
    effect_time_revalidation: ['ENTITLEMENT', 'RELATIONSHIP', 'PROFILE'],
    semantic_digest: 'sem.v1:academic.year.choices_read',
  },
  // PENDING REGISTRATION (B1229, ledger BM-242): on no release list, so every
  // release-restricted runtime refuses it.
  {
    catalogue_operation_id: 'academic.assignment.staff_choices_read',
    operation_class: 'BUSINESS_HTTP',
    artifact_member: BACKEND_ARTIFACT_MEMBER,
    binding: 'GET /api/v1/academic/assignments/staff-choices',
    client_versions: [],
    requirement_id: 'BP-ACADEMIC-STAFF-CHOICES-001',
    acceptance_ids: ['BP-ACADEMIC-STAFF-CHOICES-AC-001'],
    scope_kind: 'TENANT_SCHOOL',
    authentication_class: 'USER',
    dependencies: [],
    data_class: 'TENANT_RECORD',
    effect_class: 'NONE',
    idempotency: 'NONE',
    gates: [
      'supabase-session',
      'school-role-scope',
      'tenant-school-predicate',
      'manifest-admission',
    ],
    audit_policy: 'denial-audited-no-payload',
    signals: [DENIAL_SIGNAL],
    recovery_path: 'read the page again; nothing is written',
    purpose:
      'offer the staff members a school administrator may give a teaching assignment',
    resource_scope:
      'session tenant and granted school staff that are not deleted, at most 100 a page',
    duty_separation:
      'read-only; publishing, superseding and ending an assignment are separate operations',
    projection: 'staff id, staff number and name only',
    effect_time_revalidation: ['ENTITLEMENT', 'RELATIONSHIP', 'PROFILE'],
    semantic_digest: 'sem.v1:academic.assignment.staff_choices_read',
  },
  {
    catalogue_operation_id: 'academic.year.create',
    operation_class: 'BUSINESS_HTTP',
    artifact_member: BACKEND_ARTIFACT_MEMBER,
    binding: 'POST /api/v1/academic/calendar-years',
    client_versions: [],
    requirement_id: 'BP-ACADEMIC-CALENDAR-001',
    acceptance_ids: [
      'BP-ACADEMIC-CALENDAR-AC-001',
      'BP-BLUEPRINT-0050-R01-AC-001',
      'BP-BLUEPRINT-0173-R01-AC-001',
      'BP-BLUEPRINT-0351-R03-AC-001',
    ],
    scope_kind: 'TENANT_SCHOOL',
    authentication_class: 'USER',
    dependencies: [],
    data_class: 'TENANT_ACADEMIC_RECORD',
    effect_class: 'ZERO_OR_ONE',
    idempotency: 'INTENT_ID',
    gates: [
      'supabase-session',
      'school-role-scope',
      'tenant-school-predicate',
      'intent-idempotency',
      'manifest-admission',
    ],
    audit_policy: 'denial-audited-no-payload',
    signals: [DENIAL_SIGNAL],
    recovery_path:
      'replay the same intent and body to recover the same academic year projection',
    purpose:
      'create a tenant academic year at its standalone root school before drafting a calendar',
    resource_scope:
      'session tenant and granted leaf, which must be the active root school organization; group leaves refused',
    duty_separation:
      'year creation is not calendar publication and grants no broader tenant authority',
    projection:
      'year id, name, school-local start/end dates and current flag only',
    effect_time_revalidation: ['ENTITLEMENT', 'RELATIONSHIP', 'PROFILE'],
    semantic_digest: 'sem.v1:academic.year.create',
  },
  {
    catalogue_operation_id: 'academic.calendar.draft',
    operation_class: 'BUSINESS_HTTP',
    artifact_member: BACKEND_ARTIFACT_MEMBER,
    binding: 'POST /api/v1/academic/calendars',
    client_versions: [],
    requirement_id: 'BP-ACADEMIC-CALENDAR-001',
    acceptance_ids: [
      'BP-ACADEMIC-CALENDAR-AC-001',
      'BP-BLUEPRINT-0050-R01-AC-001',
      'BP-BLUEPRINT-0173-R01-AC-001',
      'BP-BLUEPRINT-0351-R03-AC-001',
    ],
    scope_kind: 'TENANT_SCHOOL_RESOURCE',
    authentication_class: 'USER',
    dependencies: [],
    data_class: 'TENANT_ACADEMIC_RECORD',
    effect_class: 'ZERO_OR_ONE',
    idempotency: 'INTENT_ID',
    gates: [
      'supabase-session',
      'school-role-scope',
      'tenant-school-predicate',
      'intent-idempotency',
      'manifest-admission',
    ],
    audit_policy: 'denial-audited-no-payload',
    signals: [DENIAL_SIGNAL],
    recovery_path:
      'intent replay returns the same draft; a lost response is reconciled by intent id, never a second draft',
    purpose:
      'draft one validated academic-year/term calendar version for the caller school',
    resource_scope:
      'one draft calendar version at the resolved school inside the session tenant; the academic year is re-read in that tenant',
    duty_separation:
      'a draft is not authoritative; publication is a separate operation',
    projection: 'the calendar version view (id, version, status, terms) only',
    effect_time_revalidation: ['ENTITLEMENT', 'RELATIONSHIP', 'PROFILE'],
    semantic_digest: 'sem.v1:academic.calendar.draft',
  },
  {
    catalogue_operation_id: 'academic.calendar.publish',
    operation_class: 'BUSINESS_HTTP',
    artifact_member: BACKEND_ARTIFACT_MEMBER,
    binding: 'POST /api/v1/academic/calendars/:id/publish',
    client_versions: [],
    requirement_id: 'BP-ACADEMIC-CALENDAR-001',
    acceptance_ids: [
      'BP-ACADEMIC-CALENDAR-AC-001',
      'BP-BLUEPRINT-0050-R01-AC-001',
      'BP-BLUEPRINT-0173-R01-AC-001',
      'BP-BLUEPRINT-0351-R03-AC-001',
    ],
    scope_kind: 'TENANT_SCHOOL_RESOURCE',
    authentication_class: 'USER',
    dependencies: ['academic.calendar.draft'],
    data_class: 'TENANT_ACADEMIC_RECORD',
    effect_class: 'ZERO_OR_ONE',
    idempotency: 'INTENT_ID',
    gates: [
      'supabase-session',
      'school-role-scope',
      'tenant-school-predicate',
      'intent-idempotency',
      'manifest-admission',
    ],
    audit_policy: 'denial-audited-no-payload',
    signals: [DENIAL_SIGNAL],
    recovery_path:
      'intent replay returns the published version; a stale supersedes_version_id is refused under the compare-and-set',
    purpose:
      'publish one validated draft calendar version, superseding the reviewed published version',
    resource_scope:
      'one draft calendar version (path id) at the resolved school inside the session tenant',
    duty_separation:
      'publication never edits a published version in place; the superseded version and its terms stay readable',
    projection: 'the published calendar version view only',
    effect_time_revalidation: ['ENTITLEMENT', 'RELATIONSHIP', 'PROFILE'],
    semantic_digest: 'sem.v1:academic.calendar.publish',
  },
  {
    catalogue_operation_id: 'academic.level_structure.create',
    operation_class: 'BUSINESS_HTTP',
    artifact_member: BACKEND_ARTIFACT_MEMBER,
    binding: 'POST /api/v1/academic/level-structures',
    client_versions: [],
    requirement_id: 'BP-ACADEMIC-LEVEL-001',
    acceptance_ids: [
      'BP-ACADEMIC-LEVEL-AC-001',
      'BP-BLUEPRINT-0351-R01-AC-001',
    ],
    scope_kind: 'TENANT_SCHOOL_RESOURCE',
    authentication_class: 'USER',
    dependencies: [],
    data_class: 'TENANT_ACADEMIC_RECORD',
    effect_class: 'ZERO_OR_ONE',
    idempotency: 'INTENT_ID',
    gates: [
      'locale-policy-admission',
      'supabase-session',
      'locale-policy-capability',
      'tenant-school-predicate',
      'throttle-locale-write',
      'intent-idempotency',
      'manifest-admission',
    ],
    audit_policy: 'denial-audited-no-payload',
    signals: [DENIAL_SIGNAL],
    recovery_path:
      'intent replay returns the same first version; a second first version is refused as STRUCTURE_EXISTS',
    purpose: 'create the first level structure version of one school',
    resource_scope:
      'one level structure at the body organization_id, covered by the caller capability schools inside the session tenant',
    duty_separation: 'superseding the structure is a separate operation',
    projection:
      'the level structure version view (id, version, effective date, levels) only',
    effect_time_revalidation: ['ENTITLEMENT', 'RELATIONSHIP', 'PROFILE'],
    semantic_digest: 'sem.v1:academic.level_structure.create',
  },
  {
    catalogue_operation_id: 'academic.level_structure.supersede',
    operation_class: 'BUSINESS_HTTP',
    artifact_member: BACKEND_ARTIFACT_MEMBER,
    binding: 'POST /api/v1/academic/level-structures/:id/supersede',
    client_versions: [],
    requirement_id: 'BP-ACADEMIC-LEVEL-001',
    acceptance_ids: [
      'BP-ACADEMIC-LEVEL-AC-001',
      'BP-BLUEPRINT-0351-R01-AC-001',
    ],
    scope_kind: 'TENANT_SCHOOL_RESOURCE',
    authentication_class: 'USER',
    dependencies: ['academic.level_structure.create'],
    data_class: 'TENANT_ACADEMIC_RECORD',
    effect_class: 'ZERO_OR_ONE',
    idempotency: 'INTENT_ID',
    gates: [
      'locale-policy-admission',
      'supabase-session',
      'locale-policy-capability',
      'tenant-school-predicate',
      'throttle-locale-write',
      'intent-idempotency',
      'manifest-admission',
    ],
    audit_policy: 'denial-audited-no-payload',
    signals: [DENIAL_SIGNAL],
    recovery_path:
      'intent replay returns the same superseding version; a stale base version is refused',
    purpose:
      'supersede the current level structure of one school with a new effective-dated version',
    resource_scope:
      'one level structure version (path id) at the query organization_id, covered by the caller capability schools inside the session tenant',
    duty_separation:
      'the prior version is kept immutable, so memberships and historical labels that reference its levels never change',
    projection: 'the superseding level structure version view only',
    effect_time_revalidation: ['ENTITLEMENT', 'RELATIONSHIP', 'PROFILE'],
    semantic_digest: 'sem.v1:academic.level_structure.supersede',
  },
  {
    catalogue_operation_id: 'academic.subject.create',
    operation_class: 'BUSINESS_HTTP',
    artifact_member: BACKEND_ARTIFACT_MEMBER,
    binding: 'POST /api/v1/academic/subject-versions',
    client_versions: [],
    requirement_id: 'BP-ACADEMIC-SUBJECT-001',
    acceptance_ids: [
      'BP-ACADEMIC-SUBJECT-AC-001',
      'BP-BLUEPRINT-0351-R02-AC-001',
    ],
    scope_kind: 'TENANT_SCHOOL_RESOURCE',
    authentication_class: 'USER',
    dependencies: [],
    data_class: 'TENANT_ACADEMIC_RECORD',
    effect_class: 'ZERO_OR_ONE',
    idempotency: 'INTENT_ID',
    gates: [
      'locale-policy-admission',
      'supabase-session',
      'locale-policy-capability',
      'tenant-school-predicate',
      'throttle-locale-write',
      'intent-idempotency',
      'manifest-admission',
    ],
    audit_policy: 'denial-audited-no-payload',
    signals: [DENIAL_SIGNAL],
    recovery_path:
      'intent replay returns the same subject; a duplicate code or name is refused',
    purpose: 'create one school subject definition at version 1',
    resource_scope:
      'one subject at the body organization_id, covered by the caller capability schools inside the session tenant',
    duty_separation: 'supersede and archive are separate operations',
    projection:
      'the subject version view (id, code, name, curriculum version, status) only',
    effect_time_revalidation: ['ENTITLEMENT', 'RELATIONSHIP', 'PROFILE'],
    semantic_digest: 'sem.v1:academic.subject.create',
  },
  {
    catalogue_operation_id: 'academic.subject.supersede',
    operation_class: 'BUSINESS_HTTP',
    artifact_member: BACKEND_ARTIFACT_MEMBER,
    binding: 'POST /api/v1/academic/subject-versions/:id/supersede',
    client_versions: [],
    requirement_id: 'BP-ACADEMIC-SUBJECT-001',
    acceptance_ids: [
      'BP-ACADEMIC-SUBJECT-AC-001',
      'BP-BLUEPRINT-0351-R02-AC-001',
    ],
    scope_kind: 'TENANT_SCHOOL_RESOURCE',
    authentication_class: 'USER',
    dependencies: ['academic.subject.create'],
    data_class: 'TENANT_ACADEMIC_RECORD',
    effect_class: 'ZERO_OR_ONE',
    idempotency: 'INTENT_ID',
    gates: [
      'locale-policy-admission',
      'supabase-session',
      'locale-policy-capability',
      'tenant-school-predicate',
      'throttle-locale-write',
      'intent-idempotency',
      'manifest-admission',
    ],
    audit_policy: 'denial-audited-no-payload',
    signals: [DENIAL_SIGNAL],
    recovery_path:
      'intent replay returns the same version N+1; a stale base version or an archived subject is refused',
    purpose:
      'supersede one school subject definition with version N+1, keeping version N',
    resource_scope:
      'one subject version (path id) at the query organization_id, covered by the caller capability schools inside the session tenant',
    duty_separation:
      'version N is kept, so grades and assignments that reference it keep resolving',
    projection: 'the superseding subject version view only',
    effect_time_revalidation: ['ENTITLEMENT', 'RELATIONSHIP', 'PROFILE'],
    semantic_digest: 'sem.v1:academic.subject.supersede',
  },
  {
    catalogue_operation_id: 'academic.subject.archive',
    operation_class: 'BUSINESS_HTTP',
    artifact_member: BACKEND_ARTIFACT_MEMBER,
    binding: 'POST /api/v1/academic/subject-versions/:id/archive',
    client_versions: [],
    requirement_id: 'BP-ACADEMIC-SUBJECT-001',
    acceptance_ids: [
      'BP-ACADEMIC-SUBJECT-AC-001',
      'BP-BLUEPRINT-0351-R02-AC-001',
    ],
    scope_kind: 'TENANT_SCHOOL_RESOURCE',
    authentication_class: 'USER',
    dependencies: ['academic.subject.create'],
    data_class: 'TENANT_ACADEMIC_RECORD',
    effect_class: 'ZERO_OR_ONE',
    idempotency: 'INTENT_ID',
    gates: [
      'locale-policy-admission',
      'supabase-session',
      'locale-policy-capability',
      'tenant-school-predicate',
      'throttle-locale-write',
      'intent-idempotency',
      'manifest-admission',
    ],
    audit_policy: 'denial-audited-no-payload',
    signals: [DENIAL_SIGNAL],
    recovery_path:
      'intent replay returns the archived subject; a stale base version is refused',
    purpose: 'archive one school subject so it is not selectable for new work',
    resource_scope:
      'one subject version (path id) at the query organization_id, covered by the caller capability schools inside the session tenant',
    duty_separation:
      'archive is a status change only; every reference to any version still resolves',
    projection: 'the archived subject version view only',
    effect_time_revalidation: ['ENTITLEMENT', 'RELATIONSHIP', 'PROFILE'],
    semantic_digest: 'sem.v1:academic.subject.archive',
  },
  {
    catalogue_operation_id: 'academic.cohort.publish',
    operation_class: 'BUSINESS_HTTP',
    artifact_member: BACKEND_ARTIFACT_MEMBER,
    binding: 'POST /api/v1/academic/cohorts',
    client_versions: [],
    requirement_id: 'BP-ACADEMIC-COHORT-001',
    acceptance_ids: [
      'BP-ACADEMIC-COHORT-AC-001',
      'BP-BLUEPRINT-0050-R02-AC-001',
    ],
    scope_kind: 'TENANT_SCHOOL_RESOURCE',
    authentication_class: 'USER',
    dependencies: [],
    data_class: 'TENANT_ACADEMIC_RECORD',
    effect_class: 'ZERO_OR_ONE',
    idempotency: 'INTENT_ID',
    gates: [
      'supabase-session',
      'school-role-scope',
      'tenant-school-predicate',
      'intent-idempotency',
      'manifest-admission',
    ],
    audit_policy: 'denial-audited-no-payload',
    signals: [DENIAL_SIGNAL],
    recovery_path:
      'intent replay returns the same cohort; a lost response is reconciled by intent id, never a second cohort',
    purpose: 'publish one new class/cohort in one published academic period',
    resource_scope:
      'one cohort at the resolved school inside the session tenant; calendar version and level are re-read at that school',
    duty_separation: 'superseding the cohort is a separate operation',
    projection:
      'the cohort version view (cohort key, version, calendar version, level, capacity) only',
    effect_time_revalidation: ['ENTITLEMENT', 'RELATIONSHIP', 'PROFILE'],
    semantic_digest: 'sem.v1:academic.cohort.publish',
  },
  {
    catalogue_operation_id: 'academic.cohort.supersede',
    operation_class: 'BUSINESS_HTTP',
    artifact_member: BACKEND_ARTIFACT_MEMBER,
    binding: 'POST /api/v1/academic/cohorts/:cohortKey/supersede',
    client_versions: [],
    requirement_id: 'BP-ACADEMIC-COHORT-001',
    acceptance_ids: [
      'BP-ACADEMIC-COHORT-AC-001',
      'BP-BLUEPRINT-0050-R02-AC-001',
    ],
    scope_kind: 'TENANT_SCHOOL_RESOURCE',
    authentication_class: 'USER',
    dependencies: ['academic.cohort.publish'],
    data_class: 'TENANT_ACADEMIC_RECORD',
    effect_class: 'ZERO_OR_ONE',
    idempotency: 'INTENT_ID',
    gates: [
      'supabase-session',
      'school-role-scope',
      'tenant-school-predicate',
      'intent-idempotency',
      'manifest-admission',
    ],
    audit_policy: 'denial-audited-no-payload',
    signals: [DENIAL_SIGNAL],
    recovery_path:
      'intent replay returns the same superseding version; a stale base version or a capacity below active members is refused',
    purpose:
      'supersede the reviewed version of one cohort with the next version',
    resource_scope:
      'one cohort (path cohort key) at the resolved school inside the session tenant',
    duty_separation:
      'memberships keep the version they were created against; the superseding version applies only to new work',
    projection: 'the superseding cohort version view only',
    effect_time_revalidation: ['ENTITLEMENT', 'RELATIONSHIP', 'PROFILE'],
    semantic_digest: 'sem.v1:academic.cohort.supersede',
  },
  {
    catalogue_operation_id: 'academic.assignment.assign',
    operation_class: 'BUSINESS_HTTP',
    artifact_member: BACKEND_ARTIFACT_MEMBER,
    binding: 'POST /api/v1/academic/assignments',
    client_versions: [],
    requirement_id: 'BP-ACADEMIC-ASSIGNMENT-001',
    acceptance_ids: [
      'BP-ACADEMIC-ASSIGNMENT-AC-001',
      'BP-BLUEPRINT-0050-R03-AC-001',
      'BP-BLUEPRINT-0087-R01-AC-001',
      'BP-BLUEPRINT-0130-R03-AC-001',
      'BP-BLUEPRINT-0178-R01-AC-001',
    ],
    scope_kind: 'TENANT_SCHOOL_RESOURCE',
    authentication_class: 'USER',
    dependencies: [],
    data_class: 'TENANT_ACADEMIC_RECORD',
    effect_class: 'ZERO_OR_ONE',
    idempotency: 'INTENT_ID',
    gates: [
      'supabase-session',
      'school-capability',
      'tenant-school-predicate',
      'intent-idempotency',
      'manifest-admission',
    ],
    audit_policy: 'denial-audited-no-payload',
    signals: [DENIAL_SIGNAL],
    recovery_path:
      'intent replay returns the same assignment; an overlapping published assignment is refused',
    purpose:
      'assign one staff member to one subject and cohort for an effective period',
    resource_scope:
      'one assignment at the resolved school inside the session tenant, within the caller assignment grant schools; staff employment and cohort version are re-read at that school',
    duty_separation:
      'change and removal are separate operations; each appends a version',
    projection:
      'the assignment version view (assignment key, version, staff, cohort version, subject, effective range) only',
    effect_time_revalidation: ['ENTITLEMENT', 'RELATIONSHIP', 'PROFILE'],
    semantic_digest: 'sem.v1:academic.assignment.assign',
  },
  {
    catalogue_operation_id: 'academic.assignment.supersede',
    operation_class: 'BUSINESS_HTTP',
    artifact_member: BACKEND_ARTIFACT_MEMBER,
    binding: 'POST /api/v1/academic/assignments/:assignmentKey/supersede',
    client_versions: [],
    requirement_id: 'BP-ACADEMIC-ASSIGNMENT-001',
    acceptance_ids: [
      'BP-ACADEMIC-ASSIGNMENT-AC-001',
      'BP-BLUEPRINT-0050-R03-AC-001',
      'BP-BLUEPRINT-0087-R01-AC-001',
      'BP-BLUEPRINT-0130-R03-AC-001',
      'BP-BLUEPRINT-0178-R01-AC-001',
    ],
    scope_kind: 'TENANT_SCHOOL_RESOURCE',
    authentication_class: 'USER',
    dependencies: ['academic.assignment.assign'],
    data_class: 'TENANT_ACADEMIC_RECORD',
    effect_class: 'ZERO_OR_ONE',
    idempotency: 'INTENT_ID',
    gates: [
      'supabase-session',
      'school-capability',
      'tenant-school-predicate',
      'intent-idempotency',
      'manifest-admission',
    ],
    audit_policy: 'denial-audited-no-payload',
    signals: [DENIAL_SIGNAL],
    recovery_path:
      'intent replay returns the same superseding version; a stale base version or stale employment is refused',
    purpose: 'change one staff assignment by superseding its reviewed version',
    resource_scope:
      'one assignment (path assignment key) at the resolved school inside the session tenant, within the caller assignment grant schools',
    duty_separation:
      'the prior version is kept, so work done under it stays attributed',
    projection: 'the superseding assignment version view only',
    effect_time_revalidation: ['ENTITLEMENT', 'RELATIONSHIP', 'PROFILE'],
    semantic_digest: 'sem.v1:academic.assignment.supersede',
  },
  {
    catalogue_operation_id: 'academic.assignment.end',
    operation_class: 'BUSINESS_HTTP',
    artifact_member: BACKEND_ARTIFACT_MEMBER,
    binding: 'POST /api/v1/academic/assignments/:assignmentKey/end',
    client_versions: [],
    requirement_id: 'BP-ACADEMIC-ASSIGNMENT-001',
    acceptance_ids: [
      'BP-ACADEMIC-ASSIGNMENT-AC-001',
      'BP-BLUEPRINT-0050-R03-AC-001',
      'BP-BLUEPRINT-0087-R01-AC-001',
      'BP-BLUEPRINT-0130-R03-AC-001',
      'BP-BLUEPRINT-0178-R01-AC-001',
    ],
    scope_kind: 'TENANT_SCHOOL_RESOURCE',
    authentication_class: 'USER',
    dependencies: ['academic.assignment.assign'],
    data_class: 'TENANT_ACADEMIC_RECORD',
    effect_class: 'ZERO_OR_ONE',
    idempotency: 'INTENT_ID',
    gates: [
      'supabase-session',
      'school-capability',
      'tenant-school-predicate',
      'intent-idempotency',
      'manifest-admission',
    ],
    audit_policy: 'denial-audited-no-payload',
    signals: [DENIAL_SIGNAL],
    recovery_path:
      'intent replay returns the same ending version; a stale base version or an invalid range is refused',
    purpose:
      'remove one staff assignment from a day on by appending an ending version',
    resource_scope:
      'one assignment (path assignment key) at the resolved school inside the session tenant, within the caller assignment grant schools',
    duty_separation:
      'removal appends a version with an end day; work before it stays attributed',
    projection: 'the ending assignment version view only',
    effect_time_revalidation: ['ENTITLEMENT', 'RELATIONSHIP', 'PROFILE'],
    semantic_digest: 'sem.v1:academic.assignment.end',
  },
  {
    catalogue_operation_id: 'academic.class_teacher.assign',
    operation_class: 'BUSINESS_HTTP',
    artifact_member: BACKEND_ARTIFACT_MEMBER,
    binding: 'PUT /api/v1/academic/class-teachers/:sectionId',
    client_versions: [],
    requirement_id: 'BP-ACADEMIC-ASSIGNMENT-001',
    acceptance_ids: [
      'BP-ACADEMIC-ASSIGNMENT-AC-001',
      'BP-BLUEPRINT-0050-R03-AC-001',
      'BP-BLUEPRINT-0087-R01-AC-001',
      'BP-BLUEPRINT-0130-R03-AC-001',
      'BP-BLUEPRINT-0178-R01-AC-001',
    ],
    scope_kind: 'TENANT_SCHOOL_RESOURCE',
    authentication_class: 'USER',
    dependencies: [],
    data_class: 'TENANT_ACADEMIC_RECORD',
    effect_class: 'ZERO_OR_ONE',
    idempotency: 'INTENT_ID',
    gates: [
      'supabase-session',
      'school-capability',
      'tenant-school-predicate',
      'intent-idempotency',
      'manifest-admission',
    ],
    audit_policy: 'denial-audited-no-payload',
    signals: [DENIAL_SIGNAL],
    recovery_path: 'replay the same intent and body to recover the same answer',
    purpose: 'name the class teacher of one section',
    resource_scope:
      'one active section of the one resolved school; the staff member is eligible staff of that school on the school date',
    duty_separation:
      'naming a class teacher grants no capability and changes no subject assignment',
    projection: 'section id and class teacher staff id only',
    effect_time_revalidation: ['ENTITLEMENT', 'RELATIONSHIP', 'PROFILE'],
    semantic_digest: 'sem.v1:academic.class_teacher.assign',
  },
  {
    catalogue_operation_id: 'academic.class_teacher.clear',
    operation_class: 'BUSINESS_HTTP',
    artifact_member: BACKEND_ARTIFACT_MEMBER,
    binding: 'DELETE /api/v1/academic/class-teachers/:sectionId',
    client_versions: [],
    requirement_id: 'BP-ACADEMIC-ASSIGNMENT-001',
    acceptance_ids: [
      'BP-ACADEMIC-ASSIGNMENT-AC-001',
      'BP-BLUEPRINT-0050-R03-AC-001',
      'BP-BLUEPRINT-0087-R01-AC-001',
      'BP-BLUEPRINT-0130-R03-AC-001',
      'BP-BLUEPRINT-0178-R01-AC-001',
    ],
    scope_kind: 'TENANT_SCHOOL_RESOURCE',
    authentication_class: 'USER',
    dependencies: [],
    data_class: 'TENANT_ACADEMIC_RECORD',
    effect_class: 'ZERO_OR_ONE',
    idempotency: 'INTENT_ID',
    gates: [
      'supabase-session',
      'school-capability',
      'tenant-school-predicate',
      'intent-idempotency',
      'manifest-admission',
    ],
    audit_policy: 'denial-audited-no-payload',
    signals: [DENIAL_SIGNAL],
    recovery_path:
      'repeat the same request: the section stays without a class teacher',
    purpose: 'clear the class teacher of one section',
    resource_scope:
      'one active section of the one resolved school inside the session tenant',
    duty_separation: 'clearing a class teacher changes no subject assignment',
    projection: 'section id and an empty class teacher only',
    effect_time_revalidation: ['ENTITLEMENT', 'RELATIONSHIP', 'PROFILE'],
    semantic_digest: 'sem.v1:academic.class_teacher.clear',
  },
  {
    catalogue_operation_id: 'enrolment.prerequisite-policy.draft',
    operation_class: 'BUSINESS_HTTP',
    artifact_member: BACKEND_ARTIFACT_MEMBER,
    binding: 'POST /api/v1/enrolment-prerequisite-policies',
    client_versions: [],
    requirement_id: 'BP-ENROLMENT-CREATE-001',
    acceptance_ids: [
      'BP-ENROLMENT-CREATE-AC-001',
      'BP-BLUEPRINT-0051-R01-AC-001',
      'BP-BLUEPRINT-0204-R01-AC-001',
      'BP-BLUEPRINT-0205-R01-AC-001',
      'BP-BLUEPRINT-0215-R02-AC-001',
      'BP-BLUEPRINT-0470-R04-AC-001',
      'BP-BLUEPRINT-0471-R01-AC-001',
      'BP-BLUEPRINT-0545-R04-AC-001',
    ],
    scope_kind: 'TENANT_SCHOOL_RESOURCE',
    authentication_class: 'USER',
    dependencies: [],
    data_class: 'TENANT_ACADEMIC_RECORD',
    effect_class: 'ZERO_OR_ONE',
    idempotency: 'INTENT_ID',
    gates: [
      'supabase-session',
      'school-capability',
      'tenant-school-predicate',
      'intent-idempotency',
      'manifest-admission',
    ],
    audit_policy: 'denial-audited-no-payload',
    signals: [DENIAL_SIGNAL],
    recovery_path:
      'intent replay returns the same draft; an intent reused with different content is a typed conflict',
    purpose:
      'draft one new prerequisite policy version for one school, decided by the caller current school grant and never by a role label (delegated decision 2026-12-11, not owner-signed)',
    resource_scope:
      'one draft at the body organization_id, covered by the caller school grant inside the session tenant',
    duty_separation:
      'a draft authorizes nothing; only a published version is read by the prerequisite write',
    projection: 'the policy version view only',
    effect_time_revalidation: ['ENTITLEMENT', 'RELATIONSHIP', 'PROFILE'],
    semantic_digest: 'sem.v1:enrolment.prerequisite-policy.draft',
  },
  {
    catalogue_operation_id: 'enrolment.prerequisite-policy.publish',
    operation_class: 'BUSINESS_HTTP',
    artifact_member: BACKEND_ARTIFACT_MEMBER,
    binding: 'POST /api/v1/enrolment-prerequisite-policies/:id/publish',
    client_versions: [],
    requirement_id: 'BP-ENROLMENT-CREATE-001',
    acceptance_ids: [
      'BP-ENROLMENT-CREATE-AC-001',
      'BP-BLUEPRINT-0051-R01-AC-001',
      'BP-BLUEPRINT-0204-R01-AC-001',
      'BP-BLUEPRINT-0205-R01-AC-001',
      'BP-BLUEPRINT-0215-R02-AC-001',
      'BP-BLUEPRINT-0470-R04-AC-001',
      'BP-BLUEPRINT-0471-R01-AC-001',
      'BP-BLUEPRINT-0545-R04-AC-001',
    ],
    scope_kind: 'TENANT_SCHOOL_RESOURCE',
    authentication_class: 'USER',
    dependencies: [],
    data_class: 'TENANT_ACADEMIC_RECORD',
    effect_class: 'ZERO_OR_ONE',
    idempotency: 'INTENT_ID',
    gates: [
      'supabase-session',
      'school-capability',
      'tenant-school-predicate',
      'intent-idempotency',
      'manifest-admission',
    ],
    audit_policy: 'denial-audited-no-payload',
    signals: [DENIAL_SIGNAL],
    recovery_path:
      'intent replay returns the same published version; published versions are immutable and a newer publish supersedes',
    purpose:
      'publish one draft prerequisite policy version for one school, decided by the caller current school grant and never by a role label (delegated decision 2026-12-11, not owner-signed)',
    resource_scope:
      'one version at the body organization_id, re-read at that school inside the session tenant and covered by the caller school grant',
    duty_separation:
      'publishing changes which policy the prerequisite write reads; it authorizes no learner by itself',
    projection: 'the policy version view only',
    effect_time_revalidation: ['ENTITLEMENT', 'RELATIONSHIP', 'PROFILE'],
    semantic_digest: 'sem.v1:enrolment.prerequisite-policy.publish',
  },
  {
    catalogue_operation_id: 'enrolment.prerequisite.authorize',
    operation_class: 'BUSINESS_HTTP',
    artifact_member: BACKEND_ARTIFACT_MEMBER,
    binding: 'POST /api/v1/enrolment-prerequisites',
    client_versions: [],
    requirement_id: 'BP-ENROLMENT-CREATE-001',
    acceptance_ids: [
      'BP-ENROLMENT-CREATE-AC-001',
      'BP-BLUEPRINT-0051-R01-AC-001',
      'BP-BLUEPRINT-0204-R01-AC-001',
      'BP-BLUEPRINT-0205-R01-AC-001',
      'BP-BLUEPRINT-0215-R02-AC-001',
      'BP-BLUEPRINT-0470-R04-AC-001',
      'BP-BLUEPRINT-0471-R01-AC-001',
      'BP-BLUEPRINT-0545-R04-AC-001',
    ],
    scope_kind: 'TENANT_SCHOOL_RESOURCE',
    authentication_class: 'USER',
    dependencies: [],
    data_class: 'TENANT_ACADEMIC_RECORD',
    effect_class: 'ZERO_OR_ONE',
    idempotency: 'INTENT_ID',
    gates: [
      'supabase-session',
      'school-capability',
      'tenant-school-predicate',
      'intent-idempotency',
      'manifest-admission',
    ],
    audit_policy: 'denial-audited-no-payload',
    signals: [DENIAL_SIGNAL],
    recovery_path:
      'intent replay returns the same record; an intent reused with different content is a typed conflict',
    purpose:
      'authorize one prerequisite record for one learner at one school, against the school published prerequisite policy (delegated decision 2026-12-11, not owner-signed)',
    resource_scope:
      'one record at the body organization_id, covered by the caller school grant inside the session tenant; the learner is re-read at that school',
    duty_separation:
      'the prerequisite policy is a separate operation; the membership consumes this record exactly once',
    projection: 'the prerequisite record view only',
    effect_time_revalidation: ['ENTITLEMENT', 'RELATIONSHIP', 'PROFILE'],
    semantic_digest: 'sem.v1:enrolment.prerequisite.authorize',
  },
  {
    catalogue_operation_id: 'enrolment.membership.create',
    operation_class: 'BUSINESS_HTTP',
    artifact_member: BACKEND_ARTIFACT_MEMBER,
    binding: 'POST /api/v1/enrolment-memberships',
    client_versions: [],
    requirement_id: 'BP-ENROLMENT-CREATE-001',
    acceptance_ids: [
      'BP-ENROLMENT-CREATE-AC-001',
      'BP-BLUEPRINT-0051-R01-AC-001',
      'BP-BLUEPRINT-0204-R01-AC-001',
      'BP-BLUEPRINT-0205-R01-AC-001',
      'BP-BLUEPRINT-0215-R02-AC-001',
      'BP-BLUEPRINT-0470-R04-AC-001',
      'BP-BLUEPRINT-0471-R01-AC-001',
      'BP-BLUEPRINT-0545-R04-AC-001',
    ],
    scope_kind: 'TENANT_SCHOOL_RESOURCE',
    authentication_class: 'USER',
    dependencies: [],
    data_class: 'TENANT_ACADEMIC_RECORD',
    effect_class: 'ZERO_OR_ONE',
    idempotency: 'INTENT_ID',
    gates: [
      'supabase-session',
      'school-capability',
      'tenant-school-predicate',
      'intent-idempotency',
      'manifest-admission',
    ],
    audit_policy: 'denial-audited-no-payload',
    signals: [DENIAL_SIGNAL],
    recovery_path:
      'intent replay returns the same membership; a lost response is reconciled by intent id, never a second membership',
    purpose:
      'create one learner-school-period-cohort membership from one authorized, unconsumed prerequisite',
    resource_scope:
      'one membership at the body organization_id, covered by the caller school grant inside the session tenant; learner, cohort version and prerequisite are re-read at that school',
    duty_separation:
      'prerequisite policy and prerequisite authorization are separate operations; the membership consumes its prerequisite exactly once',
    projection:
      'the membership view (ids, cohort and calendar version, effective date, status) only',
    effect_time_revalidation: ['ENTITLEMENT', 'RELATIONSHIP', 'PROFILE'],
    semantic_digest: 'sem.v1:enrolment.membership.create',
  },
  {
    catalogue_operation_id: 'progression.enrolment.withdraw',
    operation_class: 'BUSINESS_HTTP',
    artifact_member: BACKEND_ARTIFACT_MEMBER,
    binding: 'POST /api/v1/enrollments/:id/withdraw',
    client_versions: [],
    requirement_id: 'BP-PROGRESSION-WITHDRAW-001',
    acceptance_ids: [
      'BP-PROGRESSION-WITHDRAW-AC-001',
      'BP-BLUEPRINT-0034-R01-AC-001',
      'BP-BLUEPRINT-0210-R04-AC-001',
      'BP-BLUEPRINT-0213-R01-AC-001',
      'BP-BLUEPRINT-0548-R04-AC-001',
      'BP-BLUEPRINT-0557-AC-001',
    ],
    scope_kind: 'TENANT_SCHOOL_RESOURCE',
    authentication_class: 'USER',
    dependencies: [],
    data_class: 'TENANT_ACADEMIC_RECORD',
    effect_class: 'ZERO_OR_ONE',
    idempotency: 'INTENT_ID',
    gates: [
      'supabase-session',
      'school-capability',
      'tenant-school-predicate',
      'throttle-withdraw',
      'intent-idempotency',
      'manifest-admission',
    ],
    audit_policy: 'denial-audited-no-payload',
    signals: [DENIAL_SIGNAL],
    recovery_path:
      'intent replay returns the recorded exit; a terminal enrolment is refused under the status compare-and-set',
    purpose:
      'end one active enrolment at an explicit past effective time and reason, closing only active operational memberships',
    resource_scope:
      'one enrolment (path id) inside the session tenant whose learner belongs to a school the caller withdrawal grant covers',
    duty_separation:
      'withdrawal implies no other progression decision; financial, academic and audit history is retained; corrections are a separate operation',
    projection:
      'the exit view (exit id, effective time, reason, closed memberships) only',
    effect_time_revalidation: ['ENTITLEMENT', 'RELATIONSHIP', 'PROFILE'],
    semantic_digest: 'sem.v1:progression.enrolment.withdraw',
  },
  // Feature 31 FR-041/FR-042, kept equal to fragments/enrolment-reads.entries.ts.
  {
    catalogue_operation_id: 'enrolment.prerequisite-policy.read',
    operation_class: 'BUSINESS_HTTP',
    artifact_member: BACKEND_ARTIFACT_MEMBER,
    binding: 'GET /api/v1/enrolment-prerequisite-policies/published',
    client_versions: [],
    requirement_id: 'enrolment.prerequisite-policy.read',
    acceptance_ids: ['enrolment.prerequisite-policy.read'],
    scope_kind: 'TENANT_SCHOOL_RESOURCE',
    authentication_class: 'USER',
    dependencies: [],
    data_class: 'TENANT_ACADEMIC_RECORD',
    effect_class: 'NONE',
    idempotency: 'NONE',
    gates: [
      'supabase-session',
      'school-capability',
      'tenant-school-predicate',
      'read-only',
      'manifest-admission',
    ],
    audit_policy: 'denial-audited-no-payload',
    signals: [DENIAL_SIGNAL],
    recovery_path: 'stateless read; no effect to replay',
    purpose: "read the school's current published prerequisite policy",
    resource_scope:
      'the one leaf school of the caller school grant inside the session tenant',
    duty_separation:
      'reading a policy neither drafts nor publishes one; those are separate operations',
    projection: 'the policy version view, or a null policy',
    effect_time_revalidation: ['ENTITLEMENT', 'RELATIONSHIP', 'PROFILE'],
    semantic_digest: 'sem.v1:enrolment.prerequisite-policy.read',
  },
  {
    catalogue_operation_id: 'enrolment.membership.list',
    operation_class: 'BUSINESS_HTTP',
    artifact_member: BACKEND_ARTIFACT_MEMBER,
    binding: 'GET /api/v1/enrolment-memberships',
    client_versions: [],
    requirement_id: 'enrolment.membership.list',
    acceptance_ids: ['enrolment.membership.list'],
    scope_kind: 'TENANT_SCHOOL_RESOURCE',
    authentication_class: 'USER',
    dependencies: [],
    data_class: 'TENANT_ACADEMIC_RECORD',
    effect_class: 'NONE',
    idempotency: 'NONE',
    gates: [
      'supabase-session',
      'school-capability',
      'tenant-school-predicate',
      'read-only',
      'manifest-admission',
    ],
    audit_policy: 'denial-audited-no-payload',
    signals: [DENIAL_SIGNAL],
    recovery_path: 'stateless read; no effect to replay',
    purpose: 'list the memberships of one cohort, with any recorded end',
    resource_scope:
      'one cohort of a school of the caller school grant inside the session tenant, keyset pages of at most 100',
    duty_separation:
      'listing changes nothing; enrolment and withdrawal are separate operations',
    projection: 'the declared membership list fields only',
    effect_time_revalidation: ['ENTITLEMENT', 'RELATIONSHIP', 'PROFILE'],
    semantic_digest: 'sem.v1:enrolment.membership.list',
  },
  // Not part of the row 19 write block: the read beside the legacy
  // assign-teacher write (that write stays uncatalogued).
  {
    catalogue_operation_id: 'timetable.assignable_teacher.list',
    operation_class: 'BUSINESS_HTTP',
    artifact_member: BACKEND_ARTIFACT_MEMBER,
    binding: 'GET /api/v1/timetables/assign-teacher/candidates',
    client_versions: [],
    requirement_id: 'BP-ACADEMIC-ASSIGNMENT-001',
    acceptance_ids: [
      'BP-ACADEMIC-ASSIGNMENT-AC-001',
      'BP-BLUEPRINT-0050-R03-AC-001',
      'BP-BLUEPRINT-0087-R01-AC-001',
      'BP-BLUEPRINT-0130-R03-AC-001',
      'BP-BLUEPRINT-0178-R01-AC-001',
    ],
    scope_kind: 'TENANT_SCHOOL_RESOURCE',
    authentication_class: 'USER',
    dependencies: [],
    data_class: 'TENANT_ACADEMIC_RECORD',
    effect_class: 'NONE',
    idempotency: 'NONE',
    gates: [
      'supabase-session',
      'school-capability',
      'read-only',
      'tenant-school-predicate',
      'manifest-admission',
    ],
    audit_policy: 'denial-audited-no-payload',
    signals: [DENIAL_SIGNAL],
    recovery_path: 'stateless read; re-request the next cursor page',
    purpose:
      'list who may be assigned to teach at the school of one class section, keyset-paged, at most 100 per page',
    resource_scope:
      'one class section (query classId) inside the caller tenant, within the caller assignment grant schools; the school is the section school, never caller-selected',
    duty_separation: 'read-only; assigning is a separate operation',
    projection: 'user id, staff id or null and display name only',
    effect_time_revalidation: ['ENTITLEMENT', 'RELATIONSHIP', 'PROFILE'],
    semantic_digest: 'sem.v1:timetable.assignable_teacher.list',
  },

  // ------------- ATTENDANCE (FIRST_SCHOOL_PORTAL_V1 rows 23-28)
  //
  // Each entry maps to exactly one profile row (P2 CTO decision OPEN-2, as
  // corrected 2026-11-25); a row whose effect spans routes has one entry per
  // route, all naming that row. Each entry is bound to the one route that
  // performs its part of the row's effect at one leaf school (binding form per
  // OPEN-1). Every handler predicates the session tenant and one school: the
  // configured-session routes the cohort's school, re-checked against the
  // caller's current role grants (resolveGrantedAttendanceCohort); the row 23
  // policy routes the caller's school (attendanceSchoolScope). So each entry
  // is TENANT_SCHOOL_RESOURCE (execution-registry kind SCHOOL). Row 23
  // BP-ATTENDANCE-POLICY-001 has two writes (draft, then publish) and two
  // reads (list, current). Under the delegated decision of 2026-12-11
  // (docs/audit/DELEGATED_CATALOGUE_DECISIONS_20261211.md, delegated and NOT
  // owner-signed) the read entries after the correction are also listed:
  // - row 27 BP-ATTENDANCE-CORRECT-001: the committed-register read.
  // - row 28 BP-ATTENDANCE-PROJECTION-001: the three configured-session reads
  //   (list, one session, roster). The two record-boundaries projection reads
  //   stay out: they are role-label gated (OWNER-GRANT-001).
  // - row 25 BP-ATTENDANCE-CAPTURE-001 has no entry by decision: capture is
  //   part of the row 26 commit (marks travel only inside its body).
  // Listing is not enabling: each binding is served only when the active
  // manifest admits its exact operation id.
  {
    catalogue_operation_id: 'attendance.policy.draft',
    operation_class: 'BUSINESS_HTTP',
    artifact_member: BACKEND_ARTIFACT_MEMBER,
    binding: 'POST /api/v1/attendance/policies',
    client_versions: [],
    requirement_id: 'BP-ATTENDANCE-POLICY-001',
    acceptance_ids: [
      'BP-ATTENDANCE-POLICY-AC-001',
      'BP-BLUEPRINT-0053-R02-AC-001',
      'BP-BLUEPRINT-0518-R01-AC-001',
      'BP-BLUEPRINT-0529-R01-AC-001',
    ],
    scope_kind: 'TENANT_SCHOOL_RESOURCE',
    authentication_class: 'USER',
    dependencies: [],
    data_class: 'TENANT_ACADEMIC_RECORD',
    effect_class: 'ZERO_OR_ONE',
    idempotency: 'INTENT_ID',
    gates: [
      'supabase-session',
      'release-evidence-admission',
      'school-capability',
      'tenant-school-predicate',
      'intent-idempotency',
      'manifest-admission',
    ],
    audit_policy: 'denial-audited-no-payload',
    signals: [DENIAL_SIGNAL],
    recovery_path:
      'intent replay returns the same draft version; a taken version number is a typed conflict, never an overwrite',
    purpose:
      'draft one new attendance policy version (session kinds, statuses, completeness and correction rules); there is no default policy',
    resource_scope:
      'one policy version inside the caller tenant, at the one school the caller is scoped to',
    duty_separation:
      'a draft governs no session; only a separate publish makes it current',
    projection: 'the drafted policy version only',
    effect_time_revalidation: ['ENTITLEMENT', 'RELATIONSHIP', 'PROFILE'],
    semantic_digest: 'sem.v1:attendance.policy.draft',
  },
  {
    catalogue_operation_id: 'attendance.policy.publish',
    operation_class: 'BUSINESS_HTTP',
    artifact_member: BACKEND_ARTIFACT_MEMBER,
    binding: 'POST /api/v1/attendance/policies/:id/publish',
    client_versions: [],
    requirement_id: 'BP-ATTENDANCE-POLICY-001',
    acceptance_ids: [
      'BP-ATTENDANCE-POLICY-AC-001',
      'BP-BLUEPRINT-0053-R02-AC-001',
      'BP-BLUEPRINT-0518-R01-AC-001',
      'BP-BLUEPRINT-0529-R01-AC-001',
    ],
    scope_kind: 'TENANT_SCHOOL_RESOURCE',
    authentication_class: 'USER',
    dependencies: ['attendance.policy.draft'],
    data_class: 'TENANT_ACADEMIC_RECORD',
    effect_class: 'ZERO_OR_ONE',
    idempotency: 'INTENT_ID',
    gates: [
      'supabase-session',
      'release-evidence-admission',
      'school-capability',
      'tenant-school-predicate',
      'intent-idempotency',
      'manifest-admission',
    ],
    audit_policy: 'denial-audited-no-payload',
    signals: [DENIAL_SIGNAL],
    recovery_path:
      'intent replay returns the same published version; a non-draft version is a typed conflict and the prior version keeps interpreting existing aggregates',
    purpose:
      'publish one draft attendance policy version and supersede the previously published one',
    resource_scope:
      'one policy version (path id) inside the caller tenant and the school the caller is scoped to',
    duty_separation:
      'publishing never rewrites a committed aggregate; sessions keep the policy version they were opened under',
    projection: 'the published policy version only',
    effect_time_revalidation: ['ENTITLEMENT', 'RELATIONSHIP', 'PROFILE'],
    semantic_digest: 'sem.v1:attendance.policy.publish',
  },
  {
    catalogue_operation_id: 'attendance.session.open',
    operation_class: 'BUSINESS_HTTP',
    artifact_member: BACKEND_ARTIFACT_MEMBER,
    binding: 'POST /api/v1/attendance/configured-sessions',
    client_versions: [],
    requirement_id: 'BP-ATTENDANCE-SESSION-001',
    acceptance_ids: [
      'BP-ATTENDANCE-SESSION-AC-001',
      'BP-BLUEPRINT-0053-R01-AC-001',
      'BP-BLUEPRINT-0473-R01-AC-001',
      'BP-BLUEPRINT-0518-R02-AC-001',
    ],
    scope_kind: 'TENANT_SCHOOL_RESOURCE',
    authentication_class: 'USER',
    dependencies: [],
    data_class: 'TENANT_ACADEMIC_RECORD',
    effect_class: 'ZERO_OR_ONE',
    idempotency: 'INTENT_ID',
    gates: [
      'supabase-session',
      'release-evidence-admission',
      'school-capability',
      'tenant-school-predicate',
      'intent-idempotency',
      'manifest-admission',
    ],
    audit_policy: 'denial-audited-no-payload',
    signals: [DENIAL_SIGNAL],
    recovery_path:
      'intent replay returns the same session aggregate; a duplicate open never selects or overwrites another aggregate',
    purpose:
      'open one configured attendance session for an authorized cohort and day, every learner UNMARKED',
    resource_scope:
      'one session aggregate for a cohort inside the caller tenant, at the cohort school the caller holds a current grant for',
    duty_separation:
      'opening marks no learner; capture, commit and correction are separate operations',
    projection:
      'the session aggregate with its roster and policy versions; no learner mark is inferred',
    effect_time_revalidation: ['ENTITLEMENT', 'RELATIONSHIP', 'PROFILE'],
    semantic_digest: 'sem.v1:attendance.session.open',
  },
  {
    catalogue_operation_id: 'attendance.session.commit',
    operation_class: 'BUSINESS_HTTP',
    artifact_member: BACKEND_ARTIFACT_MEMBER,
    binding: 'POST /api/v1/attendance/configured-sessions/:id/commits',
    client_versions: [],
    requirement_id: 'BP-ATTENDANCE-COMMIT-001',
    acceptance_ids: [
      'BP-ATTENDANCE-COMMIT-AC-001',
      'BP-BLUEPRINT-0054-R01-AC-001',
      'BP-BLUEPRINT-0316-R03-AC-001',
      'BP-BLUEPRINT-0366-R03-AC-001',
      'BP-BLUEPRINT-0473-R04-AC-001',
      'BP-BLUEPRINT-0518-R05-AC-001',
      'BP-BLUEPRINT-0524-R02-AC-001',
    ],
    scope_kind: 'TENANT_SCHOOL_RESOURCE',
    authentication_class: 'USER',
    dependencies: ['attendance.session.open'],
    data_class: 'TENANT_ACADEMIC_RECORD',
    effect_class: 'ZERO_OR_ONE',
    idempotency: 'INTENT_ID',
    gates: [
      'supabase-session',
      'release-evidence-admission',
      'school-capability',
      'tenant-school-predicate',
      'intent-idempotency',
      'manifest-admission',
    ],
    audit_policy: 'denial-audited-no-payload',
    signals: [DENIAL_SIGNAL],
    recovery_path:
      'intent replay returns the same commit and effect_id; a stale roster or policy is a typed conflict, never a second commit',
    purpose:
      'commit one complete, explicitly marked configured session as one aggregate (online retries only)',
    resource_scope:
      'one session (path id) inside the caller tenant, whose school must equal the cohort school the caller is granted at',
    duty_separation:
      'an incomplete roster is refused; a commit never overwrites another commit and creates no guardian notice',
    projection: 'the recorded commit and its effect_id only',
    effect_time_revalidation: ['ENTITLEMENT', 'RELATIONSHIP', 'PROFILE'],
    semantic_digest: 'sem.v1:attendance.session.commit',
  },
  {
    catalogue_operation_id: 'attendance.mark.correct',
    operation_class: 'BUSINESS_HTTP',
    artifact_member: BACKEND_ARTIFACT_MEMBER,
    binding: 'POST /api/v1/attendance/commits/:id/corrections',
    client_versions: [],
    requirement_id: 'BP-ATTENDANCE-CORRECT-001',
    acceptance_ids: [
      'BP-ATTENDANCE-CORRECT-AC-001',
      'BP-BLUEPRINT-0054-R02-AC-001',
      'BP-BLUEPRINT-0366-R04-AC-001',
      'BP-BLUEPRINT-0473-R05-AC-001',
      'BP-BLUEPRINT-0518-R06-AC-001',
    ],
    scope_kind: 'TENANT_SCHOOL_RESOURCE',
    authentication_class: 'USER',
    dependencies: ['attendance.session.commit'],
    data_class: 'TENANT_ACADEMIC_RECORD',
    effect_class: 'ZERO_OR_ONE',
    idempotency: 'INTENT_ID',
    gates: [
      'supabase-session',
      'release-evidence-admission',
      'school-capability',
      'tenant-school-predicate',
      'intent-idempotency',
      'manifest-admission',
    ],
    audit_policy: 'denial-audited-no-payload',
    signals: [DENIAL_SIGNAL],
    recovery_path:
      'intent replay returns the same correction; a stale base_version_no is a typed conflict, never an in-place overwrite',
    purpose:
      'append one reasoned version superseding one committed learner mark',
    resource_scope:
      'one commit (path id) inside the caller tenant and the commit school, re-checked against the caller grant at that cohort',
    duty_separation:
      'the prior version and its provenance stay immutable; there is no timed undo',
    projection: 'the appended correction version only',
    effect_time_revalidation: ['ENTITLEMENT', 'RELATIONSHIP', 'PROFILE'],
    semantic_digest: 'sem.v1:attendance.mark.correct',
  },
  {
    catalogue_operation_id: 'attendance.policy.list',
    operation_class: 'BUSINESS_HTTP',
    artifact_member: BACKEND_ARTIFACT_MEMBER,
    binding: 'GET /api/v1/attendance/policies',
    client_versions: [],
    requirement_id: 'BP-ATTENDANCE-POLICY-001',
    acceptance_ids: [
      'BP-ATTENDANCE-POLICY-AC-001',
      'BP-BLUEPRINT-0053-R02-AC-001',
      'BP-BLUEPRINT-0518-R01-AC-001',
      'BP-BLUEPRINT-0529-R01-AC-001',
    ],
    scope_kind: 'TENANT_SCHOOL_RESOURCE',
    authentication_class: 'USER',
    dependencies: [],
    data_class: 'TENANT_ACADEMIC_RECORD',
    effect_class: 'NONE',
    idempotency: 'NONE',
    gates: [
      'supabase-session',
      'release-evidence-admission',
      'school-capability',
      'tenant-school-predicate',
      'manifest-admission',
    ],
    audit_policy: 'denial-audited-no-payload',
    signals: [DENIAL_SIGNAL],
    recovery_path: 'stateless read; no effect to replay',
    purpose:
      'list the attendance policy versions of one school, newest first, at most 100 per page',
    resource_scope:
      'policy versions inside the caller tenant, at the one school the caller is scoped to',
    duty_separation:
      'read-only; drafting and publishing are separate operations',
    projection: 'policy version views only',
    effect_time_revalidation: ['ENTITLEMENT', 'RELATIONSHIP', 'PROFILE'],
    semantic_digest: 'sem.v1:attendance.policy.list',
  },
  {
    catalogue_operation_id: 'attendance.policy.current',
    operation_class: 'BUSINESS_HTTP',
    artifact_member: BACKEND_ARTIFACT_MEMBER,
    binding: 'GET /api/v1/attendance/policies/current',
    client_versions: [],
    requirement_id: 'BP-ATTENDANCE-POLICY-001',
    acceptance_ids: [
      'BP-ATTENDANCE-POLICY-AC-001',
      'BP-BLUEPRINT-0053-R02-AC-001',
      'BP-BLUEPRINT-0518-R01-AC-001',
      'BP-BLUEPRINT-0529-R01-AC-001',
    ],
    scope_kind: 'TENANT_SCHOOL_RESOURCE',
    authentication_class: 'USER',
    dependencies: [],
    data_class: 'TENANT_ACADEMIC_RECORD',
    effect_class: 'NONE',
    idempotency: 'NONE',
    gates: [
      'supabase-session',
      'release-evidence-admission',
      'school-capability',
      'tenant-school-predicate',
      'manifest-admission',
    ],
    audit_policy: 'denial-audited-no-payload',
    signals: [DENIAL_SIGNAL],
    recovery_path: 'stateless read; no effect to replay',
    purpose:
      'read the published attendance policy of one school; no published policy is a typed refusal, never a default',
    resource_scope:
      'the published policy inside the caller tenant, at the one school the caller is scoped to',
    duty_separation: 'read-only',
    projection: 'the published policy view only',
    effect_time_revalidation: ['ENTITLEMENT', 'RELATIONSHIP', 'PROFILE'],
    semantic_digest: 'sem.v1:attendance.policy.current',
  },
  {
    catalogue_operation_id: 'attendance.commit.read',
    operation_class: 'BUSINESS_HTTP',
    artifact_member: BACKEND_ARTIFACT_MEMBER,
    binding: 'GET /api/v1/attendance/configured-sessions/:id/commit',
    client_versions: [],
    requirement_id: 'BP-ATTENDANCE-CORRECT-001',
    acceptance_ids: [
      'BP-ATTENDANCE-CORRECT-AC-001',
      'BP-BLUEPRINT-0054-R02-AC-001',
      'BP-BLUEPRINT-0366-R04-AC-001',
      'BP-BLUEPRINT-0473-R05-AC-001',
      'BP-BLUEPRINT-0518-R06-AC-001',
    ],
    scope_kind: 'TENANT_SCHOOL_RESOURCE',
    authentication_class: 'USER',
    dependencies: ['attendance.session.commit'],
    data_class: 'TENANT_ACADEMIC_RECORD',
    effect_class: 'NONE',
    idempotency: 'NONE',
    gates: [
      'supabase-session',
      'release-evidence-admission',
      'school-capability',
      'tenant-school-predicate',
      'manifest-admission',
    ],
    audit_policy: 'denial-audited-no-payload',
    signals: [DENIAL_SIGNAL],
    recovery_path: 'stateless read; no effect to replay',
    purpose:
      'read the committed register of one session (commit id and each learner current version) so a correction names its base version',
    resource_scope:
      'one session (path id) inside the caller tenant and the session school, re-checked against the caller grant at that cohort',
    duty_separation: 'read-only; a correction is a separate operation',
    projection: 'commit id and a cursor page of mark versions only',
    effect_time_revalidation: ['ENTITLEMENT', 'RELATIONSHIP', 'PROFILE'],
    semantic_digest: 'sem.v1:attendance.commit.read',
  },
  // PENDING REGISTRATION (ledger BM-296): its own id, on no release list, so no
  // root selects the read. Listing is not enabling.
  {
    catalogue_operation_id: 'attendance.class.markable_list',
    operation_class: 'BUSINESS_HTTP',
    artifact_member: BACKEND_ARTIFACT_MEMBER,
    binding: 'GET /api/v1/attendance/markable-classes',
    client_versions: [],
    requirement_id: 'BP-ATTENDANCE-MARKABLE-CLASS-LIST-001',
    acceptance_ids: ['BP-ATTENDANCE-MARKABLE-CLASS-LIST-AC-001'],
    scope_kind: 'TENANT_SCHOOL_RESOURCE',
    authentication_class: 'USER',
    dependencies: [],
    data_class: 'TENANT_ACADEMIC_RECORD',
    effect_class: 'NONE',
    idempotency: 'NONE',
    gates: [
      'supabase-session',
      'release-evidence-admission',
      'school-capability',
      'tenant-school-predicate',
      'manifest-admission',
    ],
    audit_policy: 'denial-audited-no-payload',
    signals: [DENIAL_SIGNAL],
    recovery_path: 'stateless read; no effect to replay',
    purpose: 'list the classes the caller may mark, before a session is opened',
    resource_scope:
      'classes of the current year inside the caller tenant, in the schools of the caller marking grants, narrowed to assigned classes for a teacher grant',
    duty_separation: 'read-only; marking is a separate operation',
    projection: 'class ids and a cursor only',
    effect_time_revalidation: ['ENTITLEMENT', 'RELATIONSHIP', 'PROFILE'],
    semantic_digest: 'sem.v1:attendance.class.markable_list',
  },
  {
    catalogue_operation_id: 'attendance.session.list',
    operation_class: 'BUSINESS_HTTP',
    artifact_member: BACKEND_ARTIFACT_MEMBER,
    binding: 'GET /api/v1/attendance/configured-sessions',
    client_versions: [],
    requirement_id: 'BP-ATTENDANCE-PROJECTION-001',
    acceptance_ids: [
      'BP-ATTENDANCE-PROJECTION-AC-001',
      'BP-BLUEPRINT-0054-R03-AC-001',
      'BP-BLUEPRINT-0186-R03-AC-001',
      'BP-BLUEPRINT-0518-R07-AC-001',
      'BP-BLUEPRINT-0529-R02-AC-001',
      'BP-BLUEPRINT-0534-R01-AC-001',
      'BP-BLUEPRINT-0535-AC-001',
      'BP-BLUEPRINT-0536-AC-001',
      'BP-BLUEPRINT-0537-AC-001',
    ],
    scope_kind: 'TENANT_SCHOOL_RESOURCE',
    authentication_class: 'USER',
    dependencies: ['attendance.session.open'],
    data_class: 'TENANT_ACADEMIC_RECORD',
    effect_class: 'NONE',
    idempotency: 'NONE',
    gates: [
      'supabase-session',
      'release-evidence-admission',
      'school-capability',
      'tenant-school-predicate',
      'manifest-admission',
    ],
    audit_policy: 'denial-audited-no-payload',
    signals: [DENIAL_SIGNAL],
    recovery_path: 'stateless read; no effect to replay',
    purpose:
      'list the configured attendance sessions of one cohort, at most 100 per page',
    resource_scope:
      'sessions of one cohort inside the caller tenant, at the cohort school, re-checked against the caller grant',
    duty_separation: 'read-only',
    projection: 'session summaries only',
    effect_time_revalidation: ['ENTITLEMENT', 'RELATIONSHIP', 'PROFILE'],
    semantic_digest: 'sem.v1:attendance.session.list',
  },
  {
    catalogue_operation_id: 'attendance.session.read',
    operation_class: 'BUSINESS_HTTP',
    artifact_member: BACKEND_ARTIFACT_MEMBER,
    binding: 'GET /api/v1/attendance/configured-sessions/:id',
    client_versions: [],
    requirement_id: 'BP-ATTENDANCE-PROJECTION-001',
    acceptance_ids: [
      'BP-ATTENDANCE-PROJECTION-AC-001',
      'BP-BLUEPRINT-0054-R03-AC-001',
      'BP-BLUEPRINT-0186-R03-AC-001',
      'BP-BLUEPRINT-0518-R07-AC-001',
      'BP-BLUEPRINT-0529-R02-AC-001',
      'BP-BLUEPRINT-0534-R01-AC-001',
      'BP-BLUEPRINT-0535-AC-001',
      'BP-BLUEPRINT-0536-AC-001',
      'BP-BLUEPRINT-0537-AC-001',
    ],
    scope_kind: 'TENANT_SCHOOL_RESOURCE',
    authentication_class: 'USER',
    dependencies: ['attendance.session.open'],
    data_class: 'TENANT_ACADEMIC_RECORD',
    effect_class: 'NONE',
    idempotency: 'NONE',
    gates: [
      'supabase-session',
      'release-evidence-admission',
      'school-capability',
      'tenant-school-predicate',
      'manifest-admission',
    ],
    audit_policy: 'denial-audited-no-payload',
    signals: [DENIAL_SIGNAL],
    recovery_path: 'stateless read; no effect to replay',
    purpose: 'read one configured attendance session',
    resource_scope:
      'one session (path id) inside the caller tenant and the session school; another school answers not found',
    duty_separation: 'read-only',
    projection: 'the session view only',
    effect_time_revalidation: ['ENTITLEMENT', 'RELATIONSHIP', 'PROFILE'],
    semantic_digest: 'sem.v1:attendance.session.read',
  },
  {
    catalogue_operation_id: 'attendance.session.roster',
    operation_class: 'BUSINESS_HTTP',
    artifact_member: BACKEND_ARTIFACT_MEMBER,
    binding: 'GET /api/v1/attendance/configured-sessions/:id/roster',
    client_versions: [],
    requirement_id: 'BP-ATTENDANCE-PROJECTION-001',
    acceptance_ids: [
      'BP-ATTENDANCE-PROJECTION-AC-001',
      'BP-BLUEPRINT-0054-R03-AC-001',
      'BP-BLUEPRINT-0186-R03-AC-001',
      'BP-BLUEPRINT-0518-R07-AC-001',
      'BP-BLUEPRINT-0529-R02-AC-001',
      'BP-BLUEPRINT-0534-R01-AC-001',
      'BP-BLUEPRINT-0535-AC-001',
      'BP-BLUEPRINT-0536-AC-001',
      'BP-BLUEPRINT-0537-AC-001',
    ],
    scope_kind: 'TENANT_SCHOOL_RESOURCE',
    authentication_class: 'USER',
    dependencies: ['attendance.session.open'],
    data_class: 'TENANT_ACADEMIC_RECORD',
    effect_class: 'NONE',
    idempotency: 'NONE',
    gates: [
      'supabase-session',
      'release-evidence-admission',
      'school-capability',
      'tenant-school-predicate',
      'manifest-admission',
    ],
    audit_policy: 'denial-audited-no-payload',
    signals: [DENIAL_SIGNAL],
    recovery_path: 'stateless read; no effect to replay',
    purpose: 'read the learner roster of one configured attendance session',
    resource_scope:
      'one session (path id) inside the caller tenant and the session school; another school answers not found',
    duty_separation: 'read-only',
    projection: 'roster learner ids and display names only',
    effect_time_revalidation: ['ENTITLEMENT', 'RELATIONSHIP', 'PROFILE'],
    semantic_digest: 'sem.v1:attendance.session.roster',
  },

  // ------------- GRADES (FIRST_SCHOOL_PORTAL_V1 rows 29, 31, 34, 35)
  //
  // Each entry maps to exactly one profile row (P2 CTO decision OPEN-2, as
  // corrected 2026-11-25); a row whose effect spans routes has one entry per
  // route, all naming that row. One binding per entry (OPEN-1). Every handler
  // predicates the session tenant and one school, so each entry is
  // TENANT_SCHOOL_RESOURCE (execution-registry kind SCHOOL):
  //   29 BP-ASSESSMENT-DEFINE-001 define + change (academic-structure): the
  //      school is the body organization_id (define) or the definition's own
  //      school (change), refused unless the caller scope covers it
  //      (assertSchoolInScope), then locked inside the session tenant.
  //   31 BP-GRADE-SUBMIT-001, 34 BP-GRADE-CORRECT-001, 35 BP-GRADE-WITHDRAW-001
  //      (academic-publication): admitAcademicOperation resolves one school
  //      among the caller's current grant schools inside the session tenant,
  //      and every grade_versions read/write carries tenant_id plus
  //      organization_id (versionScope).
  // No cross-row dependency is declared (correct and withdraw act on a row 33
  // publication). The legacy role-label /grades/:id/revisions routes write
  // grade_revisions, not grade_versions, and stay uncatalogued. Listing is not
  // enabling: each binding is served only when the active manifest admits its
  // exact operation id, and the academic-structure admission guard (row 29)
  // still refuses until FIRST_SCHOOL_PORTAL_V1 admits its operation.
  {
    catalogue_operation_id: 'academic.assessment_definition.define',
    operation_class: 'BUSINESS_HTTP',
    artifact_member: BACKEND_ARTIFACT_MEMBER,
    binding: 'POST /api/v1/academic/assessments',
    client_versions: [],
    requirement_id: 'BP-ASSESSMENT-DEFINE-001',
    acceptance_ids: [
      'BP-ASSESSMENT-DEFINE-AC-001',
      'BP-BLUEPRINT-0174-R01-AC-001',
      'BP-BLUEPRINT-0180-R02-AC-001',
    ],
    scope_kind: 'TENANT_SCHOOL_RESOURCE',
    authentication_class: 'USER',
    dependencies: [],
    data_class: 'TENANT_ACADEMIC_RECORD',
    effect_class: 'ZERO_OR_ONE',
    idempotency: 'INTENT_ID',
    gates: [
      'release-applicability',
      'supabase-session',
      'school-capability',
      'tenant-school-predicate',
      'intent-idempotency',
      'manifest-admission',
    ],
    audit_policy: 'denial-audited-no-payload',
    signals: [DENIAL_SIGNAL],
    recovery_path:
      'Idempotency-Key replay returns the same definition version; a collision or stale policy is a typed refusal, never a second definition',
    purpose:
      'define one assessment bound to a subject, cohort, period, the current policy version and its responsible actors',
    resource_scope:
      'one definition at the body organization_id, covered by the caller school scope inside the session tenant',
    duty_separation:
      'a definition records no grade; changing it is a separate operation that keeps the prior version',
    projection: 'the definition version view only',
    effect_time_revalidation: ['ENTITLEMENT', 'RELATIONSHIP', 'PROFILE'],
    semantic_digest: 'sem.v1:academic.assessment_definition.define',
  },
  {
    catalogue_operation_id: 'academic.assessment_definition.change',
    operation_class: 'BUSINESS_HTTP',
    artifact_member: BACKEND_ARTIFACT_MEMBER,
    binding: 'PUT /api/v1/academic/assessments/:id',
    client_versions: [],
    requirement_id: 'BP-ASSESSMENT-DEFINE-001',
    acceptance_ids: [
      'BP-ASSESSMENT-DEFINE-AC-001',
      'BP-BLUEPRINT-0174-R01-AC-001',
      'BP-BLUEPRINT-0180-R02-AC-001',
    ],
    scope_kind: 'TENANT_SCHOOL_RESOURCE',
    authentication_class: 'USER',
    dependencies: ['academic.assessment_definition.define'],
    data_class: 'TENANT_ACADEMIC_RECORD',
    effect_class: 'ZERO_OR_ONE',
    idempotency: 'INTENT_ID',
    gates: [
      'release-applicability',
      'supabase-session',
      'school-capability',
      'tenant-school-predicate',
      'intent-idempotency',
      'manifest-admission',
    ],
    audit_policy: 'denial-audited-no-payload',
    signals: [DENIAL_SIGNAL],
    recovery_path:
      'Idempotency-Key replay returns the same version N+1; a stale base version is refused and nothing is written',
    purpose:
      'supersede one assessment definition with version N+1, keeping version N for historical interpretation',
    resource_scope:
      'one definition (path id) inside the session tenant, at its own school, which the caller school scope must cover',
    duty_separation:
      'an in-use change never rewrites a recorded grade; the prior version stays readable',
    projection: 'the new definition version with its in-use report only',
    effect_time_revalidation: ['ENTITLEMENT', 'RELATIONSHIP', 'PROFILE'],
    semantic_digest: 'sem.v1:academic.assessment_definition.change',
  },
  {
    catalogue_operation_id: 'publication.grade.submit',
    operation_class: 'BUSINESS_HTTP',
    artifact_member: BACKEND_ARTIFACT_MEMBER,
    binding: 'POST /api/v1/academic-publication/grades/submissions',
    client_versions: [],
    requirement_id: 'BP-GRADE-SUBMIT-001',
    acceptance_ids: [
      'BP-GRADE-SUBMIT-AC-001',
      'BP-BLUEPRINT-0055-R02-AC-001',
      'BP-BLUEPRINT-0177-R01-AC-001',
      'BP-BLUEPRINT-0180-R01-AC-001',
      'BP-BLUEPRINT-0184-R02-AC-001',
      'BP-BLUEPRINT-0317-R02-AC-001',
      'BP-BLUEPRINT-0474-R02-AC-001',
    ],
    scope_kind: 'TENANT_SCHOOL_RESOURCE',
    authentication_class: 'USER',
    dependencies: [],
    data_class: 'TENANT_ACADEMIC_RECORD',
    effect_class: 'ZERO_OR_ONE',
    idempotency: 'INTENT_ID',
    gates: [
      'supabase-session',
      'release-applicability',
      'school-capability',
      'tenant-school-predicate',
      'intent-idempotency',
      'manifest-admission',
    ],
    audit_policy: 'denial-audited-no-payload',
    signals: [DENIAL_SIGNAL],
    recovery_path:
      'intent replay returns the same submitted versions; a stale base or incomplete roster is a typed refusal and nothing is exposed',
    purpose:
      'submit one complete assessment cohort of entered drafts to the configured next review state',
    resource_scope:
      'one assessment roster inside the caller tenant, at the one school resolved from the caller current grants',
    duty_separation:
      'submission publishes nothing; moderation, approval and publication are separate operations',
    projection: 'the submitted version rows only',
    effect_time_revalidation: ['ENTITLEMENT', 'RELATIONSHIP', 'PROFILE'],
    semantic_digest: 'sem.v1:publication.grade.submit',
  },
  {
    catalogue_operation_id: 'publication.grade.correct',
    operation_class: 'BUSINESS_HTTP',
    artifact_member: BACKEND_ARTIFACT_MEMBER,
    binding: 'POST /api/v1/academic-publication/grades/:versionId/corrections',
    client_versions: [],
    requirement_id: 'BP-GRADE-CORRECT-001',
    acceptance_ids: [
      'BP-GRADE-CORRECT-AC-001',
      'BP-BLUEPRINT-0055-R06-AC-001',
      'BP-BLUEPRINT-0177-R05-AC-001',
      'BP-BLUEPRINT-0181-R01-AC-001',
      'BP-BLUEPRINT-0474-R06-AC-001',
      'BP-BLUEPRINT-0592-R02-AC-001',
      'BP-BLUEPRINT-0593-R02-AC-001',
    ],
    scope_kind: 'TENANT_SCHOOL_RESOURCE',
    authentication_class: 'USER',
    dependencies: [],
    data_class: 'TENANT_ACADEMIC_RECORD',
    effect_class: 'ZERO_OR_ONE',
    idempotency: 'INTENT_ID',
    gates: [
      'supabase-session',
      'release-applicability',
      'school-capability',
      'tenant-school-predicate',
      'intent-idempotency',
      'manifest-admission',
    ],
    audit_policy: 'denial-audited-no-payload',
    signals: [DENIAL_SIGNAL],
    recovery_path:
      'intent replay returns the same correction version; a stale base is a typed conflict that keeps both versions',
    purpose:
      'append one reasoned correction of a published grade as a linked version',
    resource_scope:
      'one grade version (path id) inside the caller tenant and the school resolved from the caller current grants',
    duty_separation:
      'the prior published value stays immutable history; re-publication follows the configured approval path',
    projection: 'the appended correction version only',
    effect_time_revalidation: ['ENTITLEMENT', 'RELATIONSHIP', 'PROFILE'],
    semantic_digest: 'sem.v1:publication.grade.correct',
  },
  {
    catalogue_operation_id: 'publication.grade.withdraw',
    operation_class: 'BUSINESS_HTTP',
    artifact_member: BACKEND_ARTIFACT_MEMBER,
    binding: 'POST /api/v1/academic-publication/grades/:versionId/withdrawal',
    client_versions: [],
    requirement_id: 'BP-GRADE-WITHDRAW-001',
    acceptance_ids: [
      'BP-GRADE-WITHDRAW-AC-001',
      'BP-BLUEPRINT-0055-R07-AC-001',
      'BP-BLUEPRINT-0177-R06-AC-001',
      'BP-BLUEPRINT-0181-R02-AC-001',
      'BP-BLUEPRINT-0182-R02-AC-001',
      'BP-BLUEPRINT-0474-R07-AC-001',
    ],
    scope_kind: 'TENANT_SCHOOL_RESOURCE',
    authentication_class: 'USER',
    dependencies: [],
    data_class: 'TENANT_ACADEMIC_RECORD',
    effect_class: 'ZERO_OR_ONE',
    idempotency: 'INTENT_ID',
    gates: [
      'supabase-session',
      'release-applicability',
      'school-capability',
      'tenant-school-predicate',
      'intent-idempotency',
      'manifest-admission',
    ],
    audit_policy: 'denial-audited-no-payload',
    signals: [DENIAL_SIGNAL],
    recovery_path:
      'intent replay returns the same withdrawn version; a non-published or non-latest version is a typed conflict',
    purpose:
      'withdraw one published grade from the current projection with a reason and notice, without erasing history',
    resource_scope:
      'one published grade version (path id) inside the caller tenant and the school resolved from the caller current grants',
    duty_separation:
      'withdrawal never deletes the version or its publication record; a pending correction must be decided first',
    projection: 'the withdrawn version only',
    effect_time_revalidation: ['ENTITLEMENT', 'RELATIONSHIP', 'PROFILE'],
    semantic_digest: 'sem.v1:publication.grade.withdraw',
  },
  // ------------- GRADE WRITES (FIRST_SCHOOL_PORTAL_V1 rows 30, 32, 33)
  //
  // The write of each row whose read-back is listed above (ACADEMIC
  // PUBLICATION READ-BACKS): without these a release can show a grade sheet,
  // a version history and the published list, but cannot save, decide or
  // publish a grade. Same rule as rows 31, 34, 35: one entry per route, each
  // naming exactly one row (OPEN-1, corrected OPEN-2); admitAcademicOperation
  // resolves one school among the caller's current grant schools inside the
  // session tenant and every grade_versions read/write carries tenant_id plus
  // organization_id, so each is TENANT_SCHOOL_RESOURCE. No cross-row
  // dependency is declared, as for rows 34 and 35. Moderation
  // (BP-GRADE-MODERATE-001, no list A row), the profile-denied bulk draft
  // transform and the review queue read stay uncatalogued. Listing is not
  // enabling: each binding is served only when the active manifest admits its
  // exact operation id.
  {
    catalogue_operation_id: 'publication.grade.draft.save',
    operation_class: 'BUSINESS_HTTP',
    artifact_member: BACKEND_ARTIFACT_MEMBER,
    binding:
      'PUT /api/v1/academic-publication/grades/drafts/:assessmentId/:learnerId',
    client_versions: [],
    requirement_id: 'BP-GRADE-DRAFT-001',
    acceptance_ids: [
      'BP-GRADE-DRAFT-AC-001',
      'BP-BLUEPRINT-0055-R01-AC-001',
      'BP-BLUEPRINT-0176-R01-AC-001',
      'BP-BLUEPRINT-0178-R02-AC-001',
      'BP-BLUEPRINT-0184-R01-AC-001',
      'BP-BLUEPRINT-0185-R01-AC-001',
      'BP-BLUEPRINT-0317-R01-AC-001',
      'BP-BLUEPRINT-0474-R01-AC-001',
    ],
    scope_kind: 'TENANT_SCHOOL_RESOURCE',
    authentication_class: 'USER',
    dependencies: [],
    data_class: 'TENANT_ACADEMIC_RECORD',
    effect_class: 'ZERO_OR_ONE',
    idempotency: 'INTENT_ID',
    gates: [
      'supabase-session',
      'release-applicability',
      'school-capability',
      'tenant-school-predicate',
      'intent-idempotency',
      'manifest-admission',
    ],
    audit_policy: 'denial-audited-no-payload',
    signals: [DENIAL_SIGNAL],
    recovery_path:
      'intent replay returns the same draft version; a stale base version or a changed scale is a typed conflict that keeps both versions',
    purpose:
      'save one learner draft grade for one assessment as a new immutable version',
    resource_scope:
      'one learner on one assessment roster inside the caller tenant, at the one school resolved from the caller current grants',
    duty_separation:
      'a draft publishes nothing; submission, approval and publication are separate operations',
    projection: 'the saved draft version only',
    effect_time_revalidation: ['ENTITLEMENT', 'RELATIONSHIP', 'PROFILE'],
    semantic_digest: 'sem.v1:publication.grade.draft.save',
  },
  {
    catalogue_operation_id: 'publication.grade.decide',
    operation_class: 'BUSINESS_HTTP',
    artifact_member: BACKEND_ARTIFACT_MEMBER,
    binding: 'POST /api/v1/academic-publication/grades/:versionId/decision',
    client_versions: [],
    requirement_id: 'BP-GRADE-APPROVE-001',
    acceptance_ids: [
      'BP-GRADE-APPROVE-AC-001',
      'BP-BLUEPRINT-0055-R04-AC-001',
      'BP-BLUEPRINT-0177-R03-AC-001',
      'BP-BLUEPRINT-0179-R01-AC-001',
      'BP-BLUEPRINT-0474-R04-AC-001',
    ],
    scope_kind: 'TENANT_SCHOOL_RESOURCE',
    authentication_class: 'USER',
    dependencies: [],
    data_class: 'TENANT_ACADEMIC_RECORD',
    effect_class: 'ZERO_OR_ONE',
    idempotency: 'INTENT_ID',
    gates: [
      'supabase-session',
      'release-applicability',
      'school-capability',
      'tenant-school-predicate',
      'intent-idempotency',
      'manifest-admission',
    ],
    audit_policy: 'denial-audited-no-payload',
    signals: [DENIAL_SIGNAL],
    recovery_path:
      'intent replay returns the same decision version; a stale, ineligible or already decided version is a typed refusal and nothing is appended',
    purpose:
      'approve or reject one eligible grade version with a reason, as a linked version',
    resource_scope:
      'one grade version (path id) inside the caller tenant and the school resolved from the caller current grants',
    duty_separation:
      'the preparer of a grade cannot decide it, and a reviewer who declares a conflict cannot decide; approval publishes nothing',
    projection: 'the appended decision version only',
    effect_time_revalidation: ['ENTITLEMENT', 'RELATIONSHIP', 'PROFILE'],
    semantic_digest: 'sem.v1:publication.grade.decide',
  },
  {
    catalogue_operation_id: 'publication.grade.publish',
    operation_class: 'BUSINESS_HTTP',
    artifact_member: BACKEND_ARTIFACT_MEMBER,
    binding: 'POST /api/v1/academic-publication/grades/:versionId/publication',
    client_versions: [],
    requirement_id: 'BP-GRADE-PUBLISH-001',
    acceptance_ids: [
      'BP-GRADE-PUBLISH-AC-001',
      'BP-BLUEPRINT-0055-R05-AC-001',
      'BP-BLUEPRINT-0177-R04-AC-001',
      'BP-BLUEPRINT-0182-R01-AC-001',
      'BP-BLUEPRINT-0317-R03-AC-001',
      'BP-BLUEPRINT-0474-R05-AC-001',
      'BP-BLUEPRINT-0659-R02-AC-001',
    ],
    scope_kind: 'TENANT_SCHOOL_RESOURCE',
    authentication_class: 'USER',
    dependencies: [],
    data_class: 'TENANT_ACADEMIC_RECORD',
    effect_class: 'ZERO_OR_ONE',
    idempotency: 'INTENT_ID',
    gates: [
      'supabase-session',
      'release-applicability',
      'school-capability',
      'tenant-school-predicate',
      'intent-idempotency',
      'manifest-admission',
    ],
    audit_policy: 'denial-audited-no-payload',
    signals: [DENIAL_SIGNAL],
    recovery_path:
      'intent replay returns the same published version; a version that is not approved or not the latest is a typed refusal',
    purpose:
      'publish one approved grade version to the authorized staff audience by one explicit act',
    resource_scope:
      'one approved grade version (path id) inside the caller tenant and the school resolved from the caller current grants',
    duty_separation:
      'the preparer of a grade cannot publish it; only an approved version is eligible',
    projection: 'the published version only',
    effect_time_revalidation: ['ENTITLEMENT', 'RELATIONSHIP', 'PROFILE'],
    semantic_digest: 'sem.v1:publication.grade.publish',
  },
  // ------------- VIEWS (FIRST_SCHOOL_PORTAL_V1 rows 41, 43, 44, 45, 50, 51, 52, 53, 54)
  //
  // No entry. Each row was checked against the rule of this slice (P2 CTO
  // decisions OPEN-1 and OPEN-2 as corrected 2026-11-25): a route is catalogued
  // only when its handler predicates the session tenant AND one school, and a
  // pre-principal or platform-scoped route is not TENANT_SCHOOL_RESOURCE. Every
  // row except row 50 is NOT_MAPPED (docs/audit/P2_PROFILE_ROW_OPERATION_MAP_20261125.md,
  // "Rows (views) update"):
  // - row 41 BP-STATEMENT-VIEW-001: GET /finance/statements/:studentId is
  //   decided by the BP-STATEMENT-VIEW-001 school grant (SchoolCapabilityGuard,
  //   school-only scope; OWNER_DECISIONS_2026-10-07.md:699) and
  //   gets its entry once this and the catalogue PR land. GET
  //   /finance/students/:studentId/statement stays role-label gated: a
  //   tenant-wide role row makes the scope tenantWide and the statement
  //   predicate then carries no school, so it stays out.
  // - row 43 BP-REPORT-VIEW-001: GET /reports/:projection is role-grant gated
  //   (SchoolCapabilityGuard, OWNER-GRANT-001; no user_roles label), but it
  //   projects across every granted school rather than one.
  // - row 44 BP-AUDIT-WRITE-001: no route. The audit fact is written inside
  //   each protected mutation's own transaction (OPEN-4).
  // - row 45 BP-AUDIT-SEARCH-001: GET /audit/search and
  //   POST /audit/search/snapshots serve a tenantless platform-operator lane
  //   (PLATFORM_CONTROL_PLANE facts) on the same binding as the school lane,
  //   so one entry cannot declare TENANT_SCHOOL_RESOURCE.
  // - row 50 BP-LEARNER-ONBOARD-001 is mapped above under PRODUCT_SPEC §7.2.1
  //   and the CTO decision 2026-12-15; mapping enables nothing. Row 51
  //   BP-LEARNER-ONBOARD-BATCH-001 remains outside this single-learner task.
  // - rows 52 BP-IDENTITY-MFA-001 and 53 BP-SESSION-ELEVATE-001: principal
  //   ceremonies on the caller's own session (BffRoute('principal')). They
  //   have no tenant or school predicate and no role holds them.
  // - row 54 BP-CRASH-EVENT-001: no crash route. POST /logs/errors is @Public
  //   (pre-principal) with no school predicate. The crash report itself is an
  //   in-process emission (SentryService beforeSend, no controller), so like
  //   row 44's audit write it has no route to catalogue; its scrub is proven
  //   by common/monitoring/sentry-seeded-canary.fr-010.spec.ts. Row 44 (not
  //   row 46) is the analogue: rows 44 and 54 are the two "System effects" no
  //   role holds (auth/role-grants/first-school-role.catalogue.ts:257-260;
  //   P2 map lines 487 and 537). Row 46's exact platform read is now mapped
  //   below; inventory approval is not included and remains unlisted.

  // ------------------------- legacy GENERIC_SYNC (FR-010): no profile admits
  ...legacySync(
    'legacy.sync.table_push',
    'POST /api/v1/sync/:table',
    'BOUNDED_GRAPH',
    500,
  ),
  ...legacySync(
    'legacy.sync.record_create',
    'POST /api/v1/sync/record/:table',
    'ZERO_OR_ONE',
  ),
  ...legacySync(
    'legacy.sync.record_update',
    'PATCH /api/v1/sync/record/:table/:id',
    'ZERO_OR_ONE',
  ),
  ...legacySync(
    'legacy.sync.record_delete',
    'DELETE /api/v1/sync/record/:table/:id',
    'ZERO_OR_ONE',
  ),
  ...legacySync(
    'legacy.sync.offline_pack',
    'POST /api/v1/sync/offline-pack',
    'NONE',
  ),
  // Row 55 (BP-ENROLMENT-BATCH-001): appended, so the first entry stays the catalogue's original head.
  enrolmentBatchEntry(
    'enrolment.existing_batch.validate',
    'POST /api/v1/enrolment-batches',
    'BOUNDED_GRAPH',
    1500,
  ),
  enrolmentBatchEntry(
    'enrolment.existing_batch.commit',
    'POST /api/v1/enrolment-batches/:batchId/commit',
    'BOUNDED_GRAPH',
    100,
  ),
  enrolmentBatchEntry(
    'enrolment.existing_batch.read',
    'GET /api/v1/enrolment-batches/:batchId',
    'NONE',
  ),
  enrolmentBatchEntry(
    'enrolment.existing_batch.items',
    'GET /api/v1/enrolment-batches/:batchId/items',
    'NONE',
  ),
  enrolmentBatchEntry(
    'enrolment.existing_batch.cancel',
    'POST /api/v1/enrolment-batches/:batchId/cancel',
    'ZERO_OR_ONE',
  ),
  // Versioned timetable (BP-TIMETABLE-DRAFT|PUBLISH|VIEW|WITHDRAW-001 and the
  // policy, exception and utilization rows). POST drafts/:id/validate writes
  // the validation report without an intent_id. PUT drafts/:id/entries accepts
  // an intent_id but does not bind it durably: replaying a committed save with
  // the original base_revision returns TIMETABLE.VERSION_CONFLICT. Both stay
  // unmapped until their effect/replay contracts are implemented and proved.
  timetableVersionEntry({
    id: 'timetable.draft.create',
    binding: 'POST /api/v1/timetables/drafts',
    requirement_id: 'BP-TIMETABLE-DRAFT-001',
    acceptance_ids: TIMETABLE_DRAFT_ACCEPTANCE,
    effect: 'ZERO_OR_ONE',
    purpose:
      'create one school-local draft version, separate from the published timetable',
    resource_scope:
      'one draft per intent at the granted leaf school and period',
    duty_separation:
      'drafting never publishes; publish needs the separate PUBLISH capability',
    projection: 'draft header and its last validation report only',
    recovery_path:
      'resume the same intent_id; the create is idempotent by intent_id (controller contract)',
  }),
  timetableVersionEntry({
    id: 'timetable.draft.read',
    binding: 'GET /api/v1/timetables/drafts/:id',
    requirement_id: 'BP-TIMETABLE-DRAFT-001',
    acceptance_ids: TIMETABLE_DRAFT_ACCEPTANCE,
    effect: 'NONE',
    purpose: 'read one draft with its last validation report',
    resource_scope: 'one draft at the granted leaf school',
    duty_separation: 'read-only; cannot validate, save or publish',
    projection: 'draft header and its last validation report only',
    recovery_path: 'stateless read; re-request',
  }),
  timetableVersionEntry({
    id: 'timetable.version.list',
    binding: 'GET /api/v1/timetables/versions',
    requirement_id: 'BP-TIMETABLE-DRAFT-001',
    acceptance_ids: TIMETABLE_DRAFT_ACCEPTANCE,
    effect: 'NONE',
    purpose: 'keyset-paged version headers (25 by default, 100 at most)',
    resource_scope: 'tenant and leaf school predicates on every query',
    duty_separation: 'read-only',
    projection: 'version headers',
    recovery_path: 'stateless read; re-request the next cursor page',
  }),
  timetableVersionEntry({
    id: 'timetable.version.exceptions_read',
    binding: 'GET /api/v1/timetables/versions/:id/exceptions',
    requirement_id: 'BP-TIMETABLE-DRAFT-001',
    acceptance_ids: TIMETABLE_DRAFT_ACCEPTANCE,
    effect: 'NONE',
    purpose: 'keyset-paged clash exception records of one version',
    resource_scope: 'one version at the granted leaf school',
    duty_separation:
      'read-only; recording an exception needs the EXCEPTION capability',
    projection: 'exception records',
    recovery_path: 'stateless read; re-request the next cursor page',
  }),
  timetableVersionEntry({
    id: 'timetable.draft.publish',
    binding: 'POST /api/v1/timetables/drafts/:id/publish',
    requirement_id: 'BP-TIMETABLE-PUBLISH-001',
    acceptance_ids: TIMETABLE_PUBLISH_ACCEPTANCE,
    effect: 'ZERO_OR_ONE',
    throttled: true,
    purpose:
      'publish one validated draft and move the current pointer atomically (one database function)',
    resource_scope: 'one draft at one leaf school, guarded by base_version',
    duty_separation:
      'only PUBLISH holders publish; the DRAFT capability alone cannot',
    projection: 'published version with provenance',
    recovery_path:
      'resume the same intent_id; the draft is re-validated and a stale base or policy is refused with TIMETABLE.VERSION_CONFLICT or TIMETABLE.POLICY_STALE',
  }),
  timetableVersionEntry({
    id: 'timetable.version.deliveries_read',
    binding: 'GET /api/v1/timetables/versions/:id/deliveries',
    requirement_id: 'BP-TIMETABLE-PUBLISH-001',
    acceptance_ids: TIMETABLE_PUBLISH_ACCEPTANCE,
    effect: 'NONE',
    purpose:
      'per-recipient delivery states of one published version (100 per page at most)',
    resource_scope: 'one published version at the granted leaf school',
    duty_separation: 'read-only',
    projection: 'cursor page of delivery states',
    recovery_path: 'stateless read; re-request the next cursor page',
  }),
  timetableVersionEntry({
    id: 'timetable.version.current_read',
    binding: 'GET /api/v1/timetables/current',
    requirement_id: 'BP-TIMETABLE-VIEW-001',
    acceptance_ids: TIMETABLE_VIEW_ACCEPTANCE,
    effect: 'NONE',
    purpose: 'the one currently published version with its freshness',
    resource_scope:
      'the granted leaf school; a foreign or revoked request reads as not found',
    duty_separation: 'read-only; never returns a draft',
    projection:
      'version id, school timezone, observation time, freshness and slots with nullable names',
    recovery_path:
      'stateless read; a missing published version is TIMETABLE.NO_PUBLISHED_VERSION',
  }),
  timetableVersionEntry({
    id: 'timetable.version.student_projection_read',
    binding: 'GET /api/v1/timetables/student/:studentId/projection',
    requirement_id: 'BP-TIMETABLE-VIEW-001',
    acceptance_ids: TIMETABLE_VIEW_ACCEPTANCE,
    effect: 'NONE',
    purpose:
      'one learner projection of one period from registrations or cohort',
    resource_scope: 'one student and period at the granted leaf school',
    duty_separation: 'read-only; cannot save, publish or withdraw',
    projection: 'slots, retained flag and reviewable version conflicts',
    recovery_path: 'stateless read; re-request',
  }),
  timetableVersionEntry({
    id: 'timetable.version.withdraw',
    binding: 'POST /api/v1/timetables/versions/:id/withdraw',
    requirement_id: 'BP-TIMETABLE-WITHDRAW-001',
    acceptance_ids: TIMETABLE_WITHDRAW_ACCEPTANCE,
    effect: 'ZERO_OR_ONE',
    throttled: true,
    purpose:
      'record one immutable withdrawal fact at an effective time with notice, keeping the draft',
    resource_scope: 'one published version at one leaf school',
    duty_separation:
      'withdrawal cannot publish or supersede; that needs PUBLISH',
    projection: 'withdrawal fact; the draft is retained',
    recovery_path:
      'resume the same intent_id; a version that is not published is refused with TIMETABLE.NOT_PUBLISHED',
  }),
  timetableVersionEntry({
    id: 'timetable.policy.create',
    binding: 'POST /api/v1/timetables/policies',
    requirement_id: 'BP-BLUEPRINT-0514-001',
    acceptance_ids: ['BP-BLUEPRINT-0514-AC-001'],
    effect: 'ZERO_OR_ONE',
    purpose:
      'append one timetable policy version (slot limits and notice rules)',
    resource_scope: 'the granted leaf school; versions are append-only',
    duty_separation: 'POLICY holders only; policy is not a publication',
    projection: 'appended policy version',
    recovery_path:
      'resume the same intent_id; the create is idempotent by intent_id and versions are append-only',
  }),
  timetableVersionEntry({
    id: 'timetable.policy.current_read',
    binding: 'GET /api/v1/timetables/policies/current',
    requirement_id: 'BP-BLUEPRINT-0514-001',
    acceptance_ids: ['BP-BLUEPRINT-0514-AC-001'],
    effect: 'NONE',
    purpose: 'the current timetable policy version of the granted leaf school',
    resource_scope: 'one leaf school',
    duty_separation: 'read-only',
    projection: 'current policy version',
    recovery_path:
      'stateless read; a missing policy is TIMETABLE.POLICY_NOT_CONFIGURED',
  }),
  timetableVersionEntry({
    id: 'timetable.version.exception_record',
    binding: 'POST /api/v1/timetables/versions/:id/exceptions',
    requirement_id: 'BP-BLUEPRINT-0515-001',
    acceptance_ids: ['BP-BLUEPRINT-0515-AC-001'],
    effect: 'ZERO_OR_ONE',
    throttled: true,
    purpose: 'record one reasoned clash exception on one version',
    resource_scope: 'one version at one leaf school',
    duty_separation: 'records an exception only; cannot publish',
    projection: 'recorded exception',
    recovery_path:
      'resume the same intent_id; the record is idempotent by intent_id (controller contract)',
  }),
  timetableVersionEntry({
    id: 'timetable.utilization.read',
    binding: 'GET /api/v1/timetables/utilization',
    requirement_id: 'BP-BLUEPRINT-0516-001',
    acceptance_ids: ['BP-BLUEPRINT-0516-AC-001'],
    effect: 'NONE',
    purpose:
      'utilization report with scope, interval, source versions and a completeness flag',
    resource_scope: 'one period at the granted leaf school',
    duty_separation: 'read-only',
    projection: 'report; complete only when no source is omitted or stale',
    recovery_path: 'stateless read; re-request',
  }),
  {
    // Feature 58 FR-016 / O-58-8: item 39's row proof names
    // BP-BLUEPRINT-0761-001. Listing this advisory read never admits it.
    catalogue_operation_id: 'asset.alert.list',
    operation_class: 'BUSINESS_HTTP',
    artifact_member: BACKEND_ARTIFACT_MEMBER,
    binding: 'GET /api/v1/assets/stores/alerts',
    client_versions: [],
    requirement_id: 'BP-BLUEPRINT-0761-001',
    acceptance_ids: ['BP-BLUEPRINT-0761-AC-001'],
    scope_kind: 'TENANT_SCHOOL_RESOURCE',
    authentication_class: 'USER',
    dependencies: [],
    data_class: 'TENANT_ASSET_STOCK_RECORD',
    effect_class: 'NONE',
    idempotency: 'NONE',
    gates: [
      'supabase-session',
      'asset-journey-admission',
      'school-administrator-role',
      'tenant-school-predicate',
      'read-only',
      'report-throttle',
      'manifest-admission',
    ],
    audit_policy: 'denial-audited-no-payload',
    signals: [DENIAL_SIGNAL],
    recovery_path: 'stateless read; re-request the page; no effect to replay',
    purpose:
      'show the school administrator advisory low-stock and 30-day expiry alerts from the stores ledger',
    resource_scope:
      'active store items and signed ON_HAND movements at the authenticated tenant and requested leaf organizationId, covered by a current admin role row at that school or tenant-wide',
    duty_separation:
      'read-only; school administrator role only; never orders, pays or changes stock',
    projection:
      'at most 100 alert rows per page with exact quantity and reorder-level strings, item identity/name/unit, lot, calendar expiry and days to expiry; pagination and source-scan truncation are explicit',
    effect_time_revalidation: ['ENTITLEMENT', 'RELATIONSHIP', 'PROFILE'],
    semantic_digest: 'sem.v1:asset.alert.list',
  },
  {
    // FR-012 (BP-BLUEPRINT-0764-001 lot expiry): expired ON_HAND stock cannot
    // be issued or transferred out, so this is its only route to QUARANTINED.
    // Listing the effect never admits it; the route stays release-denied.
    catalogue_operation_id: 'asset.stock.lot.quarantine_expired',
    operation_class: 'BUSINESS_HTTP',
    artifact_member: BACKEND_ARTIFACT_MEMBER,
    binding: 'POST /api/v1/assets/stores/lots/quarantine-expired',
    client_versions: [],
    requirement_id: 'BP-BLUEPRINT-0764-001',
    acceptance_ids: ['BP-BLUEPRINT-0764-AC-001'],
    scope_kind: 'TENANT_SCHOOL_RESOURCE',
    authentication_class: 'USER',
    dependencies: [],
    data_class: 'TENANT_ASSET_STOCK_RECORD',
    effect_class: 'ZERO_OR_ONE',
    idempotency: 'INTENT_ID',
    gates: [
      'supabase-session',
      'school-role-scope',
      'tenant-school-predicate',
      'intent-idempotency',
      'manifest-admission',
    ],
    audit_policy: 'denial-audited-no-payload',
    signals: [DENIAL_SIGNAL],
    recovery_path:
      'replay the same intent and body to read back the recorded TRANSFER_OUT/TRANSFER_IN pair; a changed body under the intent is refused',
    purpose:
      'move the whole on-hand quantity of one expired lot from ON_HAND to QUARANTINED in one atomic pair with its audit row',
    resource_scope:
      'one stock item and lot at the authenticated tenant, locked inside a school leaf where an admin or store_keeper role row grants asset.stock.movement.append',
    duty_separation:
      'quarantine only; never issues, disposes, releases or re-dates stock; a lot that is not expired or holds nothing on hand is refused',
    projection:
      'both movement rows, the exact decimal quantity string and the replay flag',
    effect_time_revalidation: ['ENTITLEMENT', 'RELATIONSHIP', 'PROFILE'],
    semantic_digest: 'sem.v1:asset.stock.lot.quarantine_expired',
  },
  {
    // SEC-090/092: retain the accepted tenant-only read alongside the integration entries.
    catalogue_operation_id: 'security.lockouts.read',
    operation_class: 'BUSINESS_HTTP',
    artifact_member: BACKEND_ARTIFACT_MEMBER,
    binding: 'GET /api/v1/security/lockouts',
    client_versions: [],
    requirement_id: 'BP-IDENTITY-LOCKOUT-READ-001',
    acceptance_ids: ['BP-IDENTITY-LOCKOUT-READ-AC-001'],
    scope_kind: 'TENANT',
    authentication_class: 'USER',
    dependencies: [],
    data_class: 'TENANT_SECURITY_METADATA',
    effect_class: 'NONE',
    idempotency: 'NONE',
    gates: [
      'supabase-session',
      'tenant-wide-security-role',
      'audit-disclosure',
      'tenant-predicate',
      'manifest-admission',
    ],
    audit_policy: 'tenant-audit-disclosure-receipt-no-payload',
    signals: [DENIAL_SIGNAL],
    recovery_path:
      'read-only; retry the bounded page after connectivity returns',
    purpose:
      'detect sign-in and recovery budget refusals in the session tenant',
    resource_scope: 'only facts attributed server-side to the session tenant',
    duty_separation:
      'read only; no unlock, settings change or impersonated read',
    projection:
      'time, route class, ceiling and window only; no identifiers or hashes',
    effect_time_revalidation: ['PROFILE'],
    semantic_digest: 'sem.v1:security.lockouts.read',
  },
  // School shell prerequisites: own reads, like web_session_status, never a
  // boot exemption. Tenantless callers need a separately reviewed scope model.
  {
    catalogue_operation_id: 'identity.self.roles.read',
    operation_class: 'BUSINESS_HTTP',
    artifact_member: BACKEND_ARTIFACT_MEMBER,
    binding: 'GET /api/v1/auth/roles',
    client_versions: [],
    requirement_id: 'BP-SESSION-CREATE-001',
    acceptance_ids: ['BP-SESSION-CREATE-AC-001'],
    scope_kind: 'TENANT_SCHOOL',
    authentication_class: 'USER',
    dependencies: [],
    data_class: 'PRINCIPAL_AUTHORITY_METADATA',
    effect_class: 'NONE',
    idempotency: 'NONE',
    gates: ['supabase-session', 'own-principal', 'manifest-admission'],
    audit_policy: 'denial-audited-no-payload',
    signals: [DENIAL_SIGNAL],
    recovery_path: 'repeat the read after session or grant refresh',
    purpose:
      'resolve the current school session principal authority for the shell',
    resource_scope:
      'authenticated subject only; roles in the session tenant or own global rows, and current grant schools in that tenant',
    duty_separation: 'read-only; no role or grant is issued or changed',
    projection:
      'own role names, opaque authorityVersion and grant_schools only',
    effect_time_revalidation: ['RELATIONSHIP', 'PROFILE'],
    semantic_digest: 'sem.v1:identity.self.roles.read',
  },
  {
    catalogue_operation_id: 'identity.self.password_status.read',
    operation_class: 'BUSINESS_HTTP',
    artifact_member: BACKEND_ARTIFACT_MEMBER,
    binding: 'GET /api/v1/users/me/password-status',
    client_versions: [],
    requirement_id: 'BP-SESSION-CREATE-001',
    acceptance_ids: ['BP-SESSION-CREATE-AC-001'],
    scope_kind: 'TENANT_SCHOOL',
    authentication_class: 'USER',
    dependencies: [],
    data_class: 'PRINCIPAL_AUTHENTICATION_METADATA',
    effect_class: 'NONE',
    idempotency: 'NONE',
    gates: ['supabase-session', 'own-principal', 'manifest-admission'],
    audit_policy: 'denial-audited-no-payload',
    signals: [DENIAL_SIGNAL],
    recovery_path:
      'repeat the read; password rotation remains a separate ceremony',
    purpose: 'show the current school principal password-change gate',
    resource_scope:
      'profile id equals the authenticated subject; no caller-selected id',
    duty_separation: 'read-only; cannot clear the password-change requirement',
    projection:
      'one must_change_password boolean; no password or provider token',
    effect_time_revalidation: ['PROFILE'],
    semantic_digest: 'sem.v1:identity.self.password_status.read',
  },
  // PROVISIONAL (owner confirms before main; ledger BM-026): the two portal shell
  // reads cite the catalogue-closure row, so no requirement's release list gains
  // an id here. A tenantless operator stays refused (ADR-007 Amendment 9 draft).
  {
    catalogue_operation_id: 'identity.self.profile.read',
    operation_class: 'BUSINESS_HTTP',
    artifact_member: BACKEND_ARTIFACT_MEMBER,
    binding: 'GET /api/v1/users/me/profile',
    client_versions: [],
    requirement_id: 'BP-RELEASE-OPERATIONS-001',
    acceptance_ids: ['BP-RELEASE-AC-005'],
    scope_kind: 'TENANT_SCHOOL',
    authentication_class: 'USER',
    dependencies: [],
    data_class: 'PRINCIPAL_PROFILE',
    effect_class: 'NONE',
    idempotency: 'NONE',
    gates: ['supabase-session', 'own-principal', 'manifest-admission'],
    audit_policy: 'denial-audited-no-payload',
    signals: [DENIAL_SIGNAL],
    recovery_path: 'repeat the read; no state changes',
    purpose: 'show the signed-in school principal their own profile',
    resource_scope:
      'profile id equals the authenticated subject; no caller-selected id',
    duty_separation: 'read-only; no role, grant or profile is changed',
    projection:
      'the applied profile columns of that one row; no provider token',
    effect_time_revalidation: ['PROFILE'],
    semantic_digest: 'sem.v1:identity.self.profile.read',
  },
  {
    catalogue_operation_id: 'identity.self.capabilities.read',
    operation_class: 'BUSINESS_HTTP',
    artifact_member: BACKEND_ARTIFACT_MEMBER,
    binding: 'GET /api/v1/me/capabilities',
    client_versions: [],
    requirement_id: 'BP-RELEASE-OPERATIONS-001',
    acceptance_ids: ['BP-RELEASE-AC-005'],
    scope_kind: 'TENANT_SCHOOL',
    authentication_class: 'USER',
    dependencies: [],
    data_class: 'PRINCIPAL_AUTHORITY_METADATA',
    effect_class: 'NONE',
    idempotency: 'NONE',
    gates: ['supabase-session', 'own-principal', 'manifest-admission'],
    audit_policy: 'denial-audited-no-payload',
    signals: [DENIAL_SIGNAL],
    recovery_path: 'repeat the read; no state changes',
    purpose:
      'tell the portal which operations the signed-in school principal is admitted to',
    resource_scope:
      'the session subject in the session tenant; no caller-selected id',
    duty_separation: 'read-only; no role, grant or profile is changed',
    projection:
      'release state, reason code and one bounded page of admitted operation ids',
    effect_time_revalidation: ['RELATIONSHIP', 'PROFILE'],
    semantic_digest: 'sem.v1:identity.self.capabilities.read',
  },
  // List A rows 2 and 46 use the existing manifest-gated operator publication
  // model of activation, not CONTROL_PLANE boot authority or a school profile.
  {
    catalogue_operation_id: 'platform.tenant.restrict',
    operation_class: 'BUSINESS_HTTP',
    artifact_member: BACKEND_ARTIFACT_MEMBER,
    binding: 'POST /api/v1/platform/tenants/:tenantId/restrictions',
    client_versions: [],
    requirement_id: 'BP-TENANT-RESTRICT-001',
    acceptance_ids: ['BP-TENANT-RESTRICT-AC-001'],
    scope_kind: 'PUBLICATION',
    authentication_class: 'CONTROL_PLANE',
    dependencies: [],
    data_class: 'PLATFORM_TENANT_LIFECYCLE_METADATA',
    effect_class: 'ZERO_OR_ONE',
    idempotency: 'INTENT_ID',
    gates: [
      'bff-session-csrf',
      'live-platform-grant',
      'purpose-bound-step-up',
      'intent-idempotency',
      'manifest-admission',
    ],
    audit_policy: 'atomic-tenant-restriction-event-and-audit',
    signals: [DENIAL_SIGNAL],
    recovery_path: 'reconcile the same intent; preserve all tenant records',
    purpose: 'record a reasoned effective-time containment restriction',
    resource_scope:
      'server deployment publication; target tenant is a resource, never the selection scope',
    duty_separation:
      'live tenant.restrict grant and PLATFORM_TENANT_LIFECYCLE elevation; no cancellation',
    projection: 'restriction state, effective time and replay outcome only',
    effect_time_revalidation: ['RELATIONSHIP', 'PROFILE'],
    semantic_digest: 'sem.v1:platform.tenant.restrict',
  },
  {
    catalogue_operation_id: 'platform.tenant.restriction_lift',
    operation_class: 'BUSINESS_HTTP',
    artifact_member: BACKEND_ARTIFACT_MEMBER,
    binding:
      'POST /api/v1/platform/tenants/:tenantId/restrictions/:restrictionId/lift',
    client_versions: [],
    requirement_id: 'BP-TENANT-RESTRICT-001',
    acceptance_ids: ['BP-TENANT-RESTRICT-AC-001'],
    scope_kind: 'PUBLICATION',
    authentication_class: 'CONTROL_PLANE',
    dependencies: [],
    data_class: 'PLATFORM_TENANT_LIFECYCLE_METADATA',
    effect_class: 'ZERO_OR_ONE',
    idempotency: 'INTENT_ID',
    gates: [
      'bff-session-csrf',
      'live-platform-grant',
      'purpose-bound-step-up',
      'intent-idempotency',
      'manifest-admission',
    ],
    audit_policy: 'atomic-tenant-restriction-event-and-audit',
    signals: [DENIAL_SIGNAL],
    recovery_path:
      'reconcile the same lift intent; never delete restriction history',
    purpose: 'append a reasoned effective-time lift of one restriction',
    resource_scope:
      'server deployment publication; restriction must belong to the target tenant',
    duty_separation:
      'distinct live tenant.restrict.lift grant and PLATFORM_TENANT_LIFECYCLE elevation',
    projection: 'restriction state, effective time and replay outcome only',
    effect_time_revalidation: ['RELATIONSHIP', 'PROFILE'],
    semantic_digest: 'sem.v1:platform.tenant.restriction_lift',
  },
  {
    catalogue_operation_id: 'operations.signal.journey.read',
    operation_class: 'BUSINESS_HTTP',
    artifact_member: BACKEND_ARTIFACT_MEMBER,
    binding: 'GET /api/v1/ops/signals/:journey',
    client_versions: [],
    requirement_id: 'BP-OPS-SIGNAL-001',
    acceptance_ids: ['BP-OPS-SIGNAL-AC-001'],
    scope_kind: 'PUBLICATION',
    authentication_class: 'CONTROL_PLANE',
    dependencies: [],
    data_class: 'REDACTED_OPERATIONAL_SIGNALS',
    effect_class: 'NONE',
    idempotency: 'NONE',
    gates: [
      'bff-intake',
      'live-platform-grant',
      'approved-signal-inventory',
      'manifest-admission',
    ],
    audit_policy: 'denial-audited-no-payload',
    signals: [DENIAL_SIGNAL],
    recovery_path:
      'repeat the read; UNKNOWN and MISSING remain alerting states',
    purpose: 'read redacted outcome and drop counts for one approved journey',
    resource_scope:
      'server deployment publication; bounded approved OPERATIONS inventory and unexpired aggregate events only',
    duty_separation:
      'live ops.signal.read grant; never approves an inventory or reads school content',
    projection: 'bounded redacted counts and explicit missing-signal state',
    effect_time_revalidation: ['RELATIONSHIP', 'PROFILE'],
    semantic_digest: 'sem.v1:operations.signal.journey.read',
  },
  ...waveC2Entries(),
  // The three draft routes of the staff permission authority sources
  // (feature 30 FR-062), as written in ./fragments/authority-sources.entries.ts.
  // Listing is not enabling: nothing is admitted until an activated manifest
  // names the exact id.
  {
    catalogue_operation_id: 'profile.locale.evidence_submit',
    operation_class: 'BUSINESS_HTTP',
    artifact_member: 'backend',
    binding: 'POST /api/v1/profile/locales/:locale/evidence-submissions',
    client_versions: [],
    requirement_id: 'BP-BLUEPRINT-0024-001',
    acceptance_ids: ['BP-BLUEPRINT-0024-AC-001'],
    scope_kind: 'PUBLICATION',
    authentication_class: 'CONTROL_PLANE',
    dependencies: [],
    data_class: 'CONTROL_PLANE',
    effect_class: 'ZERO_OR_ONE',
    idempotency: 'INTENT_ID',
    gates: [
      'bff-intake',
      'operator-roster',
      'platform-step-up',
      'intent-idempotency',
      'manifest-admission',
    ],
    audit_policy: 'atomic-operator-draft-and-control-audit',
    signals: ['operation_gate_denied_total'],
    recovery_path:
      'repeat the same intent; a stored draft is never changed or removed',
    purpose: 'store locale evidence for another operator to admit',
    resource_scope: 'server deployment publication; one append-only draft row',
    duty_separation:
      'live profile.locale.submit roster entry; the submitter never admits it',
    projection: 'draft id, kind, content digest and time',
    effect_time_revalidation: ['RELATIONSHIP', 'PROFILE'],
    deny_only: true,
    semantic_digest: 'sem.v1:profile.locale.evidence_submit',
  },
  {
    catalogue_operation_id: 'release.manifest.draft',
    operation_class: 'BUSINESS_HTTP',
    artifact_member: 'backend',
    binding: 'POST /api/v1/control/manifest-drafts',
    client_versions: [],
    requirement_id: 'BP-RELEASE-TRUST-001',
    acceptance_ids: ['BP-RELEASE-AC-006'],
    scope_kind: 'PUBLICATION',
    authentication_class: 'CONTROL_PLANE',
    dependencies: [],
    data_class: 'CONTROL_PLANE',
    effect_class: 'ZERO_OR_ONE',
    idempotency: 'INTENT_ID',
    gates: [
      'bff-intake',
      'operator-roster',
      'platform-step-up',
      'intent-idempotency',
      'manifest-admission',
    ],
    audit_policy: 'atomic-operator-draft-and-control-audit',
    signals: ['operation_gate_denied_total'],
    recovery_path:
      'repeat the same intent; a stored draft is never changed or removed',
    purpose: 'store manifest bytes for another operator to admit',
    resource_scope: 'server deployment publication; one append-only draft row',
    duty_separation:
      'live release.manifest.draft roster entry; the drafter never admits or transitions it',
    projection: 'draft id, kind, content digest and time',
    effect_time_revalidation: ['RELATIONSHIP', 'PROFILE'],
    deny_only: true,
    semantic_digest: 'sem.v1:release.manifest.draft',
  },
  // Feature 30 FR-052: the claims of the tenant a platform operator names in the
  // path. Listing is not enabling.
  {
    catalogue_operation_id: 'profile.claims.tenant_read',
    operation_class: 'BUSINESS_HTTP',
    artifact_member: BACKEND_ARTIFACT_MEMBER,
    binding: 'GET /api/v1/profile/claims/tenants/:tenantId',
    client_versions: [],
    requirement_id: 'BP-BLUEPRINT-0022-001',
    acceptance_ids: ['BP-BLUEPRINT-0022-AC-001'],
    scope_kind: 'PUBLICATION',
    authentication_class: 'CONTROL_PLANE',
    dependencies: [],
    data_class: 'CONTROL_PLANE',
    effect_class: 'NONE',
    idempotency: 'NONE',
    gates: ['supabase-session', 'operator-roster', 'manifest-admission'],
    audit_policy: 'denial-audited-no-payload',
    signals: [DENIAL_SIGNAL],
    recovery_path: 'repeat the read after session or roster refresh',
    purpose: 'read the reach claims of the one tenant the operator names',
    resource_scope:
      'the tenant in the path, under the stored platform grant; no learner or school record',
    duty_separation:
      'live profile.claims.read roster entry; a tenant principal cannot name another tenant',
    projection: 'availability claim cells of that tenant profile',
    effect_time_revalidation: ['RELATIONSHIP', 'PROFILE'],
    deny_only: true,
    semantic_digest: 'sem.v1:profile.claims.tenant_read',
  },
  // The by-id assessment read a grant-only teacher is admitted to; a literal
  // copy of fragments/teacher-grant-reads.entries.ts. Its label path holds only
  // the tenant predicate, so the scope is TENANT. Listing is not enabling.
  // PENDING REGISTRATION (ledger BM-241): its own id, on no release list, so no
  // root selects the read. Not BP-GRADE-DRAFT-001, which is on list A.
  {
    catalogue_operation_id: 'assessments.assessment.read',
    operation_class: 'BUSINESS_HTTP',
    artifact_member: BACKEND_ARTIFACT_MEMBER,
    binding: 'GET /api/v1/assessments/:id',
    client_versions: [],
    requirement_id: 'BP-ASSESSMENT-READ-001',
    acceptance_ids: ['BP-ASSESSMENT-READ-AC-001'],
    scope_kind: 'TENANT',
    authentication_class: 'USER',
    dependencies: [],
    data_class: 'TENANT_ACADEMIC_RECORD',
    effect_class: 'NONE',
    idempotency: 'NONE',
    gates: ['supabase-session', 'tenant-predicate', 'manifest-admission'],
    audit_policy: 'denial-audited-no-payload',
    signals: [DENIAL_SIGNAL],
    recovery_path: 'repeat the read after session or grant refresh',
    purpose: 'read the one assessment a teacher is about to mark',
    resource_scope:
      'one assessment inside the caller tenant; a grant-only teacher reads it only for a granted school and a class and subject assigned now',
    duty_separation:
      'read-only; the draft grant admits no statistics, grade rows or other assessment operation',
    projection:
      'the assessment with its class, subject and term labels; no learner or grade row',
    effect_time_revalidation: ['ENTITLEMENT', 'RELATIONSHIP', 'PROFILE'],
    semantic_digest: 'sem.v1:assessments.assessment.read',
  },
  // PENDING REGISTRATION (ledger BM-296): its own id, on no release list, so no
  // root selects the read. Listing is not enabling.
  {
    catalogue_operation_id: 'assessments.assessment.list',
    operation_class: 'BUSINESS_HTTP',
    artifact_member: BACKEND_ARTIFACT_MEMBER,
    binding: 'GET /api/v1/assessments',
    client_versions: [],
    requirement_id: 'BP-ASSESSMENT-LIST-READ-001',
    acceptance_ids: ['BP-ASSESSMENT-LIST-READ-AC-001'],
    scope_kind: 'TENANT',
    authentication_class: 'USER',
    dependencies: [],
    data_class: 'TENANT_ACADEMIC_RECORD',
    effect_class: 'NONE',
    idempotency: 'NONE',
    gates: ['supabase-session', 'tenant-predicate', 'manifest-admission'],
    audit_policy: 'denial-audited-no-payload',
    signals: [DENIAL_SIGNAL],
    recovery_path: 'repeat the read after session or grant refresh',
    purpose:
      'choose the assessment whose published or submitted grades the caller manages',
    resource_scope:
      'assessments inside the caller tenant, narrowed to the granted or role-scoped schools, classes and subjects; at most 100 per response',
    duty_separation:
      'read-only; approve, publish, correct and withdraw are separate catalogued operations',
    projection:
      'assessment rows with class, subject and term labels and a grade count; no learner or grade row',
    effect_time_revalidation: ['ENTITLEMENT', 'RELATIONSHIP', 'PROFILE'],
    semantic_digest: 'sem.v1:assessments.assessment.list',
  },
  // PENDING REGISTRATION (ledger BM-296): its own id, on no release list, so no
  // root selects the read. Listing is not enabling.
  {
    catalogue_operation_id: 'academic.assessment_assignment.list_school',
    operation_class: 'BUSINESS_HTTP',
    artifact_member: BACKEND_ARTIFACT_MEMBER,
    binding: 'GET /api/v1/academic/assessment-assignments/school',
    client_versions: [],
    requirement_id: 'BP-ASSESSMENT-ASSIGNMENT-SCHOOL-LIST-001',
    acceptance_ids: ['BP-ASSESSMENT-ASSIGNMENT-SCHOOL-LIST-AC-001'],
    scope_kind: 'TENANT_SCHOOL',
    authentication_class: 'USER',
    dependencies: [],
    data_class: 'TENANT_ACADEMIC_RECORD',
    effect_class: 'NONE',
    idempotency: 'NONE',
    gates: [
      'supabase-session',
      'school-capability',
      'tenant-school-predicate',
      'manifest-admission',
    ],
    audit_policy: 'denial-audited-no-payload',
    signals: [DENIAL_SIGNAL],
    recovery_path: 'repeat the read after session or grant refresh',
    purpose:
      'name the subject, cohort and holder pairs an administrator chooses from',
    resource_scope:
      'live subject and cohort assignments of one granted school inside the session tenant, at most 100 per response',
    duty_separation:
      'read-only; publishing, superseding and ending an assignment are separate operations',
    projection: 'assignment id, subject, cohort and holder labels only',
    effect_time_revalidation: ['ENTITLEMENT', 'RELATIONSHIP', 'PROFILE'],
    semantic_digest: 'sem.v1:academic.assessment_assignment.list_school',
  },
  {
    catalogue_operation_id: 'academic.assignment.list',
    operation_class: 'BUSINESS_HTTP',
    artifact_member: BACKEND_ARTIFACT_MEMBER,
    binding: 'GET /api/v1/academic/assignments',
    client_versions: [],
    requirement_id: 'BP-ACADEMIC-ASSIGNMENT-001',
    acceptance_ids: [
      'BP-ACADEMIC-ASSIGNMENT-AC-001',
      'BP-BLUEPRINT-0050-R03-AC-001',
      'BP-BLUEPRINT-0087-R01-AC-001',
      'BP-BLUEPRINT-0130-R03-AC-001',
      'BP-BLUEPRINT-0178-R01-AC-001',
    ],
    scope_kind: 'TENANT_SCHOOL_RESOURCE',
    authentication_class: 'USER',
    dependencies: [],
    data_class: 'TENANT_ACADEMIC_RECORD',
    effect_class: 'NONE',
    idempotency: 'NONE',
    gates: [
      'supabase-session',
      'school-capability',
      'read-only',
      'tenant-school-predicate',
      'manifest-admission',
    ],
    audit_policy: 'denial-audited-no-payload',
    signals: [DENIAL_SIGNAL],
    recovery_path: 'stateless read; no effect to replay',
    purpose: 'list the current teaching assignments of a school',
    resource_scope:
      'the published assignments of the one resolved school inside the session tenant, within the caller assignment grant schools',
    duty_separation:
      'read-only; assign, supersede and end change what this read returns and this read changes nothing',
    projection: 'assignment version views only',
    effect_time_revalidation: ['ENTITLEMENT', 'RELATIONSHIP', 'PROFILE'],
    semantic_digest: 'sem.v1:academic.assignment.list',
  },
  {
    catalogue_operation_id: 'academic.cohort.list',
    operation_class: 'BUSINESS_HTTP',
    artifact_member: BACKEND_ARTIFACT_MEMBER,
    binding: 'GET /api/v1/academic/cohorts',
    client_versions: [],
    // B1231-AC1, BM-296: the supporting read cannot inherit the write root.
    requirement_id: 'BP-ACADEMIC-COHORT-LIST-001',
    acceptance_ids: ['BP-ACADEMIC-COHORT-LIST-AC-001'],
    scope_kind: 'TENANT_SCHOOL_RESOURCE',
    authentication_class: 'USER',
    dependencies: [],
    data_class: 'TENANT_ACADEMIC_RECORD',
    effect_class: 'NONE',
    idempotency: 'NONE',
    gates: [
      'supabase-session',
      'school-capability',
      'read-only',
      'tenant-school-predicate',
      'manifest-admission',
    ],
    audit_policy: 'denial-audited-no-payload',
    signals: [DENIAL_SIGNAL],
    recovery_path: 'stateless read; no effect to replay',
    purpose: 'list the current cohorts of a school',
    resource_scope:
      'the published cohort versions of the one resolved school inside the session tenant',
    duty_separation:
      'read-only; publish and supersede change what this read returns and this read changes nothing',
    projection: 'cohort version views only',
    effect_time_revalidation: ['ENTITLEMENT', 'RELATIONSHIP', 'PROFILE'],
    semantic_digest: 'sem.v1:academic.cohort.list',
  },
  // PENDING REGISTRATION (ledger BM-296): its own id, on no release list, so no
  // root selects the read. Listing is not enabling.
  {
    catalogue_operation_id: 'students.picker.list',
    operation_class: 'BUSINESS_HTTP',
    artifact_member: BACKEND_ARTIFACT_MEMBER,
    binding: 'GET /api/v1/students/picker',
    client_versions: [],
    requirement_id: 'BP-STUDENT-PICKER-LIST-001',
    acceptance_ids: ['BP-STUDENT-PICKER-LIST-AC-001'],
    scope_kind: 'TENANT',
    authentication_class: 'USER',
    dependencies: [],
    data_class: 'TENANT_LEARNER_RECORD',
    effect_class: 'NONE',
    idempotency: 'NONE',
    gates: [
      'supabase-session',
      'school-capability',
      'tenant-school-predicate',
      'manifest-admission',
    ],
    audit_policy: 'denial-audited-no-payload',
    signals: [DENIAL_SIGNAL],
    recovery_path: 'repeat the read after session or grant refresh',
    purpose: 'Find a learner by name for a picker',
    resource_scope: 'Learners of the caller school',
    duty_separation: 'Read only; no second actor',
    projection: 'learner id, names and admission number',
    effect_time_revalidation: ['ENTITLEMENT', 'RELATIONSHIP', 'PROFILE'],
    semantic_digest: 'sem.v1:students.picker.list',
  },
  ...progressionPolicyEntries(),
  // Feature 91 portal reads (J057, J058, J060): listed, never admitted.
  {
    catalogue_operation_id: 'tvet.competency.rule_version.read',
    operation_class: 'BUSINESS_HTTP',
    artifact_member: BACKEND_ARTIFACT_MEMBER,
    binding: 'GET /api/v1/tvet/competency-rule-versions/:ruleVersionId',
    client_versions: [],
    requirement_id: 'BP-TVET-COMPETENCY-RULE-READ-001',
    acceptance_ids: ['BP-TVET-COMPETENCY-RULE-READ-AC-001'],
    scope_kind: 'TENANT_SCHOOL_RESOURCE',
    authentication_class: 'USER',
    dependencies: [],
    data_class: 'TENANT_RECORD',
    effect_class: 'NONE',
    idempotency: 'NONE',
    gates: [
      'supabase-session',
      'school-capability',
      'tenant-school-predicate',
      'manifest-admission',
    ],
    audit_policy: 'denial-audited-no-payload',
    signals: [DENIAL_SIGNAL],
    recovery_path: 'repeat the read',
    purpose: 'read one approved competency rule version for assessment entry',
    resource_scope: 'one approved rule version of the caller leaf school',
    duty_separation: 'a read; records and decides nothing',
    projection: 'the stored rule definition',
    effect_time_revalidation: ['RELATIONSHIP', 'PROFILE'],
    semantic_digest: 'sem.v1:tvet.competency.rule_version.read',
  },
  {
    catalogue_operation_id: 'tvet.competency.attempt.list',
    operation_class: 'BUSINESS_HTTP',
    artifact_member: BACKEND_ARTIFACT_MEMBER,
    binding: 'GET /api/v1/tvet/students/:studentId/units/:unitKey/attempts',
    client_versions: [],
    requirement_id: 'BP-TVET-ATTEMPT-LIST-001',
    acceptance_ids: ['BP-TVET-ATTEMPT-LIST-AC-001'],
    scope_kind: 'TENANT_SCHOOL_RESOURCE',
    authentication_class: 'USER',
    dependencies: [],
    data_class: 'TENANT_RECORD',
    effect_class: 'NONE',
    idempotency: 'NONE',
    gates: [
      'supabase-session',
      'school-capability',
      'tenant-school-predicate',
      'manifest-admission',
    ],
    audit_policy: 'denial-audited-no-payload',
    signals: [DENIAL_SIGNAL],
    recovery_path: 'repeat the read',
    purpose: 'list a learner’s attempts for one unit version',
    resource_scope: 'caller tenant and leaf school learner and unit version',
    duty_separation: 'a read; records and decides nothing',
    projection: 'paged attempts and their outcomes, at most 100',
    effect_time_revalidation: ['RELATIONSHIP', 'PROFILE'],
    semantic_digest: 'sem.v1:tvet.competency.attempt.list',
  },
  {
    catalogue_operation_id: 'tvet.competency.award.decision.list',
    operation_class: 'BUSINESS_HTTP',
    artifact_member: BACKEND_ARTIFACT_MEMBER,
    binding: 'GET /api/v1/tvet/students/:studentId/awards/decisions',
    client_versions: [],
    requirement_id: 'BP-TVET-AWARD-DECISION-LIST-001',
    acceptance_ids: ['BP-TVET-AWARD-DECISION-LIST-AC-001'],
    scope_kind: 'TENANT_SCHOOL_RESOURCE',
    authentication_class: 'USER',
    dependencies: [],
    data_class: 'TENANT_RECORD',
    effect_class: 'NONE',
    idempotency: 'NONE',
    gates: [
      'supabase-session',
      'school-capability',
      'tenant-school-predicate',
      'manifest-admission',
    ],
    audit_policy: 'denial-audited-no-payload',
    signals: [DENIAL_SIGNAL],
    recovery_path: 'repeat the read',
    purpose: 'list a learner’s award decisions for one programme',
    resource_scope: 'caller tenant and leaf school learner and programme',
    duty_separation: 'a read; records and decides nothing',
    projection: 'paged immutable decisions, at most 100',
    effect_time_revalidation: ['RELATIONSHIP', 'PROFILE'],
    semantic_digest: 'sem.v1:tvet.competency.award.decision.list',
  },
  ...subjectDesignationEntries(),
  ...admissionsPolicySetUpEntries(),
  ...tenantOwnerLifecycleEntries(),
  ...lmsGovernedRecordEntries(),
  // Feature 30 FR-096 and FR-097: the school set-up doors, DISABLED (pending
  // requirement ids of their own, ledger BM-242; on no release list).
  // INTENT_ID is the only value an effectful row may declare: neither route
  // replays an intent id yet, so that must be built before either is admitted.
  {
    catalogue_operation_id: 'academic.institution_level.set',
    operation_class: 'BUSINESS_HTTP',
    artifact_member: BACKEND_ARTIFACT_MEMBER,
    binding: 'PUT /api/v1/organization/institution-level',
    client_versions: [],
    requirement_id: 'BP-SCHOOL-LEVEL-SET-001',
    acceptance_ids: ['BP-SCHOOL-LEVEL-SET-AC-001'],
    scope_kind: 'TENANT_SCHOOL',
    authentication_class: 'USER',
    dependencies: [],
    data_class: 'TENANT_ACADEMIC_RECORD',
    effect_class: 'ZERO_OR_ONE',
    idempotency: 'INTENT_ID',
    gates: [
      'supabase-session',
      'tenant-school-predicate',
      'manifest-admission',
    ],
    audit_policy: 'mutation-and-denial-audited',
    signals: [DENIAL_SIGNAL],
    recovery_path:
      'the same value replays; a different value is refused as a conflict',
    purpose: 'set the unset institution level of one school',
    resource_scope:
      'the school profile at the body organization_id inside the session tenant',
    duty_separation: 'a set level is never rewritten by this operation',
    projection: 'the school id and level only',
    effect_time_revalidation: ['ENTITLEMENT', 'RELATIONSHIP', 'PROFILE'],
    semantic_digest: 'sem.v1:academic.institution_level.set',
  },
  {
    catalogue_operation_id: 'academic.grade_level.create',
    operation_class: 'BUSINESS_HTTP',
    artifact_member: BACKEND_ARTIFACT_MEMBER,
    binding: 'POST /api/v1/classes/grade-levels',
    client_versions: [],
    requirement_id: 'BP-SCHOOL-GRADE-CREATE-001',
    acceptance_ids: ['BP-SCHOOL-GRADE-CREATE-AC-001'],
    scope_kind: 'TENANT_SCHOOL',
    authentication_class: 'USER',
    dependencies: [],
    data_class: 'TENANT_ACADEMIC_RECORD',
    effect_class: 'ZERO_OR_ONE',
    idempotency: 'INTENT_ID',
    gates: [
      'supabase-session',
      'tenant-school-predicate',
      'manifest-admission',
    ],
    audit_policy: 'mutation-and-denial-audited',
    signals: [DENIAL_SIGNAL],
    recovery_path:
      'the school code is unique, so a repeat is refused and the first row stays',
    purpose: 'create one grade level of one school',
    resource_scope:
      'one grade level at the named school inside the session tenant',
    duty_separation: 'updating and archiving are separate operations',
    projection: 'the stored grade level only',
    effect_time_revalidation: ['ENTITLEMENT', 'RELATIONSHIP', 'PROFILE'],
    semantic_digest: 'sem.v1:academic.grade_level.create',
  },
  ...gradeLevelScreenEntries(),
  // PENDING REGISTRATION (ledger BM-296): its own id, on no release list.
  // Replay contract: @DurableMutation on the route (feature 31 AS-CI1..AS-CI5).
  {
    catalogue_operation_id: 'classes.class.create',
    operation_class: 'BUSINESS_HTTP',
    artifact_member: BACKEND_ARTIFACT_MEMBER,
    binding: 'POST /api/v1/classes',
    client_versions: [],
    requirement_id: 'BP-SCHOOL-CLASS-CREATE-001',
    acceptance_ids: ['BP-SCHOOL-CLASS-CREATE-AC-001'],
    scope_kind: 'TENANT_SCHOOL',
    authentication_class: 'USER',
    dependencies: [],
    data_class: 'TENANT_ACADEMIC_RECORD',
    effect_class: 'ZERO_OR_ONE',
    idempotency: 'INTENT_ID',
    gates: [
      'supabase-session',
      'tenant-school-predicate',
      'manifest-admission',
    ],
    audit_policy: 'denial-audited-no-payload',
    signals: [DENIAL_SIGNAL],
    recovery_path:
      'a retry with the same intent_id and Idempotency-Key gets the stored answer; other content is refused with 409',
    purpose: 'create one class of one school with its first stream',
    resource_scope:
      'one class and its first stream at the named school inside the session tenant',
    duty_separation: 'updating and archiving are separate operations',
    projection: 'the stored class only',
    effect_time_revalidation: ['ENTITLEMENT', 'RELATIONSHIP', 'PROFILE'],
    semantic_digest: 'sem.v1:classes.class.create',
  },
  ...WAVE_A1_CATALOGUE_ENTRIES,
  // Feature 66 J145/J146. PENDING_REGISTRATION; neither family is released.
  ...(['list', 'draft', 'publish'] as const).map((kind) => ({
    ...waveA1Entry(
      `lms.access.${kind}`,
      {
        list: 'GET /api/v1/lms/access/:family',
        draft: 'POST /api/v1/lms/access/:family/drafts',
        publish: 'POST /api/v1/lms/access/:family/publication',
      }[kind],
      kind,
      {
        subject: 'protected LMS access decision',
        data_class: 'TENANT_LEARNER_RECORD',
        requirement_id: 'BP-LMS-ACCESS-DECISIONS-001',
        acceptance_ids: ['BP-LMS-ACCESS-DECISIONS-AC-001'],
        drafting: 'school-named approver for this exact family',
        publishing: 'a second school-named approver for this family',
      },
    ),
    gates: [
      'supabase-session',
      'tenant-school-predicate',
      'school-named-approver',
      'manifest-admission',
      ...(kind === 'list' ? [] : ['intent-idempotency']),
    ],
  })),
  // J158/J159 BM-242 pending, no release admission. no accepted review on file
  // supervisor ruling 2026-12-23, owner confirms before main
  ...(['history', 'record'] as const).map((action): CatalogueEntry => {
    const write = action === 'record';
    const id = `tertiary.registration_rules.${action}`;
    return {
      catalogue_operation_id: id,
      operation_class: 'BUSINESS_HTTP',
      artifact_member: BACKEND_ARTIFACT_MEMBER,
      binding: `${write ? 'POST' : 'GET'} /api/v1/tertiary/registration-rules/:family`,
      client_versions: [],
      requirement_id: id,
      acceptance_ids: [id],
      scope_kind: write ? 'TENANT_SCHOOL_RESOURCE' : 'TENANT_SCHOOL',
      authentication_class: 'USER',
      dependencies: [],
      data_class: 'INSTITUTION_REGISTRATION_RULE',
      effect_class: write ? 'ZERO_OR_ONE' : 'NONE',
      idempotency: write ? 'INTENT_ID' : 'NONE',
      gates: [
        'supabase-session',
        'tenant-school-predicate',
        'school-capability',
        'manifest-admission',
        ...(write ? ['intent-idempotency'] : []),
      ],
      audit_policy: write
        ? 'atomic-record-version-and-audit'
        : 'denial-audited-no-payload',
      signals: [DENIAL_SIGNAL],
      recovery_path: write ? 'repeat the same intent' : 'repeat the read',
      purpose: write
        ? 'draft or publish registration rules'
        : 'review registration rules',
      resource_scope: 'one policy family at the acting institution',
      duty_separation: 'only another named grant holder may publish',
      projection: write ? 'one immutable decision' : 'at most fifty decisions',
      effect_time_revalidation: ['RELATIONSHIP', 'PROFILE'],
      semantic_digest: `sem.v1:${id}`,
    };
  }),
  // J143/J144/J190: school review only, pending registration, no release list.
  ...(['sources', 'history', 'publish'] as const).map(
    (action): CatalogueEntry => {
      const write = action === 'publish';
      const id = `lms.governance.record.${action}`;
      return {
        catalogue_operation_id: id,
        operation_class: 'BUSINESS_HTTP',
        artifact_member: BACKEND_ARTIFACT_MEMBER,
        binding: `${write ? 'POST' : 'GET'} /api/v1/lms/governance/:family/${action === 'sources' ? 'sources' : 'versions'}`,
        client_versions: [],
        requirement_id: id,
        acceptance_ids: [id],
        scope_kind: write ? 'TENANT_SCHOOL_RESOURCE' : 'TENANT_SCHOOL',
        authentication_class: 'USER',
        dependencies: [],
        data_class: 'INSTITUTION_LMS_GOVERNANCE',
        effect_class: write ? 'ZERO_OR_ONE' : 'NONE',
        idempotency: write ? 'INTENT_ID' : 'NONE',
        gates: [
          'supabase-session',
          'tenant-school-predicate',
          'school-capability',
          'manifest-admission',
          ...(write ? ['intent-idempotency'] : []),
        ],
        audit_policy: write
          ? 'atomic-record-version-and-audit'
          : 'denial-audited-no-payload',
        signals: [DENIAL_SIGNAL],
        recovery_path: write ? 'repeat the same intent' : 'repeat the read',
        purpose: write
          ? 'record a school LMS review decision'
          : `read school LMS review ${action}`,
        resource_scope:
          'one governance family of one school in the verified tenant',
        duty_separation:
          'only another named grant holder may publish or withdraw',
        projection: write
          ? 'one immutable review'
          : 'at most fifty school records',
        effect_time_revalidation: ['RELATIONSHIP', 'PROFILE'],
        semantic_digest: `sem.v1:${id}`,
      };
    },
  ),
  // Feature 55 GR-06/07: pending only. No profile admits these bindings.
  ...(
    [
      ['evidence-holds', 'file.evidence_hold', 'PENDING-J163'],
      ['webhook-retention', 'ops.webhook_retention', 'PENDING-J198'],
      ['job-retention', 'ops.job_retention', 'PENDING-J202'],
    ] as const
  ).flatMap(([path, prefix, requirement_id]) =>
    ['manage', 'draft', 'publish', 'withdraw'].map((act): CatalogueEntry => {
      const school = path === 'evidence-holds';
      const write = act !== 'manage';
      const id = `${prefix}.${act}`;
      return {
        catalogue_operation_id: id,
        operation_class: 'BUSINESS_HTTP',
        artifact_member: BACKEND_ARTIFACT_MEMBER,
        binding: `${write ? 'POST' : 'GET'} /api/v1/governed/${path}${write ? '/' + act : ''}`,
        client_versions: [],
        requirement_id,
        acceptance_ids: ['AC1', 'AC2', 'AC-D'],
        deny_only: true,
        scope_kind: school ? 'TENANT_SCHOOL' : 'PUBLICATION',
        authentication_class: school ? 'USER' : 'CONTROL_PLANE',
        dependencies: [],
        data_class: school ? 'TENANT_RECORD' : 'CONTROL_PLANE',
        effect_class: write ? 'ZERO_OR_ONE' : 'NONE',
        idempotency: write ? 'INTENT_ID' : 'NONE',
        gates: ['supabase-session', 'governed-standing', 'manifest-admission'],
        audit_policy: write
          ? 'append-only-decision'
          : 'denial-audited-no-payload',
        signals: [DENIAL_SIGNAL],
        recovery_path: 'retry the same request; correct by a new version',
        purpose: `${act} ${path}`,
        resource_scope: school
          ? 'acting school of the tenant'
          : 'platform policy',
        duty_separation:
          'publisher differs from drafter; only drafter withdraws',
        projection: write ? 'draft reference' : 'bounded history and choices',
        effect_time_revalidation: ['RELATIONSHIP', 'PROFILE'],
        semantic_digest: `sem.v1:${id}`,
      };
    }),
  ),
  // Feature 96 FR-013: fragments/cohort-section-links.entries.ts, PENDING REGISTRATION.
  {
    operation_class: 'BUSINESS_HTTP',
    artifact_member: BACKEND_ARTIFACT_MEMBER,
    client_versions: [],
    requirement_id: 'BP-ENROLMENT-SECTION-LINK-001',
    acceptance_ids: ['BP-ENROLMENT-SECTION-LINK-AC-001'],
    scope_kind: 'TENANT_SCHOOL_RESOURCE',
    authentication_class: 'USER',
    dependencies: [],
    data_class: 'TENANT_ACADEMIC_RECORD',
    signals: [DENIAL_SIGNAL],
    effect_time_revalidation: ['ENTITLEMENT', 'RELATIONSHIP', 'PROFILE'],
    catalogue_operation_id: 'enrolment.cohort_section_link.draft',
    binding:
      'POST /api/v1/enrolment/schools/:organizationId/cohort-section-links',
    effect_class: 'ZERO_OR_ONE',
    gates: [
      'supabase-session',
      'school-capability',
      'tenant-school-predicate',
      'intent-idempotency',
      'manifest-admission',
    ],
    audit_policy: 'append-only-versioned-record',
    recovery_path: 'a repeated draft returns the same open draft',
    purpose: 'draft the link of one cohort version to one class section',
    resource_scope:
      'one draft link at the path school, covered by the caller school grant',
    duty_separation: 'the drafter never publishes the draft',
    projection: 'the declared link fields only',
    semantic_digest: 'sem.v1:enrolment.cohort_section_link.draft',
    idempotency: 'INTENT_ID',
  },
  {
    operation_class: 'BUSINESS_HTTP',
    artifact_member: BACKEND_ARTIFACT_MEMBER,
    client_versions: [],
    requirement_id: 'BP-ENROLMENT-SECTION-LINK-001',
    acceptance_ids: ['BP-ENROLMENT-SECTION-LINK-AC-001'],
    scope_kind: 'TENANT_SCHOOL_RESOURCE',
    authentication_class: 'USER',
    dependencies: [],
    data_class: 'TENANT_ACADEMIC_RECORD',
    signals: [DENIAL_SIGNAL],
    effect_time_revalidation: ['ENTITLEMENT', 'RELATIONSHIP', 'PROFILE'],
    catalogue_operation_id: 'enrolment.cohort_section_link.publish',
    binding:
      'POST /api/v1/enrolment/schools/:organizationId/cohort-section-links/:linkId/publication',
    effect_class: 'ZERO_OR_ONE',
    gates: [
      'supabase-session',
      'named-approver',
      'tenant-school-predicate',
      'intent-idempotency',
      'manifest-admission',
    ],
    audit_policy: 'append-only-versioned-record',
    recovery_path:
      'a repeated publication is refused; the list shows the published link',
    purpose: 'publish a drafted cohort-to-section link',
    resource_scope: 'one link (path id) of the path school',
    duty_separation:
      'only the person the school named for cohort_section_link, never the drafter',
    projection: 'the declared link fields only',
    semantic_digest: 'sem.v1:enrolment.cohort_section_link.publish',
    idempotency: 'INTENT_ID',
  },
  {
    operation_class: 'BUSINESS_HTTP',
    artifact_member: BACKEND_ARTIFACT_MEMBER,
    client_versions: [],
    requirement_id: 'BP-ENROLMENT-SECTION-LINK-001',
    acceptance_ids: ['BP-ENROLMENT-SECTION-LINK-AC-001'],
    scope_kind: 'TENANT_SCHOOL_RESOURCE',
    authentication_class: 'USER',
    dependencies: [],
    data_class: 'TENANT_ACADEMIC_RECORD',
    signals: [DENIAL_SIGNAL],
    effect_time_revalidation: ['ENTITLEMENT', 'RELATIONSHIP', 'PROFILE'],
    catalogue_operation_id: 'enrolment.cohort_section_link.list',
    binding:
      'GET /api/v1/enrolment/schools/:organizationId/cohort-section-links',
    effect_class: 'NONE',
    gates: [
      'supabase-session',
      'school-capability-or-named-approver',
      'read-only',
      'tenant-school-predicate',
      'manifest-admission',
    ],
    audit_policy: 'denial-audited-no-payload',
    recovery_path: 'stateless read; no effect to replay',
    purpose: 'list the cohort-to-section links of one school',
    resource_scope: 'the links of the path school of the session tenant',
    duty_separation:
      'a holder of the enrolment capability or the named approver',
    projection: 'the declared link page fields only',
    semantic_digest: 'sem.v1:enrolment.cohort_section_link.list',
    idempotency: 'NONE',
  },
  {
    operation_class: 'BUSINESS_HTTP',
    artifact_member: BACKEND_ARTIFACT_MEMBER,
    client_versions: [],
    requirement_id: 'BP-ENROLMENT-SECTION-LINK-001',
    acceptance_ids: ['BP-ENROLMENT-SECTION-LINK-AC-001'],
    scope_kind: 'TENANT_SCHOOL_RESOURCE',
    authentication_class: 'USER',
    dependencies: [],
    data_class: 'TENANT_ACADEMIC_RECORD',
    signals: [DENIAL_SIGNAL],
    effect_time_revalidation: ['ENTITLEMENT', 'RELATIONSHIP', 'PROFILE'],
    catalogue_operation_id: 'enrolment.cohort_section_link.section_options',
    binding:
      'GET /api/v1/enrolment/schools/:organizationId/cohort-section-links/section-options',
    effect_class: 'NONE',
    idempotency: 'NONE',
    gates: [
      'supabase-session',
      'school-capability',
      'read-only',
      'tenant-school-predicate',
      'manifest-admission',
    ],
    audit_policy: 'denial-audited-no-payload',
    recovery_path: 'stateless read; no effect to replay',
    purpose: 'list the sections of one school a cohort version may link to',
    resource_scope:
      'the sections of the path school in the cohort version academic year',
    duty_separation: 'a holder of the enrolment capability',
    projection: 'section id, section name and class name only',
    semantic_digest: 'sem.v1:enrolment.cohort_section_link.section_options',
  },
  // Feature 06 FR-014: listed, admitted by no manifest (boarding family).
  {
    catalogue_operation_id: 'boarding.diet_limit.declare',
    operation_class: 'BUSINESS_HTTP',
    artifact_member: BACKEND_ARTIFACT_MEMBER,
    binding: 'POST /api/v1/boarding/diet-limits',
    client_versions: [],
    requirement_id: 'BP-BOARDING-CUSTODY-001',
    acceptance_ids: ['BP-BOARDING-CUSTODY-AC-001'],
    scope_kind: 'TENANT_SCHOOL_RESOURCE',
    authentication_class: 'USER',
    dependencies: [],
    data_class: 'TENANT_LEARNER_RECORD',
    effect_class: 'ZERO_OR_ONE',
    idempotency: 'INTENT_ID',
    gates: [
      'supabase-session',
      'current-relationship-resource-purpose',
      'manifest-admission',
      'intent-idempotency',
    ],
    audit_policy: 'state-change-audited-without-limit-text',
    signals: [DENIAL_SIGNAL],
    recovery_path:
      'replay the same intent_id; a wrong declaration is withdrawn, never deleted',
    purpose: 'record one diet limit a guardian declares for their learner',
    resource_scope:
      'the caller guardian link to one live learner, at the learner current school',
    duty_separation: 'guardian only; a role name grants nothing',
    projection: 'the declaration, without guardian or principal ids',
    effect_time_revalidation: ['ENTITLEMENT', 'RELATIONSHIP', 'PROFILE'],
    semantic_digest: 'sem.v1:boarding.diet_limit.declare',
  },
  // Feature 06 FR-014: listed, admitted by no manifest (boarding family).
  {
    catalogue_operation_id: 'boarding.diet_limit.list',
    operation_class: 'BUSINESS_HTTP',
    artifact_member: BACKEND_ARTIFACT_MEMBER,
    binding: 'GET /api/v1/boarding/diet-limits',
    client_versions: [],
    requirement_id: 'BP-BOARDING-CUSTODY-001',
    acceptance_ids: ['BP-BOARDING-CUSTODY-AC-001'],
    scope_kind: 'TENANT_SCHOOL_RESOURCE',
    authentication_class: 'USER',
    dependencies: [],
    data_class: 'TENANT_LEARNER_RECORD',
    effect_class: 'NONE',
    idempotency: 'NONE',
    gates: [
      'supabase-session',
      'current-relationship-resource-purpose',
      'manifest-admission',
    ],
    audit_policy: 'denial-audited-no-payload',
    signals: [DENIAL_SIGNAL],
    recovery_path: 'repeat the read',
    purpose: 'let a guardian see the diet limits declared for their learner',
    resource_scope:
      'the caller guardian link to one live learner, at the learner current school',
    duty_separation: 'guardian only; a role name grants nothing',
    projection:
      'keyset page of declarations, without guardian or principal ids',
    effect_time_revalidation: ['ENTITLEMENT', 'RELATIONSHIP', 'PROFILE'],
    semantic_digest: 'sem.v1:boarding.diet_limit.list',
  },
  // Feature 06 FR-014: listed, admitted by no manifest (boarding family).
  {
    catalogue_operation_id: 'boarding.diet_limit.withdraw',
    operation_class: 'BUSINESS_HTTP',
    artifact_member: BACKEND_ARTIFACT_MEMBER,
    binding: 'POST /api/v1/boarding/diet-limits/:id/withdraw',
    client_versions: [],
    requirement_id: 'BP-BOARDING-CUSTODY-001',
    acceptance_ids: ['BP-BOARDING-CUSTODY-AC-001'],
    scope_kind: 'TENANT_SCHOOL_RESOURCE',
    authentication_class: 'USER',
    dependencies: [],
    data_class: 'TENANT_LEARNER_RECORD',
    effect_class: 'ZERO_OR_ONE',
    idempotency: 'INTENT_ID',
    gates: [
      'supabase-session',
      'current-relationship-resource-purpose',
      'manifest-admission',
      'intent-idempotency',
    ],
    audit_policy: 'state-change-audited-without-limit-text',
    signals: [DENIAL_SIGNAL],
    recovery_path:
      'replay the same intent_id; declare again to restore the limit',
    purpose: 'withdraw one declared diet limit, keeping the row',
    resource_scope:
      'the caller guardian link to one live learner, at the learner current school',
    duty_separation:
      'the declarer, or another current guardian once the declarer is no longer one',
    projection: 'the withdrawn declaration only',
    effect_time_revalidation: ['ENTITLEMENT', 'RELATIONSHIP', 'PROFILE'],
    semantic_digest: 'sem.v1:boarding.diet_limit.withdraw',
  },
  ...WAVE_A2_CATALOGUE_ENTRIES,
  // Literal copy of fragments/j160-authority-data.entries.ts (the build check
  // refuses a runtime import; its spec compares row for row).
  {
    catalogue_operation_id: 'tvet.regulator_authority_draft.create',
    operation_class: 'BUSINESS_HTTP',
    artifact_member: 'backend',
    binding: 'POST /api/v1/tvet/regulators/:id/authority-drafts',
    client_versions: [],
    requirement_id: 'BP-TVET-AUTHORITY-DATA-001',
    acceptance_ids: ['BP-TVET-AUTHORITY-DATA-AC-001'],
    scope_kind: 'TENANT_SCHOOL_RESOURCE',
    authentication_class: 'USER',
    dependencies: [],
    data_class: 'TENANT_RECORD',
    effect_class: 'ZERO_OR_ONE',
    idempotency: 'INTENT_ID',
    gates: ['supabase-session', 'intent-idempotency', 'manifest-admission'],
    audit_policy: 'mutation-and-denial-audited',
    signals: ['operation_gate_denied_total'],
    recovery_path: 'repeat the same intent; a correction is a new draft',
    purpose: 'draft a regulator authority version for a second person',
    resource_scope: 'caller tenant and leaf school',
    duty_separation: 'the drafter of a version never publishes it',
    projection: 'the stored record only',
    effect_time_revalidation: ['RELATIONSHIP', 'PROFILE'],
    semantic_digest: 'sem.v1:tvet.regulator_authority_draft.create',
    deny_only: true,
  },
  {
    catalogue_operation_id: 'tvet.accreditor_vocabulary_draft.create',
    operation_class: 'BUSINESS_HTTP',
    artifact_member: 'backend',
    binding: 'POST /api/v1/tvet/accreditors/:id/vocabulary-drafts',
    client_versions: [],
    requirement_id: 'BP-TVET-AUTHORITY-DATA-001',
    acceptance_ids: ['BP-TVET-AUTHORITY-DATA-AC-001'],
    scope_kind: 'TENANT_SCHOOL_RESOURCE',
    authentication_class: 'USER',
    dependencies: [],
    data_class: 'TENANT_RECORD',
    effect_class: 'ZERO_OR_ONE',
    idempotency: 'INTENT_ID',
    gates: ['supabase-session', 'intent-idempotency', 'manifest-admission'],
    audit_policy: 'mutation-and-denial-audited',
    signals: ['operation_gate_denied_total'],
    recovery_path: 'repeat the same intent; a correction is a new draft',
    purpose: 'draft an accreditor vocabulary version for a second person',
    resource_scope: 'caller tenant and leaf school',
    duty_separation: 'the drafter of a version never publishes it',
    projection: 'the stored record only',
    effect_time_revalidation: ['RELATIONSHIP', 'PROFILE'],
    semantic_digest: 'sem.v1:tvet.accreditor_vocabulary_draft.create',
    deny_only: true,
  },
  {
    catalogue_operation_id: 'tvet.certification_rule_draft.create',
    operation_class: 'BUSINESS_HTTP',
    artifact_member: 'backend',
    binding: 'POST /api/v1/tvet/programmes/:id/certification-rule-drafts',
    client_versions: [],
    requirement_id: 'BP-TVET-AUTHORITY-DATA-001',
    acceptance_ids: ['BP-TVET-AUTHORITY-DATA-AC-001'],
    scope_kind: 'TENANT_SCHOOL_RESOURCE',
    authentication_class: 'USER',
    dependencies: [],
    data_class: 'TENANT_RECORD',
    effect_class: 'ZERO_OR_ONE',
    idempotency: 'INTENT_ID',
    gates: ['supabase-session', 'intent-idempotency', 'manifest-admission'],
    audit_policy: 'mutation-and-denial-audited',
    signals: ['operation_gate_denied_total'],
    recovery_path: 'repeat the same intent; a correction is a new draft',
    purpose: 'draft a certification rule version for a second person',
    resource_scope: 'caller tenant and leaf school',
    duty_separation: 'the drafter of a version never publishes it',
    projection: 'the stored record only',
    effect_time_revalidation: ['RELATIONSHIP', 'PROFILE'],
    semantic_digest: 'sem.v1:tvet.certification_rule_draft.create',
    deny_only: true,
  },
  {
    catalogue_operation_id: 'tvet.regulator_authority_draft.publish',
    operation_class: 'BUSINESS_HTTP',
    artifact_member: 'backend',
    binding:
      'POST /api/v1/tvet/regulator-authority-drafts/:draftId/publications',
    client_versions: [],
    requirement_id: 'BP-TVET-AUTHORITY-DATA-001',
    acceptance_ids: ['BP-TVET-AUTHORITY-DATA-AC-001'],
    scope_kind: 'TENANT_SCHOOL_RESOURCE',
    authentication_class: 'USER',
    dependencies: [],
    data_class: 'TENANT_RECORD',
    effect_class: 'ZERO_OR_ONE',
    idempotency: 'INTENT_ID',
    gates: ['supabase-session', 'intent-idempotency', 'manifest-admission'],
    audit_policy: 'mutation-and-denial-audited',
    signals: ['operation_gate_denied_total'],
    recovery_path: 'repeat the same intent; a correction is a new draft',
    purpose: 'publish a regulator authority version another person drafted',
    resource_scope: 'caller tenant and leaf school',
    duty_separation: 'the drafter of a version never publishes it',
    projection: 'the stored record only',
    effect_time_revalidation: ['RELATIONSHIP', 'PROFILE'],
    semantic_digest: 'sem.v1:tvet.regulator_authority_draft.publish',
    deny_only: true,
  },
  {
    catalogue_operation_id: 'tvet.regulator_authority_draft.end',
    operation_class: 'BUSINESS_HTTP',
    artifact_member: 'backend',
    binding: 'POST /api/v1/tvet/regulator-authority-drafts/:draftId/endings',
    client_versions: [],
    requirement_id: 'BP-TVET-AUTHORITY-DATA-001',
    acceptance_ids: ['BP-TVET-AUTHORITY-DATA-AC-001'],
    scope_kind: 'TENANT_SCHOOL_RESOURCE',
    authentication_class: 'USER',
    dependencies: [],
    data_class: 'TENANT_RECORD',
    effect_class: 'ZERO_OR_ONE',
    idempotency: 'INTENT_ID',
    gates: ['supabase-session', 'intent-idempotency', 'manifest-admission'],
    audit_policy: 'mutation-and-denial-audited',
    signals: ['operation_gate_denied_total'],
    recovery_path: 'repeat the same intent; a correction is a new draft',
    purpose:
      'reject or withdraw an unpublished regulator authority draft with a reason',
    resource_scope: 'caller tenant and leaf school',
    duty_separation: 'the drafter of a version never publishes it',
    projection: 'the stored record only',
    effect_time_revalidation: ['RELATIONSHIP', 'PROFILE'],
    semantic_digest: 'sem.v1:tvet.regulator_authority_draft.end',
    deny_only: true,
  },
  {
    catalogue_operation_id: 'tvet.accreditor_vocabulary_draft.publish',
    operation_class: 'BUSINESS_HTTP',
    artifact_member: 'backend',
    binding:
      'POST /api/v1/tvet/accreditor-vocabulary-drafts/:draftId/publications',
    client_versions: [],
    requirement_id: 'BP-TVET-AUTHORITY-DATA-001',
    acceptance_ids: ['BP-TVET-AUTHORITY-DATA-AC-001'],
    scope_kind: 'TENANT_SCHOOL_RESOURCE',
    authentication_class: 'USER',
    dependencies: [],
    data_class: 'TENANT_RECORD',
    effect_class: 'ZERO_OR_ONE',
    idempotency: 'INTENT_ID',
    gates: ['supabase-session', 'intent-idempotency', 'manifest-admission'],
    audit_policy: 'mutation-and-denial-audited',
    signals: ['operation_gate_denied_total'],
    recovery_path: 'repeat the same intent; a correction is a new draft',
    purpose: 'publish a accreditor vocabulary version another person drafted',
    resource_scope: 'caller tenant and leaf school',
    duty_separation: 'the drafter of a version never publishes it',
    projection: 'the stored record only',
    effect_time_revalidation: ['RELATIONSHIP', 'PROFILE'],
    semantic_digest: 'sem.v1:tvet.accreditor_vocabulary_draft.publish',
    deny_only: true,
  },
  {
    catalogue_operation_id: 'tvet.accreditor_vocabulary_draft.end',
    operation_class: 'BUSINESS_HTTP',
    artifact_member: 'backend',
    binding: 'POST /api/v1/tvet/accreditor-vocabulary-drafts/:draftId/endings',
    client_versions: [],
    requirement_id: 'BP-TVET-AUTHORITY-DATA-001',
    acceptance_ids: ['BP-TVET-AUTHORITY-DATA-AC-001'],
    scope_kind: 'TENANT_SCHOOL_RESOURCE',
    authentication_class: 'USER',
    dependencies: [],
    data_class: 'TENANT_RECORD',
    effect_class: 'ZERO_OR_ONE',
    idempotency: 'INTENT_ID',
    gates: ['supabase-session', 'intent-idempotency', 'manifest-admission'],
    audit_policy: 'mutation-and-denial-audited',
    signals: ['operation_gate_denied_total'],
    recovery_path: 'repeat the same intent; a correction is a new draft',
    purpose:
      'reject or withdraw an unpublished accreditor vocabulary draft with a reason',
    resource_scope: 'caller tenant and leaf school',
    duty_separation: 'the drafter of a version never publishes it',
    projection: 'the stored record only',
    effect_time_revalidation: ['RELATIONSHIP', 'PROFILE'],
    semantic_digest: 'sem.v1:tvet.accreditor_vocabulary_draft.end',
    deny_only: true,
  },
  {
    catalogue_operation_id: 'tvet.certification_rule_draft.publish',
    operation_class: 'BUSINESS_HTTP',
    artifact_member: 'backend',
    binding:
      'POST /api/v1/tvet/certification-rule-drafts/:draftId/publications',
    client_versions: [],
    requirement_id: 'BP-TVET-AUTHORITY-DATA-001',
    acceptance_ids: ['BP-TVET-AUTHORITY-DATA-AC-001'],
    scope_kind: 'TENANT_SCHOOL_RESOURCE',
    authentication_class: 'USER',
    dependencies: [],
    data_class: 'TENANT_RECORD',
    effect_class: 'ZERO_OR_ONE',
    idempotency: 'INTENT_ID',
    gates: ['supabase-session', 'intent-idempotency', 'manifest-admission'],
    audit_policy: 'mutation-and-denial-audited',
    signals: ['operation_gate_denied_total'],
    recovery_path: 'repeat the same intent; a correction is a new draft',
    purpose: 'publish a certification rule version another person drafted',
    resource_scope: 'caller tenant and leaf school',
    duty_separation: 'the drafter of a version never publishes it',
    projection: 'the stored record only',
    effect_time_revalidation: ['RELATIONSHIP', 'PROFILE'],
    semantic_digest: 'sem.v1:tvet.certification_rule_draft.publish',
    deny_only: true,
  },
  {
    catalogue_operation_id: 'tvet.certification_rule_draft.end',
    operation_class: 'BUSINESS_HTTP',
    artifact_member: 'backend',
    binding: 'POST /api/v1/tvet/certification-rule-drafts/:draftId/endings',
    client_versions: [],
    requirement_id: 'BP-TVET-AUTHORITY-DATA-001',
    acceptance_ids: ['BP-TVET-AUTHORITY-DATA-AC-001'],
    scope_kind: 'TENANT_SCHOOL_RESOURCE',
    authentication_class: 'USER',
    dependencies: [],
    data_class: 'TENANT_RECORD',
    effect_class: 'ZERO_OR_ONE',
    idempotency: 'INTENT_ID',
    gates: ['supabase-session', 'intent-idempotency', 'manifest-admission'],
    audit_policy: 'mutation-and-denial-audited',
    signals: ['operation_gate_denied_total'],
    recovery_path: 'repeat the same intent; a correction is a new draft',
    purpose:
      'reject or withdraw an unpublished certification rule draft with a reason',
    resource_scope: 'caller tenant and leaf school',
    duty_separation: 'the drafter of a version never publishes it',
    projection: 'the stored record only',
    effect_time_revalidation: ['RELATIONSHIP', 'PROFILE'],
    semantic_digest: 'sem.v1:tvet.certification_rule_draft.end',
    deny_only: true,
  },
  {
    catalogue_operation_id: 'tvet.regulator_authority_draft.list',
    operation_class: 'BUSINESS_HTTP',
    artifact_member: 'backend',
    binding: 'GET /api/v1/tvet/regulator-authority-drafts',
    client_versions: [],
    requirement_id: 'BP-TVET-AUTHORITY-DATA-001',
    acceptance_ids: ['BP-TVET-AUTHORITY-DATA-AC-001'],
    scope_kind: 'TENANT_SCHOOL',
    authentication_class: 'USER',
    dependencies: [],
    data_class: 'TENANT_RECORD',
    effect_class: 'NONE',
    idempotency: 'NONE',
    gates: ['supabase-session', 'manifest-admission'],
    audit_policy: 'denial-audited-no-payload',
    signals: ['operation_gate_denied_total'],
    recovery_path: 'repeat the read',
    purpose: 'list waiting regulator authority drafts of one school',
    resource_scope: 'caller tenant and leaf school',
    duty_separation: 'school-scoped read',
    projection: 'at most 100 rows',
    effect_time_revalidation: ['RELATIONSHIP', 'PROFILE'],
    semantic_digest: 'sem.v1:tvet.regulator_authority_draft.list',
    deny_only: true,
  },
  {
    catalogue_operation_id: 'tvet.accreditor_vocabulary_draft.list',
    operation_class: 'BUSINESS_HTTP',
    artifact_member: 'backend',
    binding: 'GET /api/v1/tvet/accreditor-vocabulary-drafts',
    client_versions: [],
    requirement_id: 'BP-TVET-AUTHORITY-DATA-001',
    acceptance_ids: ['BP-TVET-AUTHORITY-DATA-AC-001'],
    scope_kind: 'TENANT_SCHOOL',
    authentication_class: 'USER',
    dependencies: [],
    data_class: 'TENANT_RECORD',
    effect_class: 'NONE',
    idempotency: 'NONE',
    gates: ['supabase-session', 'manifest-admission'],
    audit_policy: 'denial-audited-no-payload',
    signals: ['operation_gate_denied_total'],
    recovery_path: 'repeat the read',
    purpose: 'list waiting accreditor vocabulary drafts of one school',
    resource_scope: 'caller tenant and leaf school',
    duty_separation: 'school-scoped read',
    projection: 'at most 100 rows',
    effect_time_revalidation: ['RELATIONSHIP', 'PROFILE'],
    semantic_digest: 'sem.v1:tvet.accreditor_vocabulary_draft.list',
    deny_only: true,
  },
  {
    catalogue_operation_id: 'tvet.certification_rule_draft.list',
    operation_class: 'BUSINESS_HTTP',
    artifact_member: 'backend',
    binding: 'GET /api/v1/tvet/certification-rule-drafts',
    client_versions: [],
    requirement_id: 'BP-TVET-AUTHORITY-DATA-001',
    acceptance_ids: ['BP-TVET-AUTHORITY-DATA-AC-001'],
    scope_kind: 'TENANT_SCHOOL',
    authentication_class: 'USER',
    dependencies: [],
    data_class: 'TENANT_RECORD',
    effect_class: 'NONE',
    idempotency: 'NONE',
    gates: ['supabase-session', 'manifest-admission'],
    audit_policy: 'denial-audited-no-payload',
    signals: ['operation_gate_denied_total'],
    recovery_path: 'repeat the read',
    purpose: 'list waiting certification rule drafts of one school',
    resource_scope: 'caller tenant and leaf school',
    duty_separation: 'school-scoped read',
    projection: 'at most 100 rows',
    effect_time_revalidation: ['RELATIONSHIP', 'PROFILE'],
    semantic_digest: 'sem.v1:tvet.certification_rule_draft.list',
    deny_only: true,
  },
  {
    catalogue_operation_id: 'tvet.certification_rule_programme.list',
    operation_class: 'BUSINESS_HTTP',
    artifact_member: 'backend',
    binding: 'GET /api/v1/tvet/certification-rule-programmes',
    client_versions: [],
    requirement_id: 'BP-TVET-AUTHORITY-DATA-001',
    acceptance_ids: ['BP-TVET-AUTHORITY-DATA-AC-001'],
    scope_kind: 'TENANT_SCHOOL',
    authentication_class: 'USER',
    dependencies: [],
    data_class: 'TENANT_RECORD',
    effect_class: 'NONE',
    idempotency: 'NONE',
    gates: ['supabase-session', 'manifest-admission'],
    audit_policy: 'denial-audited-no-payload',
    signals: ['operation_gate_denied_total'],
    recovery_path: 'repeat the read',
    purpose:
      'list the programmes of one school to pick for a certification rule',
    resource_scope: 'caller tenant and leaf school',
    duty_separation: 'school-scoped read',
    projection: 'at most 100 rows',
    effect_time_revalidation: ['RELATIONSHIP', 'PROFILE'],
    semantic_digest: 'sem.v1:tvet.certification_rule_programme.list',
    deny_only: true,
  },
  {
    catalogue_operation_id: 'tvet.regulator_authority_version.list',
    operation_class: 'BUSINESS_HTTP',
    artifact_member: 'backend',
    binding: 'GET /api/v1/tvet/regulator-authority-versions',
    client_versions: [],
    requirement_id: 'BP-TVET-AUTHORITY-DATA-001',
    acceptance_ids: ['BP-TVET-AUTHORITY-DATA-AC-001'],
    scope_kind: 'TENANT_SCHOOL',
    authentication_class: 'USER',
    dependencies: [],
    data_class: 'TENANT_RECORD',
    effect_class: 'NONE',
    idempotency: 'NONE',
    gates: ['supabase-session', 'manifest-admission'],
    audit_policy: 'denial-audited-no-payload',
    signals: ['operation_gate_denied_total'],
    recovery_path: 'repeat the read',
    purpose: 'list published regulator authority versions of one school',
    resource_scope: 'caller tenant and leaf school',
    duty_separation: 'school-scoped read',
    projection: 'at most 100 rows',
    effect_time_revalidation: ['RELATIONSHIP', 'PROFILE'],
    semantic_digest: 'sem.v1:tvet.regulator_authority_version.list',
    deny_only: true,
  },
  {
    catalogue_operation_id: 'tvet.accreditor_vocabulary_version.list',
    operation_class: 'BUSINESS_HTTP',
    artifact_member: 'backend',
    binding: 'GET /api/v1/tvet/accreditor-vocabulary-versions',
    client_versions: [],
    requirement_id: 'BP-TVET-AUTHORITY-DATA-001',
    acceptance_ids: ['BP-TVET-AUTHORITY-DATA-AC-001'],
    scope_kind: 'TENANT_SCHOOL',
    authentication_class: 'USER',
    dependencies: [],
    data_class: 'TENANT_RECORD',
    effect_class: 'NONE',
    idempotency: 'NONE',
    gates: ['supabase-session', 'manifest-admission'],
    audit_policy: 'denial-audited-no-payload',
    signals: ['operation_gate_denied_total'],
    recovery_path: 'repeat the read',
    purpose: 'list published accreditor vocabulary versions of one school',
    resource_scope: 'caller tenant and leaf school',
    duty_separation: 'school-scoped read',
    projection: 'at most 100 rows',
    effect_time_revalidation: ['RELATIONSHIP', 'PROFILE'],
    semantic_digest: 'sem.v1:tvet.accreditor_vocabulary_version.list',
    deny_only: true,
  },
  {
    catalogue_operation_id: 'tvet.certification_rule_version.list',
    operation_class: 'BUSINESS_HTTP',
    artifact_member: 'backend',
    binding: 'GET /api/v1/tvet/programmes/:id/certification-rule-versions',
    client_versions: [],
    requirement_id: 'BP-TVET-AUTHORITY-DATA-001',
    acceptance_ids: ['BP-TVET-AUTHORITY-DATA-AC-001'],
    scope_kind: 'TENANT_SCHOOL_RESOURCE',
    authentication_class: 'USER',
    dependencies: [],
    data_class: 'TENANT_RECORD',
    effect_class: 'NONE',
    idempotency: 'NONE',
    gates: ['supabase-session', 'manifest-admission'],
    audit_policy: 'denial-audited-no-payload',
    signals: ['operation_gate_denied_total'],
    recovery_path: 'repeat the read',
    purpose: 'list certification rule versions of one programme',
    resource_scope: 'caller tenant and leaf school',
    duty_separation: 'school-scoped read',
    projection: 'at most 100 rows',
    effect_time_revalidation: ['RELATIONSHIP', 'PROFILE'],
    semantic_digest: 'sem.v1:tvet.certification_rule_version.list',
    deny_only: true,
  },
  {
    catalogue_operation_id: 'university.curriculum_rule_version.list',
    operation_class: 'BUSINESS_HTTP',
    artifact_member: 'backend',
    binding: 'GET /api/v1/university/programmes/:id/curriculum-rule-versions',
    client_versions: [],
    requirement_id: 'BP-CURRICULUM-RULE-READ-001',
    acceptance_ids: ['BP-CURRICULUM-RULE-READ-AC-001'],
    scope_kind: 'TENANT_SCHOOL_RESOURCE',
    authentication_class: 'USER',
    dependencies: [],
    data_class: 'TENANT_RECORD',
    effect_class: 'NONE',
    idempotency: 'NONE',
    gates: ['supabase-session', 'manifest-admission'],
    audit_policy: 'denial-audited-no-payload',
    signals: ['operation_gate_denied_total'],
    recovery_path: 'repeat the read',
    purpose: 'list curriculum rule versions of one programme',
    resource_scope: 'caller tenant and leaf school',
    duty_separation: 'school-scoped read',
    projection: 'at most 100 rows',
    effect_time_revalidation: ['RELATIONSHIP', 'PROFILE'],
    semantic_digest: 'sem.v1:university.curriculum_rule_version.list',
    deny_only: true,
  },
  // Feature 60 FR-023: classed so the route is known; no list admits it.
  {
    catalogue_operation_id: 'conduct.safety_assignment.list',
    binding:
      'GET /api/v1/disciplinary/conduct/schools/:organizationId/safety-assignments',
    operation_class: 'BUSINESS_HTTP',
    artifact_member: 'backend',
    client_versions: [],
    requirement_id: 'BP-CONDUCT-SAFETY-ASSIGNMENT-READ-001',
    acceptance_ids: ['BP-CONDUCT-SAFETY-ASSIGNMENT-READ-001-AC-001'],
    scope_kind: 'TENANT_SCHOOL',
    authentication_class: 'USER',
    dependencies: [],
    data_class: 'TENANT_RECORD',
    effect_class: 'NONE',
    idempotency: 'NONE',
    gates: [
      'supabase-session',
      'tenant-school-predicate',
      'school-named-approver',
      'manifest-admission',
    ],
    audit_policy: 'denial-audited-no-payload',
    signals: ['operation_gate_denied_total'],
    recovery_path: 'repeat the read',
    purpose: 'list the safety and retention assignments of one school',
    resource_scope:
      'the tenant of the verified principal and one school leaf of it',
    duty_separation: 'the school-named safety appointer of that school only',
    projection: 'at most 100 assignments with their grant and revocation times',
    effect_time_revalidation: ['RELATIONSHIP', 'PROFILE'],
    semantic_digest: 'sem.v1:conduct.safety_assignment.list',
  },
  {
    catalogue_operation_id: 'conduct.purpose_grant.list',
    binding:
      'GET /api/v1/disciplinary/conduct/schools/:organizationId/purpose-grants',
    operation_class: 'BUSINESS_HTTP',
    artifact_member: 'backend',
    client_versions: [],
    requirement_id: 'BP-CONDUCT-PURPOSE-GRANT-READ-001',
    acceptance_ids: ['BP-CONDUCT-PURPOSE-GRANT-READ-001-AC-001'],
    scope_kind: 'TENANT_SCHOOL',
    authentication_class: 'USER',
    dependencies: [],
    data_class: 'TENANT_RECORD',
    effect_class: 'NONE',
    idempotency: 'NONE',
    gates: [
      'supabase-session',
      'tenant-school-predicate',
      'school-named-approver',
      'manifest-admission',
    ],
    audit_policy: 'denial-audited-no-payload',
    signals: ['operation_gate_denied_total'],
    recovery_path: 'repeat the read',
    purpose: 'list the conduct purpose grants of one school',
    resource_scope:
      'the tenant of the verified principal and one school leaf of it',
    duty_separation:
      'the school-named purpose grant approver of that school only',
    projection: 'at most 100 grants with holder name, expiry and withdrawal',
    effect_time_revalidation: ['RELATIONSHIP', 'PROFILE'],
    semantic_digest: 'sem.v1:conduct.purpose_grant.list',
  },
  {
    catalogue_operation_id: 'conduct.authority_candidate.list',
    binding:
      'GET /api/v1/disciplinary/conduct/schools/:organizationId/authority-candidates',
    operation_class: 'BUSINESS_HTTP',
    artifact_member: 'backend',
    client_versions: [],
    requirement_id: 'BP-CONDUCT-AUTHORITY-CANDIDATE-READ-001',
    acceptance_ids: ['BP-CONDUCT-AUTHORITY-CANDIDATE-READ-001-AC-001'],
    scope_kind: 'TENANT_SCHOOL',
    authentication_class: 'USER',
    dependencies: [],
    data_class: 'TENANT_RECORD',
    effect_class: 'NONE',
    idempotency: 'NONE',
    gates: [
      'supabase-session',
      'tenant-school-predicate',
      'school-named-approver',
      'manifest-admission',
    ],
    audit_policy: 'denial-audited-no-payload',
    signals: ['operation_gate_denied_total'],
    recovery_path: 'repeat the read',
    purpose: 'list the staff a named conduct approver may choose',
    resource_scope:
      'the tenant of the verified principal and one school leaf of it',
    duty_separation: 'a school-named conduct approver of that school only',
    projection: 'at most 100 staff ids and names',
    effect_time_revalidation: ['RELATIONSHIP', 'PROFILE'],
    semantic_digest: 'sem.v1:conduct.authority_candidate.list',
  },
  // Feature 60 FR-026: classed so the routes are known; no list admits them.
  {
    catalogue_operation_id: 'conduct.purpose_grant.issue',
    binding: 'POST /api/v1/disciplinary/conduct/purpose-grants',
    operation_class: 'BUSINESS_HTTP',
    artifact_member: 'backend',
    client_versions: [],
    requirement_id: 'BP-CONDUCT-PURPOSE-GRANT-ISSUE-001',
    acceptance_ids: ['BP-CONDUCT-PURPOSE-GRANT-ISSUE-001-AC-001'],
    scope_kind: 'TENANT_SCHOOL',
    authentication_class: 'USER',
    dependencies: [],
    data_class: 'TENANT_RECORD',
    effect_class: 'ZERO_OR_ONE',
    idempotency: 'INTENT_ID',
    gates: [
      'supabase-session',
      'tenant-school-predicate',
      'school-named-approver',
      'intent-idempotency',
      'manifest-admission',
    ],
    audit_policy: 'success-audited-denial-logged-no-payload',
    signals: ['operation_gate_denied_total'],
    recovery_path:
      'replay the same intent and body; correct with the opposite step',
    purpose: 'give one person one conduct partition until a stated expiry',
    resource_scope: 'the session tenant and one active school leaf of it',
    duty_separation:
      'only a school-named conduct.purpose_grants approver; never on themselves',
    projection: 'grant id and version only',
    effect_time_revalidation: ['ENTITLEMENT', 'RELATIONSHIP', 'PROFILE'],
    semantic_digest: 'sem.v1:conduct.purpose_grant.issue',
  },
  {
    catalogue_operation_id: 'conduct.purpose_grant.renew',
    binding: 'POST /api/v1/disciplinary/conduct/purpose-grants/:id/renewals',
    operation_class: 'BUSINESS_HTTP',
    artifact_member: 'backend',
    client_versions: [],
    requirement_id: 'BP-CONDUCT-PURPOSE-GRANT-RENEW-001',
    acceptance_ids: ['BP-CONDUCT-PURPOSE-GRANT-RENEW-001-AC-001'],
    scope_kind: 'TENANT_SCHOOL',
    authentication_class: 'USER',
    dependencies: [],
    data_class: 'TENANT_RECORD',
    effect_class: 'ZERO_OR_ONE',
    idempotency: 'INTENT_ID',
    gates: [
      'supabase-session',
      'tenant-school-predicate',
      'school-named-approver',
      'intent-idempotency',
      'manifest-admission',
    ],
    audit_policy: 'success-audited-denial-logged-no-payload',
    signals: ['operation_gate_denied_total'],
    recovery_path:
      'replay the same intent and body; correct with the opposite step',
    purpose: 'continue one conduct partition grant to a later expiry',
    resource_scope: 'the session tenant and one active school leaf of it',
    duty_separation:
      'only a school-named conduct.purpose_grants approver; never on themselves',
    projection: 'successor grant id and version only',
    effect_time_revalidation: ['ENTITLEMENT', 'RELATIONSHIP', 'PROFILE'],
    semantic_digest: 'sem.v1:conduct.purpose_grant.renew',
  },
  {
    catalogue_operation_id: 'conduct.purpose_grant.withdraw',
    binding: 'POST /api/v1/disciplinary/conduct/purpose-grants/:id/withdrawals',
    operation_class: 'BUSINESS_HTTP',
    artifact_member: 'backend',
    client_versions: [],
    requirement_id: 'BP-CONDUCT-PURPOSE-GRANT-WITHDRAW-001',
    acceptance_ids: ['BP-CONDUCT-PURPOSE-GRANT-WITHDRAW-001-AC-001'],
    scope_kind: 'TENANT_SCHOOL',
    authentication_class: 'USER',
    dependencies: [],
    data_class: 'TENANT_RECORD',
    effect_class: 'ZERO_OR_ONE',
    idempotency: 'INTENT_ID',
    gates: [
      'supabase-session',
      'tenant-school-predicate',
      'school-named-approver',
      'intent-idempotency',
      'manifest-admission',
    ],
    audit_policy: 'success-audited-denial-logged-no-payload',
    signals: ['operation_gate_denied_total'],
    recovery_path:
      'replay the same intent and body; correct with the opposite step',
    purpose: 'end one conduct partition grant at once',
    resource_scope: 'the session tenant and one active school leaf of it',
    duty_separation:
      'only a school-named conduct.purpose_grants approver; never on themselves',
    projection: 'grant id and version only',
    effect_time_revalidation: ['ENTITLEMENT', 'RELATIONSHIP', 'PROFILE'],
    semantic_digest: 'sem.v1:conduct.purpose_grant.withdraw',
  },
  {
    catalogue_operation_id: 'conduct.assignment_draft.list',
    binding:
      'GET /api/v1/disciplinary/conduct/schools/:organizationId/assignment-drafts',
    operation_class: 'BUSINESS_HTTP',
    artifact_member: 'backend',
    client_versions: [],
    requirement_id: 'BP-CONDUCT-ASSIGNMENT-DRAFT-LIST-001',
    acceptance_ids: ['BP-CONDUCT-ASSIGNMENT-DRAFT-LIST-001-AC-001'],
    scope_kind: 'TENANT_SCHOOL',
    authentication_class: 'USER',
    dependencies: [],
    data_class: 'TENANT_RECORD',
    effect_class: 'NONE',
    idempotency: 'NONE',
    gates: [
      'supabase-session',
      'tenant-school-predicate',
      'school-named-approver',
      'manifest-admission',
    ],
    audit_policy: 'denial-audited-no-payload',
    signals: ['operation_gate_denied_total'],
    recovery_path: 'repeat the read',
    purpose: 'list drafts waiting for a second person',
    resource_scope: 'the session tenant and one active school leaf of it',
    duty_separation:
      'only a person the school has named for the conduct family of the step; a second person approves',
    projection:
      'ids, versions, names, purpose and dates; nothing of an allegation',
    effect_time_revalidation: ['ENTITLEMENT', 'RELATIONSHIP', 'PROFILE'],
    semantic_digest: 'sem.v1:conduct.assignment_draft.list',
  },
  {
    catalogue_operation_id: 'conduct.assignment_draft.create',
    binding:
      'POST /api/v1/disciplinary/conduct/schools/:organizationId/assignment-drafts',
    operation_class: 'BUSINESS_HTTP',
    artifact_member: 'backend',
    client_versions: [],
    requirement_id: 'BP-CONDUCT-ASSIGNMENT-DRAFT-CREATE-001',
    acceptance_ids: ['BP-CONDUCT-ASSIGNMENT-DRAFT-CREATE-001-AC-001'],
    scope_kind: 'TENANT_SCHOOL',
    authentication_class: 'USER',
    dependencies: [],
    data_class: 'TENANT_RECORD',
    effect_class: 'ZERO_OR_ONE',
    idempotency: 'INTENT_ID',
    gates: [
      'supabase-session',
      'tenant-school-predicate',
      'school-named-approver',
      'intent-idempotency',
      'manifest-admission',
    ],
    audit_policy: 'success-audited-denial-logged-no-payload',
    signals: ['operation_gate_denied_total'],
    recovery_path:
      'replay the same intent and body; correct with the opposite step',
    purpose: 'draft one conduct assignment',
    resource_scope: 'the session tenant and one active school leaf of it',
    duty_separation:
      'only a person the school has named for the conduct family of the step; a second person approves',
    projection:
      'ids, versions, names, purpose and dates; nothing of an allegation',
    effect_time_revalidation: ['ENTITLEMENT', 'RELATIONSHIP', 'PROFILE'],
    semantic_digest: 'sem.v1:conduct.assignment_draft.create',
  },
  {
    catalogue_operation_id: 'conduct.assignment_draft.approve',
    binding:
      'POST /api/v1/disciplinary/conduct/schools/:organizationId/assignment-drafts/:id/approvals',
    operation_class: 'BUSINESS_HTTP',
    artifact_member: 'backend',
    client_versions: [],
    requirement_id: 'BP-CONDUCT-ASSIGNMENT-DRAFT-APPROVE-001',
    acceptance_ids: ['BP-CONDUCT-ASSIGNMENT-DRAFT-APPROVE-001-AC-001'],
    scope_kind: 'TENANT_SCHOOL',
    authentication_class: 'USER',
    dependencies: [],
    data_class: 'TENANT_RECORD',
    effect_class: 'ZERO_OR_ONE',
    idempotency: 'INTENT_ID',
    gates: [
      'supabase-session',
      'tenant-school-predicate',
      'school-named-approver',
      'intent-idempotency',
      'manifest-admission',
    ],
    audit_policy: 'success-audited-denial-logged-no-payload',
    signals: ['operation_gate_denied_total'],
    recovery_path:
      'replay the same intent and body; correct with the opposite step',
    purpose: 'approve another person draft',
    resource_scope: 'the session tenant and one active school leaf of it',
    duty_separation:
      'only a person the school has named for the conduct family of the step; a second person approves',
    projection:
      'ids, versions, names, purpose and dates; nothing of an allegation',
    effect_time_revalidation: ['ENTITLEMENT', 'RELATIONSHIP', 'PROFILE'],
    semantic_digest: 'sem.v1:conduct.assignment_draft.approve',
  },
  {
    catalogue_operation_id: 'conduct.safety_measure.list',
    binding:
      'GET /api/v1/disciplinary/conduct/schools/:organizationId/safety-measures',
    operation_class: 'BUSINESS_HTTP',
    artifact_member: 'backend',
    client_versions: [],
    requirement_id: 'BP-CONDUCT-SAFETY-MEASURE-LIST-001',
    acceptance_ids: ['BP-CONDUCT-SAFETY-MEASURE-LIST-001-AC-001'],
    scope_kind: 'TENANT_SCHOOL',
    authentication_class: 'USER',
    dependencies: [],
    data_class: 'TENANT_RECORD',
    effect_class: 'NONE',
    idempotency: 'NONE',
    gates: [
      'supabase-session',
      'tenant-school-predicate',
      'school-named-approver',
      'manifest-admission',
    ],
    audit_policy: 'denial-audited-no-payload',
    signals: ['operation_gate_denied_total'],
    recovery_path: 'repeat the read',
    purpose: 'list measures in force to pick from',
    resource_scope: 'the session tenant and one active school leaf of it',
    duty_separation:
      'only a person the school has named for the conduct family of the step; a second person approves',
    projection:
      'ids, versions, names, purpose and dates; nothing of an allegation',
    effect_time_revalidation: ['ENTITLEMENT', 'RELATIONSHIP', 'PROFILE'],
    semantic_digest: 'sem.v1:conduct.safety_measure.list',
  },
  {
    catalogue_operation_id: 'conduct.grant_record.list',
    binding:
      'GET /api/v1/disciplinary/conduct/schools/:organizationId/grant-records',
    operation_class: 'BUSINESS_HTTP',
    artifact_member: 'backend',
    client_versions: [],
    requirement_id: 'BP-CONDUCT-GRANT-RECORD-LIST-001',
    acceptance_ids: ['BP-CONDUCT-GRANT-RECORD-LIST-001-AC-001'],
    scope_kind: 'TENANT_SCHOOL',
    authentication_class: 'USER',
    dependencies: [],
    data_class: 'TENANT_RECORD',
    effect_class: 'NONE',
    idempotency: 'NONE',
    gates: [
      'supabase-session',
      'tenant-school-predicate',
      'school-named-approver',
      'manifest-admission',
    ],
    audit_policy: 'denial-audited-no-payload',
    signals: ['operation_gate_denied_total'],
    recovery_path: 'repeat the read',
    purpose: 'list conduct records a purpose grant may name',
    resource_scope: 'the session tenant and one active school leaf of it',
    duty_separation:
      'only a person the school has named for the conduct family of the step; a second person approves',
    projection: 'record ids, learner names and days; nothing of an allegation',
    effect_time_revalidation: ['ENTITLEMENT', 'RELATIONSHIP', 'PROFILE'],
    semantic_digest: 'sem.v1:conduct.grant_record.list',
  },
  {
    catalogue_operation_id: 'conduct.measure_responsibility.list',
    binding:
      'GET /api/v1/disciplinary/conduct/schools/:organizationId/measure-responsibilities',
    operation_class: 'BUSINESS_HTTP',
    artifact_member: 'backend',
    client_versions: [],
    requirement_id: 'BP-CONDUCT-MEASURE-RESPONSIBILITY-LIST-001',
    acceptance_ids: ['BP-CONDUCT-MEASURE-RESPONSIBILITY-LIST-001-AC-001'],
    scope_kind: 'TENANT_SCHOOL',
    authentication_class: 'USER',
    dependencies: [],
    data_class: 'TENANT_RECORD',
    effect_class: 'NONE',
    idempotency: 'NONE',
    gates: [
      'supabase-session',
      'tenant-school-predicate',
      'school-named-approver',
      'manifest-admission',
    ],
    audit_policy: 'denial-audited-no-payload',
    signals: ['operation_gate_denied_total'],
    recovery_path: 'repeat the read',
    purpose: 'list safety responsibilities',
    resource_scope: 'the session tenant and one active school leaf of it',
    duty_separation:
      'only a person the school has named for the conduct family of the step; a second person approves',
    projection:
      'ids, versions, names, purpose and dates; nothing of an allegation',
    effect_time_revalidation: ['ENTITLEMENT', 'RELATIONSHIP', 'PROFILE'],
    semantic_digest: 'sem.v1:conduct.measure_responsibility.list',
  },
  {
    catalogue_operation_id: 'conduct.measure_responsibility.end',
    binding:
      'POST /api/v1/disciplinary/conduct/schools/:organizationId/measure-responsibilities/:id/endings',
    operation_class: 'BUSINESS_HTTP',
    artifact_member: 'backend',
    client_versions: [],
    requirement_id: 'BP-CONDUCT-MEASURE-RESPONSIBILITY-END-001',
    acceptance_ids: ['BP-CONDUCT-MEASURE-RESPONSIBILITY-END-001-AC-001'],
    scope_kind: 'TENANT_SCHOOL',
    authentication_class: 'USER',
    dependencies: [],
    data_class: 'TENANT_RECORD',
    effect_class: 'ZERO_OR_ONE',
    idempotency: 'INTENT_ID',
    gates: [
      'supabase-session',
      'tenant-school-predicate',
      'school-named-approver',
      'intent-idempotency',
      'manifest-admission',
    ],
    audit_policy: 'success-audited-denial-logged-no-payload',
    signals: ['operation_gate_denied_total'],
    recovery_path:
      'replay the same intent and body; correct with the opposite step',
    purpose: 'end one safety responsibility at once',
    resource_scope: 'the session tenant and one active school leaf of it',
    duty_separation:
      'only a person the school has named for the conduct family of the step; a second person approves',
    projection:
      'ids, versions, names, purpose and dates; nothing of an allegation',
    effect_time_revalidation: ['ENTITLEMENT', 'RELATIONSHIP', 'PROFILE'],
    semantic_digest: 'sem.v1:conduct.measure_responsibility.end',
  },
  {
    catalogue_operation_id: 'conduct.measure_responsibility.own_list',
    binding: 'GET /api/v1/disciplinary/conduct/my-safety-measures',
    operation_class: 'BUSINESS_HTTP',
    artifact_member: 'backend',
    client_versions: [],
    requirement_id: 'BP-CONDUCT-MEASURE-RESPONSIBILITY-OWN-LIST-001',
    acceptance_ids: ['BP-CONDUCT-MEASURE-RESPONSIBILITY-OWN-LIST-001-AC-001'],
    scope_kind: 'TENANT_SCHOOL',
    authentication_class: 'USER',
    dependencies: [],
    data_class: 'TENANT_RECORD',
    effect_class: 'NONE',
    idempotency: 'NONE',
    gates: [
      'supabase-session',
      'tenant-school-predicate',
      'school-named-approver',
      'manifest-admission',
    ],
    audit_policy: 'denial-audited-no-payload',
    signals: ['operation_gate_denied_total'],
    recovery_path: 'repeat the read',
    purpose: 'list the safety measures assigned to the caller',
    resource_scope: 'the session tenant and one active school leaf of it',
    duty_separation: 'the caller sees only their own rows',
    projection:
      'ids, versions, names, purpose and dates; nothing of an allegation',
    effect_time_revalidation: ['ENTITLEMENT', 'RELATIONSHIP', 'PROFILE'],
    semantic_digest: 'sem.v1:conduct.measure_responsibility.own_list',
  },
  {
    catalogue_operation_id: 'conduct.policy.publish',
    binding: 'POST /api/v1/disciplinary/conduct-policy-versions',
    operation_class: 'BUSINESS_HTTP',
    artifact_member: 'backend',
    client_versions: [],
    requirement_id: 'BP-CONDUCT-POLICY-PUBLISH-001',
    acceptance_ids: ['BP-CONDUCT-POLICY-PUBLISH-001-AC-001'],
    scope_kind: 'TENANT_SCHOOL',
    authentication_class: 'USER',
    dependencies: [],
    data_class: 'TENANT_RECORD',
    effect_class: 'ZERO_OR_ONE',
    idempotency: 'INTENT_ID',
    gates: [
      'supabase-session',
      'tenant-school-predicate',
      'stored-school-grant',
      'intent-idempotency',
      'manifest-admission',
    ],
    audit_policy: 'success-audited-denial-logged-no-payload',
    signals: ['operation_gate_denied_total'],
    recovery_path:
      'replay the same intent and body; draft a new version to correct',
    purpose: 'publish another person’s conduct policy draft',
    resource_scope: 'the session tenant and one school of it',
    duty_separation:
      'a stored publish grant; the drafter never publishes their own draft',
    projection: 'the version published',
    effect_time_revalidation: ['ENTITLEMENT', 'RELATIONSHIP', 'PROFILE'],
    semantic_digest: 'sem.v1:conduct.policy.publish',
  },
  {
    catalogue_operation_id: 'conduct.policy_draft.create',
    binding: 'POST /api/v1/disciplinary/conduct-policy-drafts',
    operation_class: 'BUSINESS_HTTP',
    artifact_member: 'backend',
    client_versions: [],
    requirement_id: 'BP-CONDUCT-POLICY-DRAFT-CREATE-001',
    acceptance_ids: ['BP-CONDUCT-POLICY-DRAFT-CREATE-001-AC-001'],
    scope_kind: 'TENANT_SCHOOL',
    authentication_class: 'USER',
    dependencies: [],
    data_class: 'TENANT_RECORD',
    effect_class: 'ZERO_OR_ONE',
    idempotency: 'INTENT_ID',
    gates: [
      'supabase-session',
      'tenant-school-predicate',
      'stored-school-grant',
      'intent-idempotency',
      'manifest-admission',
    ],
    audit_policy: 'success-audited-denial-logged-no-payload',
    signals: ['operation_gate_denied_total'],
    recovery_path: 'replay the same intent and body; draft again to correct',
    purpose: 'draft a conduct policy for a second person to publish',
    resource_scope: 'the session tenant and one school of it',
    duty_separation: 'a stored publish grant; a second holder publishes',
    projection: 'the draft id and version',
    effect_time_revalidation: ['ENTITLEMENT', 'RELATIONSHIP', 'PROFILE'],
    semantic_digest: 'sem.v1:conduct.policy_draft.create',
  },
  {
    catalogue_operation_id: 'conduct.policy_draft.list',
    binding: 'GET /api/v1/disciplinary/conduct-policy-drafts',
    operation_class: 'BUSINESS_HTTP',
    artifact_member: 'backend',
    client_versions: [],
    requirement_id: 'BP-CONDUCT-POLICY-DRAFT-LIST-001',
    acceptance_ids: ['BP-CONDUCT-POLICY-DRAFT-LIST-001-AC-001'],
    scope_kind: 'TENANT_SCHOOL',
    authentication_class: 'USER',
    dependencies: [],
    data_class: 'TENANT_RECORD',
    effect_class: 'NONE',
    idempotency: 'NONE',
    gates: [
      'supabase-session',
      'tenant-school-predicate',
      'stored-school-grant',
      'manifest-admission',
    ],
    audit_policy: 'denial-audited-no-payload',
    signals: ['operation_gate_denied_total'],
    recovery_path: 'repeat the read',
    purpose: 'list the conduct policy drafts of a school',
    resource_scope: 'the session tenant and one school of it',
    duty_separation: 'a stored publish grant; a second holder publishes',
    projection:
      'the policy content, date and whether the reader may publish it',
    effect_time_revalidation: ['ENTITLEMENT', 'RELATIONSHIP', 'PROFILE'],
    semantic_digest: 'sem.v1:conduct.policy_draft.list',
  },
  {
    catalogue_operation_id: 'conduct.safety_assignment.appoint',
    binding: 'POST /api/v1/disciplinary/conduct/safety-assignments',
    operation_class: 'BUSINESS_HTTP',
    artifact_member: 'backend',
    client_versions: [],
    requirement_id: 'BP-CONDUCT-SAFETY-ASSIGNMENT-APPOINT-001',
    acceptance_ids: ['BP-CONDUCT-SAFETY-ASSIGNMENT-APPOINT-001-AC-001'],
    scope_kind: 'TENANT_SCHOOL',
    authentication_class: 'USER',
    dependencies: [],
    data_class: 'TENANT_RECORD',
    effect_class: 'ZERO_OR_ONE',
    idempotency: 'INTENT_ID',
    gates: [
      'supabase-session',
      'tenant-school-predicate',
      'school-named-approver',
      'intent-idempotency',
      'manifest-admission',
    ],
    audit_policy: 'success-audited-denial-logged-no-payload',
    signals: ['operation_gate_denied_total'],
    recovery_path:
      'replay the same intent and body; correct with the opposite step',
    purpose: 'appoint a safety authority or retention operator',
    resource_scope: 'the session tenant and one active school leaf of it',
    duty_separation:
      'only the school-named approver of the assignment family; never on themselves',
    projection: 'assignment id and version only',
    effect_time_revalidation: ['ENTITLEMENT', 'RELATIONSHIP', 'PROFILE'],
    semantic_digest: 'sem.v1:conduct.safety_assignment.appoint',
  },
  {
    catalogue_operation_id: 'conduct.safety_assignment.revoke',
    binding:
      'POST /api/v1/disciplinary/conduct/safety-assignments/:id/revocations',
    operation_class: 'BUSINESS_HTTP',
    artifact_member: 'backend',
    client_versions: [],
    requirement_id: 'BP-CONDUCT-SAFETY-ASSIGNMENT-REVOKE-001',
    acceptance_ids: ['BP-CONDUCT-SAFETY-ASSIGNMENT-REVOKE-001-AC-001'],
    scope_kind: 'TENANT_SCHOOL',
    authentication_class: 'USER',
    dependencies: [],
    data_class: 'TENANT_RECORD',
    effect_class: 'ZERO_OR_ONE',
    idempotency: 'INTENT_ID',
    gates: [
      'supabase-session',
      'tenant-school-predicate',
      'school-named-approver',
      'intent-idempotency',
      'manifest-admission',
    ],
    audit_policy: 'success-audited-denial-logged-no-payload',
    signals: ['operation_gate_denied_total'],
    recovery_path:
      'replay the same intent and body; correct with the opposite step',
    purpose: 'revoke a safety or retention assignment',
    resource_scope: 'the session tenant and one active school leaf of it',
    duty_separation:
      'only the school-named approver of the assignment family; never on themselves',
    projection: 'assignment id and version only',
    effect_time_revalidation: ['ENTITLEMENT', 'RELATIONSHIP', 'PROFILE'],
    semantic_digest: 'sem.v1:conduct.safety_assignment.revoke',
  },
  {
    catalogue_operation_id: 'conduct.safety_assignment.reinstate',
    binding:
      'POST /api/v1/disciplinary/conduct/safety-assignments/:id/reinstatements',
    operation_class: 'BUSINESS_HTTP',
    artifact_member: 'backend',
    client_versions: [],
    requirement_id: 'BP-CONDUCT-SAFETY-ASSIGNMENT-REINSTATE-001',
    acceptance_ids: ['BP-CONDUCT-SAFETY-ASSIGNMENT-REINSTATE-001-AC-001'],
    scope_kind: 'TENANT_SCHOOL',
    authentication_class: 'USER',
    dependencies: [],
    data_class: 'TENANT_RECORD',
    effect_class: 'ZERO_OR_ONE',
    idempotency: 'INTENT_ID',
    gates: [
      'supabase-session',
      'tenant-school-predicate',
      'school-named-approver',
      'intent-idempotency',
      'manifest-admission',
    ],
    audit_policy: 'success-audited-denial-logged-no-payload',
    signals: ['operation_gate_denied_total'],
    recovery_path:
      'replay the same intent and body; correct with the opposite step',
    purpose: 'reinstate a revoked safety or retention assignment',
    resource_scope: 'the session tenant and one active school leaf of it',
    duty_separation:
      'only the school-named approver of the assignment family; never on themselves',
    projection: 'assignment id and version only',
    effect_time_revalidation: ['ENTITLEMENT', 'RELATIONSHIP', 'PROFILE'],
    semantic_digest: 'sem.v1:conduct.safety_assignment.reinstate',
  },
  // Wave c1: the same literals as fragments/wave-c1.entries.ts (kept equal by its spec).
  {
    catalogue_operation_id: 'tvet.assessor_qualification_request.create',
    operation_class: 'BUSINESS_HTTP',
    artifact_member: 'backend',
    binding: 'POST /api/v1/tvet/assessor-qualification-requests',
    client_versions: [],
    requirement_id: 'BP-BLUEPRINT-0613-001',
    acceptance_ids: ['BP-BLUEPRINT-0613-AC-001'],
    scope_kind: 'TENANT_SCHOOL',
    authentication_class: 'USER',
    dependencies: [],
    data_class: 'TENANT_RECORD',
    effect_class: 'ZERO_OR_ONE',
    idempotency: 'INTENT_ID',
    gates: ['supabase-session', 'intent-idempotency', 'manifest-admission'],
    audit_policy: 'mutation-and-denial-audited',
    signals: ['operation_gate_denied_total'],
    recovery_path: 'repeat the same intent; a request has no effect by itself',
    purpose: 'draft an assessor qualification change for review',
    resource_scope: 'caller tenant and leaf school staff and rule versions',
    duty_separation: 'the assessor concerned never drafts their own change',
    projection: 'the stored request only',
    effect_time_revalidation: ['RELATIONSHIP', 'PROFILE'],
    semantic_digest: 'sem.v1:tvet.assessor_qualification_request.create',
  },
  {
    catalogue_operation_id: 'tvet.assessor_qualification_request.list',
    operation_class: 'BUSINESS_HTTP',
    artifact_member: 'backend',
    binding: 'GET /api/v1/tvet/assessor-qualification-requests',
    client_versions: [],
    requirement_id: 'BP-BLUEPRINT-0613-001',
    acceptance_ids: ['BP-BLUEPRINT-0613-AC-001'],
    scope_kind: 'TENANT_SCHOOL',
    authentication_class: 'USER',
    dependencies: [],
    data_class: 'TENANT_RECORD',
    effect_class: 'NONE',
    idempotency: 'NONE',
    gates: ['supabase-session', 'manifest-admission'],
    audit_policy: 'denial-audited-no-payload',
    signals: ['operation_gate_denied_total'],
    recovery_path: 'repeat the read',
    purpose: 'list assessor qualification requests of one school',
    resource_scope: 'caller tenant and leaf school requests',
    duty_separation: 'own requests, or a school-named approver of the family',
    projection: 'paged requests and their decisions, at most 100',
    effect_time_revalidation: ['RELATIONSHIP', 'PROFILE'],
    semantic_digest: 'sem.v1:tvet.assessor_qualification_request.list',
  },
  {
    catalogue_operation_id: 'tvet.assessor_qualification_request.review',
    operation_class: 'BUSINESS_HTTP',
    artifact_member: 'backend',
    binding:
      'POST /api/v1/tvet/assessor-qualification-requests/:requestId/review',
    client_versions: [],
    requirement_id: 'BP-BLUEPRINT-0613-001',
    acceptance_ids: ['BP-BLUEPRINT-0613-AC-001'],
    scope_kind: 'TENANT_SCHOOL_RESOURCE',
    authentication_class: 'USER',
    dependencies: ['tvet.assessor_qualification_request.create'],
    data_class: 'TENANT_RECORD',
    effect_class: 'ZERO_OR_ONE',
    idempotency: 'INTENT_ID',
    gates: ['supabase-session', 'intent-idempotency', 'manifest-admission'],
    audit_policy: 'mutation-and-denial-audited',
    signals: ['operation_gate_denied_total'],
    recovery_path:
      'repeat the same review intent; a correction is a new request, never an edit',
    purpose: 'publish or reject one assessor qualification request',
    resource_scope: 'one stored request of the caller tenant and leaf school',
    duty_separation:
      'a school-named approver who is neither the author nor the assessor',
    projection: 'the review outcome only',
    effect_time_revalidation: ['RELATIONSHIP', 'PROFILE'],
    semantic_digest: 'sem.v1:tvet.assessor_qualification_request.review',
  },
  {
    catalogue_operation_id: 'tvet.placement_record_request.create',
    operation_class: 'BUSINESS_HTTP',
    artifact_member: 'backend',
    binding: 'POST /api/v1/tvet/placement-record-requests',
    client_versions: [],
    requirement_id: 'BP-BLUEPRINT-0618-001',
    acceptance_ids: ['BP-BLUEPRINT-0618-AC-001'],
    scope_kind: 'TENANT_SCHOOL',
    authentication_class: 'USER',
    dependencies: [],
    data_class: 'TENANT_RECORD',
    effect_class: 'ZERO_OR_ONE',
    idempotency: 'INTENT_ID',
    gates: ['supabase-session', 'intent-idempotency', 'manifest-admission'],
    audit_policy: 'mutation-and-denial-audited',
    signals: ['operation_gate_denied_total'],
    recovery_path: 'repeat the same intent; a request has no effect by itself',
    purpose: 'draft a placement reporting record version for review',
    resource_scope: 'caller tenant and leaf school attachments and partners',
    duty_separation: 'the learner concerned never drafts their own record',
    projection: 'the stored request only',
    effect_time_revalidation: ['RELATIONSHIP', 'PROFILE'],
    semantic_digest: 'sem.v1:tvet.placement_record_request.create',
  },
  {
    catalogue_operation_id: 'tvet.placement_record_request.list',
    operation_class: 'BUSINESS_HTTP',
    artifact_member: 'backend',
    binding: 'GET /api/v1/tvet/placement-record-requests',
    client_versions: [],
    requirement_id: 'BP-BLUEPRINT-0618-001',
    acceptance_ids: ['BP-BLUEPRINT-0618-AC-001'],
    scope_kind: 'TENANT_SCHOOL',
    authentication_class: 'USER',
    dependencies: [],
    data_class: 'TENANT_RECORD',
    effect_class: 'NONE',
    idempotency: 'NONE',
    gates: ['supabase-session', 'manifest-admission'],
    audit_policy: 'denial-audited-no-payload',
    signals: ['operation_gate_denied_total'],
    recovery_path: 'repeat the read',
    purpose: 'list placement record requests of one school',
    resource_scope: 'caller tenant and leaf school requests',
    duty_separation: 'own requests, or a school-named approver of the family',
    projection: 'paged requests and their decisions, at most 100',
    effect_time_revalidation: ['RELATIONSHIP', 'PROFILE'],
    semantic_digest: 'sem.v1:tvet.placement_record_request.list',
  },
  {
    catalogue_operation_id: 'tvet.placement_record_request.review',
    operation_class: 'BUSINESS_HTTP',
    artifact_member: 'backend',
    binding: 'POST /api/v1/tvet/placement-record-requests/:requestId/review',
    client_versions: [],
    requirement_id: 'BP-BLUEPRINT-0618-001',
    acceptance_ids: ['BP-BLUEPRINT-0618-AC-001'],
    scope_kind: 'TENANT_SCHOOL_RESOURCE',
    authentication_class: 'USER',
    dependencies: ['tvet.placement_record_request.create'],
    data_class: 'TENANT_RECORD',
    effect_class: 'ZERO_OR_ONE',
    idempotency: 'INTENT_ID',
    gates: ['supabase-session', 'intent-idempotency', 'manifest-admission'],
    audit_policy: 'mutation-and-denial-audited',
    signals: ['operation_gate_denied_total'],
    recovery_path:
      'repeat the same review intent; a correction is a new version, never an edit',
    purpose: 'publish or reject one placement record request',
    resource_scope: 'one stored request of the caller tenant and leaf school',
    duty_separation:
      'a school-named approver who is neither the author nor the learner',
    projection: 'the review outcome only',
    effect_time_revalidation: ['RELATIONSHIP', 'PROFILE'],
    semantic_digest: 'sem.v1:tvet.placement_record_request.review',
  },
  {
    catalogue_operation_id: 'alumni.directory_disclosure_policy.draft',
    operation_class: 'BUSINESS_HTTP',
    artifact_member: 'backend',
    binding: 'POST /api/v1/alumni/directory-disclosure-policies',
    client_versions: [],
    requirement_id: 'BP-BLUEPRINT-0716-001',
    acceptance_ids: ['BP-BLUEPRINT-0716-AC-001'],
    scope_kind: 'TENANT_SCHOOL',
    authentication_class: 'USER',
    dependencies: [],
    data_class: 'TENANT_POLICY',
    effect_class: 'ZERO_OR_ONE',
    idempotency: 'INTENT_ID',
    gates: ['supabase-session', 'intent-idempotency', 'manifest-admission'],
    audit_policy: 'mutation-and-denial-audited',
    signals: ['operation_gate_denied_total'],
    recovery_path: 'repeat the same intent; a draft has no effect by itself',
    purpose: 'draft one version of the small-cohort disclosure policy',
    resource_scope: 'the server-resolved school of the caller',
    duty_separation: 'a preparer drafts; another named person publishes',
    projection: 'the stored draft only',
    effect_time_revalidation: ['RELATIONSHIP', 'PROFILE'],
    semantic_digest: 'sem.v1:alumni.directory_disclosure_policy.draft',
  },
  {
    catalogue_operation_id: 'alumni.directory_disclosure_policy.publish',
    operation_class: 'BUSINESS_HTTP',
    artifact_member: 'backend',
    binding: 'POST /api/v1/alumni/directory-disclosure-policies/:id/publish',
    client_versions: [],
    requirement_id: 'BP-BLUEPRINT-0716-001',
    acceptance_ids: ['BP-BLUEPRINT-0716-AC-001'],
    scope_kind: 'TENANT_SCHOOL_RESOURCE',
    authentication_class: 'USER',
    dependencies: ['alumni.directory_disclosure_policy.draft'],
    data_class: 'TENANT_POLICY',
    effect_class: 'ZERO_OR_ONE',
    idempotency: 'INTENT_ID',
    gates: ['supabase-session', 'intent-idempotency', 'manifest-admission'],
    audit_policy: 'mutation-and-denial-audited',
    signals: ['operation_gate_denied_total'],
    recovery_path:
      'repeat the same intent; publish a later version to change the policy',
    purpose: 'publish one drafted disclosure policy version',
    resource_scope: 'one draft of the server-resolved school',
    duty_separation: 'a school-named approver who did not draft it',
    projection: 'the publication receipt only',
    effect_time_revalidation: ['RELATIONSHIP', 'PROFILE'],
    semantic_digest: 'sem.v1:alumni.directory_disclosure_policy.publish',
  },
  {
    catalogue_operation_id: 'alumni.directory_disclosure_policy.list',
    operation_class: 'BUSINESS_HTTP',
    artifact_member: 'backend',
    binding: 'GET /api/v1/alumni/directory-disclosure-policies',
    client_versions: [],
    requirement_id: 'BP-BLUEPRINT-0716-001',
    acceptance_ids: ['BP-BLUEPRINT-0716-AC-001'],
    scope_kind: 'TENANT_SCHOOL',
    authentication_class: 'USER',
    dependencies: [],
    data_class: 'TENANT_POLICY',
    effect_class: 'NONE',
    idempotency: 'NONE',
    gates: ['supabase-session', 'manifest-admission'],
    audit_policy: 'denial-audited-no-payload',
    signals: ['operation_gate_denied_total'],
    recovery_path: 'repeat the read',
    purpose: 'read disclosure policy drafts and publications',
    resource_scope: 'the server-resolved school of the caller',
    duty_separation: 'preparers and school-named approvers only',
    projection: 'paged receipts, at most 100',
    effect_time_revalidation: ['RELATIONSHIP', 'PROFILE'],
    semantic_digest: 'sem.v1:alumni.directory_disclosure_policy.list',
  },
  {
    catalogue_operation_id: 'alumni.cost_owner_approval.request',
    operation_class: 'BUSINESS_HTTP',
    artifact_member: 'backend',
    binding: 'POST /api/v1/alumni/cost-owner-approvals',
    client_versions: [],
    requirement_id: 'BP-BLUEPRINT-0723-001',
    acceptance_ids: ['BP-BLUEPRINT-0723-AC-001'],
    scope_kind: 'TENANT_SCHOOL',
    authentication_class: 'USER',
    dependencies: [],
    data_class: 'TENANT_POLICY',
    effect_class: 'ZERO_OR_ONE',
    idempotency: 'INTENT_ID',
    gates: ['supabase-session', 'intent-idempotency', 'manifest-admission'],
    audit_policy: 'mutation-and-denial-audited',
    signals: ['operation_gate_denied_total'],
    recovery_path: 'repeat the same intent; a request approves no spend',
    purpose: 'request a cost-owner approval for a paid channel',
    resource_scope: 'the server-resolved school of the caller',
    duty_separation: 'the requester never approves it',
    projection: 'the stored request only',
    effect_time_revalidation: ['RELATIONSHIP', 'PROFILE'],
    semantic_digest: 'sem.v1:alumni.cost_owner_approval.request',
  },
  {
    catalogue_operation_id: 'alumni.cost_owner_approval.revoke',
    operation_class: 'BUSINESS_HTTP',
    artifact_member: 'backend',
    binding: 'POST /api/v1/alumni/cost-owner-approvals/revocations',
    client_versions: [],
    requirement_id: 'BP-BLUEPRINT-0723-001',
    acceptance_ids: ['BP-BLUEPRINT-0723-AC-001'],
    scope_kind: 'TENANT_SCHOOL',
    authentication_class: 'USER',
    dependencies: [],
    data_class: 'TENANT_POLICY',
    effect_class: 'ZERO_OR_ONE',
    idempotency: 'INTENT_ID',
    gates: ['supabase-session', 'intent-idempotency', 'manifest-admission'],
    audit_policy: 'mutation-and-denial-audited',
    signals: ['operation_gate_denied_total'],
    recovery_path: 'repeat the same intent; approve again to restore spend',
    purpose: 'supersede the current cost approval with a revocation',
    resource_scope: 'the server-resolved school of the caller',
    duty_separation: 'a school-named cost approver',
    projection: 'the revocation receipt only',
    effect_time_revalidation: ['RELATIONSHIP', 'PROFILE'],
    semantic_digest: 'sem.v1:alumni.cost_owner_approval.revoke',
  },
  {
    catalogue_operation_id: 'alumni.cost_owner_approval.approve',
    operation_class: 'BUSINESS_HTTP',
    artifact_member: 'backend',
    binding: 'POST /api/v1/alumni/cost-owner-approvals/:id/approve',
    client_versions: [],
    requirement_id: 'BP-BLUEPRINT-0723-001',
    acceptance_ids: ['BP-BLUEPRINT-0723-AC-001'],
    scope_kind: 'TENANT_SCHOOL_RESOURCE',
    authentication_class: 'USER',
    dependencies: ['alumni.cost_owner_approval.request'],
    data_class: 'TENANT_POLICY',
    effect_class: 'ZERO_OR_ONE',
    idempotency: 'INTENT_ID',
    gates: ['supabase-session', 'intent-idempotency', 'manifest-admission'],
    audit_policy: 'mutation-and-denial-audited',
    signals: ['operation_gate_denied_total'],
    recovery_path: 'repeat the same intent; revoke to end the approval',
    purpose: 'approve one requested cost budget',
    resource_scope: 'one request of the server-resolved school',
    duty_separation: 'a school-named approver who did not request it',
    projection: 'the approval receipt only',
    effect_time_revalidation: ['RELATIONSHIP', 'PROFILE'],
    semantic_digest: 'sem.v1:alumni.cost_owner_approval.approve',
  },
  {
    catalogue_operation_id: 'alumni.cost_owner_approval.list',
    operation_class: 'BUSINESS_HTTP',
    artifact_member: 'backend',
    binding: 'GET /api/v1/alumni/cost-owner-approvals',
    client_versions: [],
    requirement_id: 'BP-BLUEPRINT-0723-001',
    acceptance_ids: ['BP-BLUEPRINT-0723-AC-001'],
    scope_kind: 'TENANT_SCHOOL',
    authentication_class: 'USER',
    dependencies: [],
    data_class: 'TENANT_POLICY',
    effect_class: 'NONE',
    idempotency: 'NONE',
    gates: ['supabase-session', 'manifest-admission'],
    audit_policy: 'denial-audited-no-payload',
    signals: ['operation_gate_denied_total'],
    recovery_path: 'repeat the read',
    purpose: 'read cost approval requests and decisions',
    resource_scope: 'the server-resolved school of the caller',
    duty_separation: 'preparers and school-named approvers only',
    projection: 'paged receipts, at most 100',
    effect_time_revalidation: ['RELATIONSHIP', 'PROFILE'],
    semantic_digest: 'sem.v1:alumni.cost_owner_approval.list',
  },
  {
    catalogue_operation_id: 'alumni.wire_prerequisite.list',
    operation_class: 'BUSINESS_HTTP',
    artifact_member: 'backend',
    binding: 'GET /api/v1/alumni/international/wire-prerequisites',
    client_versions: [],
    requirement_id: 'BP-BLUEPRINT-0730-001',
    acceptance_ids: ['BP-BLUEPRINT-0730-AC-001'],
    scope_kind: 'TENANT_SCHOOL',
    authentication_class: 'USER',
    dependencies: [],
    data_class: 'TENANT_RECORD',
    effect_class: 'NONE',
    idempotency: 'NONE',
    gates: [
      'supabase-session',
      'alumni-outcomes-activation',
      'manifest-admission',
    ],
    audit_policy: 'denial-audited-no-payload',
    signals: ['operation_gate_denied_total'],
    recovery_path: 'repeat the read',
    purpose: 'read wire prerequisite drafts and published versions',
    resource_scope: 'caller tenant and leaf school prerequisites',
    duty_separation: 'the wire reconciliation read capability',
    projection: 'paged versions, at most 100',
    effect_time_revalidation: ['RELATIONSHIP', 'PROFILE'],
    semantic_digest: 'sem.v1:alumni.wire_prerequisite.list',
  },
  {
    catalogue_operation_id: 'alumni.wire_prerequisite.draft',
    operation_class: 'BUSINESS_HTTP',
    artifact_member: 'backend',
    binding: 'POST /api/v1/alumni/international/wire-prerequisites',
    client_versions: [],
    requirement_id: 'BP-BLUEPRINT-0730-001',
    acceptance_ids: ['BP-BLUEPRINT-0730-AC-001'],
    scope_kind: 'TENANT_SCHOOL',
    authentication_class: 'USER',
    dependencies: [],
    data_class: 'TENANT_RECORD',
    effect_class: 'ZERO_OR_ONE',
    idempotency: 'INTENT_ID',
    gates: [
      'supabase-session',
      'alumni-outcomes-activation',
      'intent-idempotency',
      'manifest-admission',
    ],
    audit_policy: 'mutation-and-denial-audited',
    signals: ['operation_gate_denied_total'],
    recovery_path: 'repeat the same intent; a draft gives no authority',
    purpose: 'draft a wire prerequisite',
    resource_scope: 'caller tenant and leaf school prerequisites',
    duty_separation: 'the drafter never publishes it',
    projection: 'the draft identity and replay flag only',
    effect_time_revalidation: ['RELATIONSHIP', 'PROFILE'],
    semantic_digest: 'sem.v1:alumni.wire_prerequisite.draft',
  },
  {
    catalogue_operation_id: 'alumni.wire_prerequisite.publish',
    operation_class: 'BUSINESS_HTTP',
    artifact_member: 'backend',
    binding: 'POST /api/v1/alumni/international/wire-prerequisites/:id/publish',
    client_versions: [],
    requirement_id: 'BP-BLUEPRINT-0730-001',
    acceptance_ids: ['BP-BLUEPRINT-0730-AC-001'],
    scope_kind: 'TENANT_SCHOOL_RESOURCE',
    authentication_class: 'USER',
    dependencies: ['alumni.wire_prerequisite.draft'],
    data_class: 'TENANT_RECORD',
    effect_class: 'ZERO_OR_ONE',
    idempotency: 'INTENT_ID',
    gates: [
      'supabase-session',
      'alumni-outcomes-activation',
      'intent-idempotency',
      'manifest-admission',
    ],
    audit_policy: 'mutation-and-denial-audited',
    signals: ['operation_gate_denied_total'],
    recovery_path:
      'repeat for the same draft id; publish a later draft to supersede it',
    purpose: 'publish the exact drafted wire prerequisite',
    resource_scope: 'one draft of the caller tenant and leaf school',
    duty_separation: 'a different school-named approver than the drafter',
    projection: 'the published version identity only',
    effect_time_revalidation: ['RELATIONSHIP', 'PROFILE'],
    semantic_digest: 'sem.v1:alumni.wire_prerequisite.publish',
  },
  // Feature 19 (J076), pending registration (ledger BM-242): listed, never enabled.
  {
    catalogue_operation_id: 'finance.payment_status.list',
    operation_class: 'BUSINESS_HTTP',
    artifact_member: BACKEND_ARTIFACT_MEMBER,
    binding: 'GET /api/v1/payments/initiations',
    client_versions: [],
    requirement_id: 'BP-PAYMENT-STATUSLIST-001',
    acceptance_ids: ['BP-PAYMENT-STATUSLIST-AC-001'],
    scope_kind: 'TENANT_SCHOOL_RESOURCE',
    authentication_class: 'USER',
    dependencies: [],
    data_class: 'TENANT_FINANCIAL_RECORD',
    effect_class: 'NONE',
    idempotency: 'NONE',
    gates: [
      'supabase-session',
      'release-evidence-admission',
      'school-capability',
      'tenant-school-predicate',
      'manifest-admission',
    ],
    audit_policy: 'denial-audited-no-payload',
    signals: [DENIAL_SIGNAL],
    recovery_path: 'stateless read; no effect to replay',
    purpose: 'list mobile-money initiations so no reference is typed',
    resource_scope: 'mobile-money payments of the schools of the stored grant',
    duty_separation: 'read-only; no record is changed by this read',
    projection:
      'at most 100 initiations with reference, method and stored status',
    effect_time_revalidation: ['RELATIONSHIP', 'PROFILE'],
    deny_only: true,
    semantic_digest: 'sem.v1:finance.payment_status.list',
  },
  // Feature 19 (J076), pending registration (ledger BM-242): listed, never enabled.
  {
    catalogue_operation_id: 'finance.payment_status.read',
    operation_class: 'BUSINESS_HTTP',
    artifact_member: BACKEND_ARTIFACT_MEMBER,
    binding: 'GET /api/v1/payments/status/:reference',
    client_versions: [],
    requirement_id: 'BP-PAYMENT-STATUSREAD-001',
    acceptance_ids: ['BP-PAYMENT-STATUSREAD-AC-001'],
    scope_kind: 'TENANT_SCHOOL_RESOURCE',
    authentication_class: 'USER',
    dependencies: [],
    data_class: 'TENANT_FINANCIAL_RECORD',
    effect_class: 'NONE',
    idempotency: 'NONE',
    gates: [
      'supabase-session',
      'release-evidence-admission',
      'school-capability',
      'tenant-school-predicate',
      'manifest-admission',
    ],
    audit_policy: 'denial-audited-no-payload',
    signals: [DENIAL_SIGNAL],
    recovery_path: 'stateless read; no effect to replay',
    purpose: 'read the stored status of one initiated payment',
    resource_scope:
      'one mobile-money payment of the schools of the stored grant',
    duty_separation: 'read-only; no record is changed by this read',
    projection: 'reference, method, stored status, receipt number and times',
    effect_time_revalidation: ['RELATIONSHIP', 'PROFILE'],
    deny_only: true,
    semantic_digest: 'sem.v1:finance.payment_status.read',
  },
  // Feature 16 (J082), pending registration (ledger BM-242): listed, never enabled.
  {
    catalogue_operation_id: 'employment.exit.read',
    operation_class: 'BUSINESS_HTTP',
    artifact_member: BACKEND_ARTIFACT_MEMBER,
    binding: 'GET /api/v1/staff/:id/employment-transitions/current',
    client_versions: [],
    requirement_id: 'BP-EMPLOYMENT-CURRENTREAD-001',
    acceptance_ids: ['BP-EMPLOYMENT-CURRENTREAD-AC-001'],
    scope_kind: 'TENANT_SCHOOL_RESOURCE',
    authentication_class: 'USER',
    dependencies: [],
    data_class: 'TENANT_EMPLOYMENT_RECORD',
    effect_class: 'NONE',
    idempotency: 'NONE',
    gates: [
      'supabase-session',
      'release-evidence-admission',
      'school-capability',
      'tenant-school-predicate',
      'manifest-admission',
    ],
    audit_policy: 'denial-audited-no-payload',
    signals: [DENIAL_SIGNAL],
    recovery_path: 'stateless read; no effect to replay',
    purpose: 'read the current employment transition of one staff member',
    resource_scope: 'one staff member of the schools of the stored grant',
    duty_separation: 'read-only; no record is changed by this read',
    projection: 'transition id, type and effective date',
    effect_time_revalidation: ['RELATIONSHIP', 'PROFILE'],
    deny_only: true,
    semantic_digest: 'sem.v1:employment.exit.read',
  },
  // Feature 16 (J082 way in), pending registration (ledger BM-242): listed, never enabled.
  {
    catalogue_operation_id: 'employment.exit_subject.list',
    operation_class: 'BUSINESS_HTTP',
    artifact_member: BACKEND_ARTIFACT_MEMBER,
    binding: 'GET /api/v1/employment-exit/staff',
    client_versions: [],
    requirement_id: 'BP-EMPLOYMENT-EXITSUBJECTLIST-001',
    acceptance_ids: ['BP-EMPLOYMENT-EXITSUBJECTLIST-AC-001'],
    scope_kind: 'TENANT_SCHOOL_RESOURCE',
    authentication_class: 'USER',
    dependencies: [],
    data_class: 'TENANT_EMPLOYMENT_RECORD',
    effect_class: 'NONE',
    idempotency: 'NONE',
    gates: [
      'supabase-session',
      'release-evidence-admission',
      'school-capability',
      'tenant-school-predicate',
      'manifest-admission',
    ],
    audit_policy: 'denial-audited-no-payload',
    signals: [DENIAL_SIGNAL],
    recovery_path: 'stateless read; no effect to replay',
    purpose: 'list the staff whose current employment transition can be read',
    resource_scope: 'staff of the schools of the stored grant',
    duty_separation: 'read-only; no record is changed by this read',
    projection: 'id, staff number and name, at most 100 per page',
    effect_time_revalidation: ['RELATIONSHIP', 'PROFILE'],
    deny_only: true,
    semantic_digest: 'sem.v1:employment.exit_subject.list',
  },
  // J056, pending registration (ledger BM-242): listed, never enabled.
  {
    catalogue_operation_id: 'platform.performance.read',
    operation_class: 'BUSINESS_HTTP',
    artifact_member: BACKEND_ARTIFACT_MEMBER,
    binding: 'GET /api/v1/platform/performance',
    client_versions: [],
    requirement_id: 'BP-PLATFORM-PERFORMANCEREAD-001',
    acceptance_ids: ['BP-PLATFORM-PERFORMANCEREAD-AC-001'],
    scope_kind: 'CONTROL_PLANE',
    authentication_class: 'USER',
    dependencies: [],
    data_class: 'PLATFORM_OPERATIONAL_RECORD',
    effect_class: 'NONE',
    idempotency: 'NONE',
    gates: ['supabase-session', 'operator-roster', 'manifest-admission'],
    audit_policy: 'denial-audited-no-payload',
    signals: [DENIAL_SIGNAL],
    recovery_path: 'stateless read; no effect to replay',
    purpose: 'read request figures of the last 24 hours',
    resource_scope:
      'platform control plane, across tenants; no tenant identity is answered',
    duty_separation: 'read-only; no record is changed by this read',
    projection: 'counts, error counts and latency per hour and route template',
    effect_time_revalidation: ['RELATIONSHIP', 'PROFILE'],
    deny_only: true,
    semantic_digest: 'sem.v1:platform.performance.read',
  },
  // J056 screen read, pending registration (ledger BM-242): listed, never enabled.
  {
    catalogue_operation_id: 'platform.performance.database_size_read',
    operation_class: 'BUSINESS_HTTP',
    artifact_member: BACKEND_ARTIFACT_MEMBER,
    binding: 'GET /api/v1/analytics/performance/metrics',
    client_versions: [],
    requirement_id: 'BP-PLATFORM-DATABASESIZEREAD-001',
    acceptance_ids: ['BP-PLATFORM-DATABASESIZEREAD-AC-001'],
    scope_kind: 'CONTROL_PLANE',
    authentication_class: 'USER',
    dependencies: [],
    data_class: 'PLATFORM_OPERATIONAL_RECORD',
    effect_class: 'NONE',
    idempotency: 'NONE',
    gates: ['supabase-session', 'operator-roster', 'manifest-admission'],
    audit_policy: 'denial-audited-no-payload',
    signals: [DENIAL_SIGNAL],
    recovery_path: 'stateless read; no effect to replay',
    purpose: 'read the database size figures of the performance screen',
    resource_scope: 'platform control plane; no tenant record is answered',
    duty_separation: 'read-only; no record is changed by this read',
    projection: 'database size figures',
    effect_time_revalidation: ['RELATIONSHIP', 'PROFILE'],
    deny_only: true,
    semantic_digest: 'sem.v1:platform.performance.database_size_read',
  },
  // Feature 77 FR-025 to FR-028: the school's research family catalogue.
  // Listing classes the three bindings; no profile or manifest admits them.
  researchCatalogueEntry({
    id: 'university.research_catalogue.activation_list',
    binding:
      'GET /api/v1/university/research-catalogue/:organizationId/activations',
    effect: 'NONE',
    purpose: 'read the research family activation history of one school',
    projection:
      'at most 100 activations with their revocation, newest first, keyset-paged',
    recovery_path: 'stateless read; no effect to replay',
  }),
  researchCatalogueEntry({
    id: 'university.research_catalogue.draft',
    binding:
      'POST /api/v1/university/research-catalogue/:organizationId/activations/drafts',
    effect: 'ZERO_OR_ONE',
    purpose: 'draft one research family version for another person to activate',
    projection: 'the drafted family and version',
    recovery_path:
      'resume the same intent_id and content; changed content under that intent is refused',
  }),
  researchCatalogueEntry({
    id: 'university.research_catalogue.activate',
    binding:
      'POST /api/v1/university/research-catalogue/:organizationId/activations',
    effect: 'ZERO_OR_ONE',
    purpose: 'activate one research family at one profile version for a school',
    projection: 'the one activation',
    recovery_path:
      'resume the same intent_id and content; changed content under that intent is refused',
  }),
  researchCatalogueEntry({
    id: 'university.research_catalogue.revoke',
    binding:
      'POST /api/v1/university/research-catalogue/:organizationId/activations/:activationId/revoke',
    effect: 'ZERO_OR_ONE',
    purpose: 'revoke one research family activation by appending a revocation',
    projection: 'the revoked activation',
    recovery_path:
      'resume the same intent_id and content; revocation is appended once and never rewritten',
  }),
  ...ENROLMENT_PREREQUISITE_READ_CATALOGUE_ENTRIES,
  ...ACADEMIC_SCREEN_CATALOGUE_ENTRIES,
  ...waveBEntries(),
  ...NOTIFICATION_INBOX_CATALOGUE_ENTRIES,
  ...waveDEntries(),
  // Feature 08 FR-013: list reads of the operator screens; on no release list.
  operatorChoiceRead(
    'profile.operator_choices.cohorts',
    'cohorts',
    'choose a cohort on the membership screen',
    'cohort key',
  ),
  operatorChoiceRead(
    'profile.operator_choices.schools',
    'schools',
    'choose a school by name on the tenant claims screen',
    'school id, name and cohort',
  ),
  operatorChoiceRead(
    'profile.operator_choices.profiles',
    'profiles',
    'choose a release profile on the claim check and budget screens',
    'profile name and version',
  ),
  ...commRecipientEntries(),
  ...hireExistingMemberEntries(),
  // Order O97 (cloud b1229-b2): operator-roster operations (feature 30 FR-091).
  // Each cites its own pending requirement (ledger BM-242). Listing is not enabling.
  // Feature 36 FR-018b; its own pending requirement (ledger BM-242).
  {
    catalogue_operation_id: 'saas.cancellation_terms.organizations',
    operation_class: 'BUSINESS_HTTP',
    artifact_member: BACKEND_ARTIFACT_MEMBER,
    binding: 'GET /api/v1/platform/cancellation-terms/organizations',
    client_versions: [],
    requirement_id: 'BP-SAAS-CANCELLATION-TERMS-ORGANIZATIONS-001',
    acceptance_ids: ['BP-SAAS-CANCELLATION-TERMS-ORGANIZATIONS-AC-001'],
    scope_kind: 'PUBLICATION',
    authentication_class: 'CONTROL_PLANE',
    dependencies: [],
    data_class: 'CONTROL_PLANE',
    effect_class: 'NONE',
    idempotency: 'NONE',
    gates: [
      'supabase-session',
      'platform-admin-role',
      'operator-roster',
      'manifest-admission',
    ],
    audit_policy: 'denial-audited-no-payload',
    signals: [DENIAL_SIGNAL],
    recovery_path: 'repeat the read after session or roster refresh',
    purpose: 'choose an organization for cancellation terms',
    resource_scope:
      'server deployment control-plane records; no learner or school record',
    duty_separation: 'live draft or publish operator grant',
    projection: 'organization names and ids',
    effect_time_revalidation: ['RELATIONSHIP', 'PROFILE'],
    deny_only: true,
    semantic_digest: 'sem.v1:saas.cancellation_terms.organizations',
  },
  // Feature 36 FR-018b; its own pending requirement (ledger BM-242).
  {
    catalogue_operation_id: 'saas.cancellation_terms.list',
    operation_class: 'BUSINESS_HTTP',
    artifact_member: BACKEND_ARTIFACT_MEMBER,
    binding: 'GET /api/v1/platform/cancellation-terms/:tenantId/versions',
    client_versions: [],
    requirement_id: 'BP-SAAS-CANCELLATION-TERMS-LIST-001',
    acceptance_ids: ['BP-SAAS-CANCELLATION-TERMS-LIST-AC-001'],
    scope_kind: 'PUBLICATION',
    authentication_class: 'CONTROL_PLANE',
    dependencies: [],
    data_class: 'CONTROL_PLANE',
    effect_class: 'NONE',
    idempotency: 'NONE',
    gates: [
      'supabase-session',
      'platform-admin-role',
      'operator-roster',
      'manifest-admission',
    ],
    audit_policy: 'denial-audited-no-payload',
    signals: [DENIAL_SIGNAL],
    recovery_path: 'repeat the read after session or roster refresh',
    purpose: 'list one organization terms versions',
    resource_scope:
      'server deployment control-plane records; no learner or school record',
    duty_separation: 'live draft or publish operator grant',
    projection: 'up to 100 versions',
    effect_time_revalidation: ['RELATIONSHIP', 'PROFILE'],
    deny_only: true,
    semantic_digest: 'sem.v1:saas.cancellation_terms.list',
  },
  // Feature 36 FR-018b; its own pending requirement (ledger BM-242).
  {
    catalogue_operation_id: 'saas.cancellation_terms.draft',
    operation_class: 'BUSINESS_HTTP',
    artifact_member: BACKEND_ARTIFACT_MEMBER,
    binding: 'POST /api/v1/platform/cancellation-terms/:tenantId/versions',
    client_versions: [],
    requirement_id: 'BP-SAAS-CANCELLATION-TERMS-DRAFT-001',
    acceptance_ids: ['BP-SAAS-CANCELLATION-TERMS-DRAFT-AC-001'],
    scope_kind: 'PUBLICATION',
    authentication_class: 'CONTROL_PLANE',
    dependencies: [],
    data_class: 'CONTROL_PLANE',
    effect_class: 'ZERO_OR_ONE',
    idempotency: 'INTENT_ID',
    gates: [
      'bff-intake',
      'platform-admin-role',
      'operator-roster',
      'platform-step-up',
      'intent-idempotency',
      'manifest-admission',
    ],
    audit_policy: 'atomic-operator-effect-and-control-audit',
    signals: [DENIAL_SIGNAL],
    recovery_path: 'repeat the same request after session or roster refresh',
    purpose: 'draft one cancellation terms version',
    resource_scope:
      'server deployment control-plane records; no learner or school record',
    duty_separation: 'live draft grant; the author never publishes it',
    projection: 'the draft version',
    effect_time_revalidation: ['RELATIONSHIP', 'PROFILE'],
    deny_only: true,
    semantic_digest: 'sem.v1:saas.cancellation_terms.draft',
  },
  // Feature 36 FR-018b; its own pending requirement (ledger BM-242).
  {
    catalogue_operation_id: 'saas.cancellation_terms.publish',
    operation_class: 'BUSINESS_HTTP',
    artifact_member: BACKEND_ARTIFACT_MEMBER,
    binding:
      'POST /api/v1/platform/cancellation-terms/:tenantId/versions/:versionId/publications',
    client_versions: [],
    requirement_id: 'BP-SAAS-CANCELLATION-TERMS-PUBLISH-001',
    acceptance_ids: ['BP-SAAS-CANCELLATION-TERMS-PUBLISH-AC-001'],
    scope_kind: 'PUBLICATION',
    authentication_class: 'CONTROL_PLANE',
    dependencies: [],
    data_class: 'CONTROL_PLANE',
    effect_class: 'ZERO_OR_ONE',
    idempotency: 'INTENT_ID',
    gates: [
      'bff-intake',
      'platform-admin-role',
      'operator-roster',
      'platform-step-up',
      'intent-idempotency',
      'manifest-admission',
    ],
    audit_policy: 'atomic-operator-effect-and-control-audit',
    signals: [DENIAL_SIGNAL],
    recovery_path: 'repeat the same request after session or roster refresh',
    purpose: 'publish a cancellation terms draft another person wrote',
    resource_scope:
      'server deployment control-plane records; no learner or school record',
    duty_separation: 'live publish grant; never the author',
    projection: 'the published version',
    effect_time_revalidation: ['RELATIONSHIP', 'PROFILE'],
    deny_only: true,
    semantic_digest: 'sem.v1:saas.cancellation_terms.publish',
  },
  {
    catalogue_operation_id: 'saas.catalog.offer_list',
    operation_class: 'BUSINESS_HTTP',
    artifact_member: BACKEND_ARTIFACT_MEMBER,
    binding: 'GET /api/v1/platform/commercial-offers',
    client_versions: [],
    requirement_id: 'BP-SAAS-OFFER-LIST-001',
    acceptance_ids: ['BP-SAAS-OFFER-LIST-AC-001'],
    scope_kind: 'PUBLICATION',
    authentication_class: 'CONTROL_PLANE',
    dependencies: [],
    data_class: 'CONTROL_PLANE',
    effect_class: 'NONE',
    idempotency: 'NONE',
    gates: [
      'supabase-session',
      'platform-admin-role',
      'operator-roster',
      'manifest-admission',
    ],
    audit_policy: 'denial-audited-no-payload',
    signals: [DENIAL_SIGNAL],
    recovery_path: 'repeat the read after session or roster refresh',
    purpose: 'list versioned commercial offers as operator',
    resource_scope:
      'server deployment control-plane records; no learner or school record',
    duty_separation: 'live saas.catalog.manage roster entry',
    projection: 'one page of offers',
    effect_time_revalidation: ['RELATIONSHIP', 'PROFILE'],
    deny_only: true,
    semantic_digest: 'sem.v1:saas.catalog.offer_list',
  },
  {
    catalogue_operation_id: 'saas.catalog.offer_draft',
    operation_class: 'BUSINESS_HTTP',
    artifact_member: BACKEND_ARTIFACT_MEMBER,
    binding: 'POST /api/v1/platform/commercial-offers',
    client_versions: [],
    requirement_id: 'BP-SAAS-OFFER-DRAFT-001',
    acceptance_ids: ['BP-SAAS-OFFER-DRAFT-AC-001'],
    scope_kind: 'PUBLICATION',
    authentication_class: 'CONTROL_PLANE',
    dependencies: [],
    data_class: 'CONTROL_PLANE',
    effect_class: 'ZERO_OR_ONE',
    idempotency: 'INTENT_ID',
    gates: [
      'bff-intake',
      'platform-admin-role',
      'operator-roster',
      'platform-step-up',
      'intent-idempotency',
      'manifest-admission',
    ],
    audit_policy: 'atomic-operator-effect-and-control-audit',
    signals: [DENIAL_SIGNAL],
    recovery_path: 'repeat the same intent after session or roster refresh',
    purpose: 'draft one versioned commercial offer',
    resource_scope:
      'server deployment control-plane records; no learner or school record',
    duty_separation:
      'live saas.catalog.manage roster entry; the author never approves it',
    projection: 'the draft offer',
    effect_time_revalidation: ['RELATIONSHIP', 'PROFILE'],
    deny_only: true,
    semantic_digest: 'sem.v1:saas.catalog.offer_draft',
  },
  {
    catalogue_operation_id: 'saas.catalog.offer_approve',
    operation_class: 'BUSINESS_HTTP',
    artifact_member: BACKEND_ARTIFACT_MEMBER,
    binding: 'POST /api/v1/platform/commercial-offers/:offerId/approve',
    client_versions: [],
    requirement_id: 'BP-SAAS-OFFER-APPROVE-001',
    acceptance_ids: ['BP-SAAS-OFFER-APPROVE-AC-001'],
    scope_kind: 'PUBLICATION',
    authentication_class: 'CONTROL_PLANE',
    dependencies: [],
    data_class: 'CONTROL_PLANE',
    effect_class: 'ZERO_OR_ONE',
    idempotency: 'INTENT_ID',
    gates: [
      'bff-intake',
      'platform-admin-role',
      'operator-roster',
      'platform-step-up',
      // approve() takes no intent: the draft-state compare-and-set bounds it.
      'draft-state-compare-and-set',
      'manifest-admission',
    ],
    audit_policy: 'atomic-operator-effect-and-control-audit',
    signals: [DENIAL_SIGNAL],
    recovery_path:
      'read the offer state; an approved offer is immutable and a second approval conflicts',
    purpose: 'approve one draft commercial offer',
    resource_scope:
      'server deployment control-plane records; no learner or school record',
    duty_separation:
      'live saas.catalog.approve roster entry; the approver differs from the author',
    projection: 'the approved offer',
    effect_time_revalidation: ['RELATIONSHIP', 'PROFILE'],
    deny_only: true,
    semantic_digest: 'sem.v1:saas.catalog.offer_approve',
  },
  {
    catalogue_operation_id: 'profile.claims.check',
    operation_class: 'BUSINESS_HTTP',
    artifact_member: BACKEND_ARTIFACT_MEMBER,
    binding: 'POST /api/v1/profile/claims/check',
    client_versions: [],
    requirement_id: 'BP-PROFILE-CLAIMS-CHECK-001',
    acceptance_ids: ['BP-PROFILE-CLAIMS-CHECK-AC-001'],
    scope_kind: 'PUBLICATION',
    authentication_class: 'CONTROL_PLANE',
    dependencies: [],
    data_class: 'CONTROL_PLANE',
    effect_class: 'NONE',
    idempotency: 'NONE',
    gates: [
      'bff-intake',
      'operator-roster',
      'platform-step-up',
      'manifest-admission',
    ],
    audit_policy: 'failed-check-control-audit',
    signals: [DENIAL_SIGNAL],
    recovery_path: 'repeat the check after session, step-up or roster refresh',
    purpose: 'check public claim text against the reach profile',
    resource_scope:
      'server deployment control-plane records; no learner or school record',
    duty_separation: 'live profile.claims.check roster entry',
    projection: 'claim check verdict',
    effect_time_revalidation: ['RELATIONSHIP', 'PROFILE'],
    deny_only: true,
    semantic_digest: 'sem.v1:profile.claims.check',
  },
  {
    catalogue_operation_id: 'profile.budget.record',
    operation_class: 'BUSINESS_HTTP',
    artifact_member: BACKEND_ARTIFACT_MEMBER,
    binding: 'POST /api/v1/profile/budgets',
    client_versions: [],
    requirement_id: 'BP-PROFILE-BUDGET-RECORD-001',
    acceptance_ids: ['BP-PROFILE-BUDGET-RECORD-AC-001'],
    scope_kind: 'PUBLICATION',
    authentication_class: 'CONTROL_PLANE',
    dependencies: [],
    data_class: 'CONTROL_PLANE',
    effect_class: 'ZERO_OR_ONE',
    idempotency: 'INTENT_ID',
    gates: [
      'bff-intake',
      'operator-roster',
      'platform-step-up',
      'intent-idempotency',
      'manifest-admission',
    ],
    audit_policy: 'atomic-operator-effect-and-control-audit',
    signals: [DENIAL_SIGNAL],
    recovery_path: 'repeat the same intent after session or roster refresh',
    purpose: 'record one measured performance budget',
    resource_scope:
      'server deployment control-plane records; no learner or school record',
    duty_separation: 'live profile.budget.record roster entry',
    projection: 'the recorded budget',
    effect_time_revalidation: ['RELATIONSHIP', 'PROFILE'],
    deny_only: true,
    semantic_digest: 'sem.v1:profile.budget.record',
  },
  {
    catalogue_operation_id: 'profile.locale.admit',
    operation_class: 'BUSINESS_HTTP',
    artifact_member: BACKEND_ARTIFACT_MEMBER,
    binding: 'POST /api/v1/profile/locales/:locale/admission',
    client_versions: [],
    requirement_id: 'BP-PROFILE-LOCALE-ADMIT-001',
    acceptance_ids: ['BP-PROFILE-LOCALE-ADMIT-AC-001'],
    scope_kind: 'PUBLICATION',
    authentication_class: 'CONTROL_PLANE',
    dependencies: [],
    data_class: 'CONTROL_PLANE',
    effect_class: 'ZERO_OR_ONE',
    idempotency: 'INTENT_ID',
    gates: [
      'bff-intake',
      'operator-roster',
      'platform-step-up',
      'intent-idempotency',
      'manifest-admission',
    ],
    audit_policy: 'atomic-operator-effect-and-control-audit',
    signals: [DENIAL_SIGNAL],
    recovery_path: 'repeat the same intent after session or roster refresh',
    purpose: 'admit a locale from stored journey evidence',
    resource_scope:
      'server deployment control-plane records; no learner or school record',
    duty_separation:
      'live profile.locale.admit roster entry; the submitter of the evidence never admits it',
    projection: 'the admission record',
    effect_time_revalidation: ['RELATIONSHIP', 'PROFILE'],
    deny_only: true,
    semantic_digest: 'sem.v1:profile.locale.admit',
  },
  {
    catalogue_operation_id: 'ops.signal_inventory.approve',
    operation_class: 'BUSINESS_HTTP',
    artifact_member: BACKEND_ARTIFACT_MEMBER,
    binding: 'POST /api/v1/ops/signal-inventories',
    client_versions: [],
    requirement_id: 'BP-OPS-INVENTORY-APPROVE-001',
    acceptance_ids: ['BP-OPS-INVENTORY-APPROVE-AC-001'],
    scope_kind: 'PUBLICATION',
    authentication_class: 'CONTROL_PLANE',
    dependencies: [],
    data_class: 'CONTROL_PLANE',
    effect_class: 'ZERO_OR_ONE',
    idempotency: 'INTENT_ID',
    gates: [
      'bff-intake',
      'operator-roster',
      'platform-step-up',
      'intent-idempotency',
      'manifest-admission',
    ],
    audit_policy: 'atomic-operator-effect-and-control-audit',
    signals: [DENIAL_SIGNAL],
    recovery_path: 'repeat the same intent after session or roster refresh',
    purpose: 'approve one drafted operational signal inventory',
    resource_scope:
      'server deployment control-plane records; no learner or school record',
    duty_separation:
      'live ops.signal_inventory.approve roster entry; the drafter never approves it',
    projection: 'the approved inventory',
    effect_time_revalidation: ['RELATIONSHIP', 'PROFILE'],
    deny_only: true,
    semantic_digest: 'sem.v1:ops.signal_inventory.approve',
  },
  {
    catalogue_operation_id: 'ops.signal_inventory.draft',
    operation_class: 'BUSINESS_HTTP',
    artifact_member: BACKEND_ARTIFACT_MEMBER,
    binding: 'POST /api/v1/ops/signal-inventory-drafts',
    client_versions: [],
    requirement_id: 'BP-OPS-INVENTORY-DRAFT-001',
    acceptance_ids: ['BP-OPS-INVENTORY-DRAFT-AC-001'],
    scope_kind: 'PUBLICATION',
    authentication_class: 'CONTROL_PLANE',
    dependencies: [],
    data_class: 'CONTROL_PLANE',
    effect_class: 'ZERO_OR_ONE',
    idempotency: 'INTENT_ID',
    gates: [
      'bff-intake',
      'operator-roster',
      'platform-step-up',
      'intent-idempotency',
      'manifest-admission',
    ],
    audit_policy: 'atomic-operator-effect-and-control-audit',
    signals: [DENIAL_SIGNAL],
    recovery_path: 'repeat the same intent after session or roster refresh',
    purpose: 'store a signal inventory for another operator to approve',
    resource_scope:
      'server deployment control-plane records; no learner or school record',
    duty_separation:
      'live ops.signal_inventory.draft roster entry; the drafter never approves it',
    projection: 'draft id, kind, content digest and time',
    effect_time_revalidation: ['RELATIONSHIP', 'PROFILE'],
    deny_only: true,
    semantic_digest: 'sem.v1:ops.signal_inventory.draft',
  },
  {
    catalogue_operation_id: 'release.manifest.admit',
    operation_class: 'BUSINESS_HTTP',
    artifact_member: BACKEND_ARTIFACT_MEMBER,
    binding: 'POST /api/v1/control/manifests',
    client_versions: [],
    requirement_id: 'BP-RELEASE-MANIFEST-ADMIT-001',
    acceptance_ids: ['BP-RELEASE-MANIFEST-ADMIT-AC-001'],
    scope_kind: 'PUBLICATION',
    authentication_class: 'CONTROL_PLANE',
    dependencies: [],
    data_class: 'CONTROL_PLANE',
    effect_class: 'ZERO_OR_ONE',
    idempotency: 'INTENT_ID',
    gates: [
      'bff-intake',
      'operator-roster',
      'platform-step-up',
      'intent-idempotency',
      'manifest-admission',
    ],
    audit_policy: 'atomic-operator-effect-and-control-audit',
    signals: [DENIAL_SIGNAL],
    recovery_path: 'repeat the same intent after session or roster refresh',
    purpose: 'verify and admit a drafted signed release manifest',
    resource_scope:
      'server deployment control-plane records; no learner or school record',
    duty_separation:
      'live release.manifest.admit roster entry; the drafter never admits it',
    projection: 'the admitted manifest',
    effect_time_revalidation: ['RELATIONSHIP', 'PROFILE'],
    deny_only: true,
    semantic_digest: 'sem.v1:release.manifest.admit',
  },
  {
    catalogue_operation_id: 'release.manifest.transition',
    operation_class: 'BUSINESS_HTTP',
    artifact_member: BACKEND_ARTIFACT_MEMBER,
    binding: 'POST /api/v1/control/manifests/:id/transitions',
    client_versions: [],
    requirement_id: 'BP-RELEASE-MANIFEST-TRANSITION-001',
    acceptance_ids: ['BP-RELEASE-MANIFEST-TRANSITION-AC-001'],
    scope_kind: 'PUBLICATION',
    authentication_class: 'CONTROL_PLANE',
    dependencies: [],
    data_class: 'CONTROL_PLANE',
    effect_class: 'ZERO_OR_ONE',
    idempotency: 'INTENT_ID',
    gates: [
      'bff-intake',
      'operator-roster',
      'platform-step-up',
      'intent-idempotency',
      'manifest-admission',
    ],
    audit_policy: 'atomic-operator-effect-and-control-audit',
    signals: [DENIAL_SIGNAL],
    recovery_path: 'repeat the same intent after session or roster refresh',
    purpose: 'transition one release manifest under its role quorum',
    resource_scope:
      'server deployment control-plane records; no learner or school record',
    duty_separation:
      'live release.manifest.transition roster entry; neither admitter nor drafter transitions',
    projection: 'the manifest state',
    effect_time_revalidation: ['RELATIONSHIP', 'PROFILE'],
    deny_only: true,
    semantic_digest: 'sem.v1:release.manifest.transition',
  },
  {
    catalogue_operation_id: 'release.manifest.read',
    operation_class: 'BUSINESS_HTTP',
    artifact_member: BACKEND_ARTIFACT_MEMBER,
    binding: 'GET /api/v1/control/manifests',
    client_versions: [],
    requirement_id: 'BP-RELEASE-MANIFEST-READ-001',
    acceptance_ids: ['BP-RELEASE-MANIFEST-READ-AC-001'],
    scope_kind: 'PUBLICATION',
    authentication_class: 'CONTROL_PLANE',
    dependencies: [],
    data_class: 'CONTROL_PLANE',
    effect_class: 'NONE',
    idempotency: 'NONE',
    gates: ['supabase-session', 'operator-roster', 'manifest-admission'],
    audit_policy: 'denial-audited-no-payload',
    signals: [DENIAL_SIGNAL],
    recovery_path: 'repeat the read after session or roster refresh',
    purpose: 'read admitted release manifests and control failures',
    resource_scope:
      'server deployment control-plane records; no learner or school record',
    duty_separation: 'live release.manifest.read roster entry',
    projection: 'one page of manifest records',
    effect_time_revalidation: ['RELATIONSHIP', 'PROFILE'],
    deny_only: true,
    semantic_digest: 'sem.v1:release.manifest.read',
  },
  {
    catalogue_operation_id: 'release.cohort.read',
    operation_class: 'BUSINESS_HTTP',
    artifact_member: BACKEND_ARTIFACT_MEMBER,
    binding: 'GET /api/v1/control/cohorts',
    client_versions: [],
    requirement_id: 'BP-RELEASE-COHORT-READ-001',
    acceptance_ids: ['BP-RELEASE-COHORT-READ-AC-001'],
    scope_kind: 'PUBLICATION',
    authentication_class: 'CONTROL_PLANE',
    dependencies: [],
    data_class: 'CONTROL_PLANE',
    effect_class: 'NONE',
    idempotency: 'NONE',
    gates: ['supabase-session', 'operator-roster', 'manifest-admission'],
    audit_policy: 'denial-audited-no-payload',
    signals: [DENIAL_SIGNAL],
    recovery_path: 'repeat the read after session or roster refresh',
    purpose: 'read release cohorts',
    resource_scope:
      'server deployment control-plane records; no learner or school record',
    duty_separation: 'live release.cohort.read roster entry',
    projection: 'one page of cohort records',
    effect_time_revalidation: ['RELATIONSHIP', 'PROFILE'],
    deny_only: true,
    semantic_digest: 'sem.v1:release.cohort.read',
  },
  ...tenantLifecycleEntries(),
  ...recruitmentStaffEntries(),
  ...institutionCountrySetupEntries(),
  ...ATTENDANCE_REGISTER_CORRECTION_CATALOGUE_ENTRIES,
  ...FACILITY_WORK_ORDER_LIST_CATALOGUE_ENTRIES,
  ...SECURITY_GUARD_ROUND_CATALOGUE_ENTRIES,
  ...FACILITY_TYPE_DRAFT_CATALOGUE_ENTRIES,
  ...MODERATION_CATALOGUE_ENTRIES,
  {
    ...FINANCE_SCREEN_READ,
    catalogue_operation_id: 'finance.fee_draft.read',
    binding: 'GET /api/v1/finance/fee-policy-drafts/:id',
    requirement_id: 'BP-FEE-DRAFT-READ-001',
    acceptance_ids: ['BP-FEE-DRAFT-READ-AC-001'],
    purpose: 'read one fee policy draft or published version',
    resource_scope: 'one fee policy version of a caller finance grant school',
    projection: 'the declared fee policy version fields only',
    gates: [
      'supabase-session',
      'finance-capability',
      'tenant-school-predicate',
      'read-only',
      'manifest-admission',
    ],
    semantic_digest: 'sem.v1:finance.fee_draft.read',
  },
  {
    ...FINANCE_SCREEN_READ,
    catalogue_operation_id: 'finance.obligation_batch.read',
    binding: 'GET /api/v1/finance/obligation-batches/:id',
    requirement_id: 'BP-INVOICE-BATCH-READ-001',
    acceptance_ids: ['BP-INVOICE-BATCH-READ-AC-001'],
    purpose: 'read one obligation batch with its outcome counts',
    resource_scope: 'one batch of a caller finance grant school',
    projection: 'the declared batch fields only',
    gates: [
      'supabase-session',
      'finance-capability',
      'tenant-school-predicate',
      'read-only',
      'manifest-admission',
    ],
    semantic_digest: 'sem.v1:finance.obligation_batch.read',
  },
  {
    ...FINANCE_SCREEN_READ,
    scope_kind: 'TENANT_SCHOOL',
    catalogue_operation_id: 'finance.fee_draft.list',
    binding: 'GET /api/v1/finance/fee-policy-drafts',
    requirement_id: 'BP-FEE-DRAFT-LIST-001',
    acceptance_ids: ['BP-FEE-DRAFT-LIST-AC-001'],
    purpose: 'list fee policy drafts and published versions',
    resource_scope: 'fee policy versions of the caller finance grant schools',
    projection: 'a keyset page of at most 100 declared fee policy versions',
    gates: [
      'supabase-session',
      'finance-capability',
      'tenant-school-predicate',
      'read-only',
      'manifest-admission',
    ],
    semantic_digest: 'sem.v1:finance.fee_draft.list',
  },
  {
    ...FINANCE_SCREEN_READ,
    scope_kind: 'TENANT_SCHOOL',
    catalogue_operation_id: 'finance.fee_item.list',
    binding: 'GET /api/v1/finance/fee-items',
    requirement_id: 'BP-FEE-ITEM-LIST-001',
    acceptance_ids: ['BP-FEE-ITEM-LIST-AC-001'],
    purpose: 'list fee items',
    resource_scope: 'fee items of the caller finance grant schools',
    projection: 'a keyset page of at most 100 declared fee items',
    gates: [
      'supabase-session',
      'finance-capability',
      'tenant-school-predicate',
      'read-only',
      'manifest-admission',
    ],
    semantic_digest: 'sem.v1:finance.fee_item.list',
  },
  {
    ...FINANCE_SCREEN_READ,
    catalogue_operation_id: 'finance.obligation_batch_item.list',
    binding: 'GET /api/v1/finance/obligation-batches/:id/items',
    requirement_id: 'BP-INVOICE-BATCH-ITEM-LIST-001',
    acceptance_ids: ['BP-INVOICE-BATCH-ITEM-LIST-AC-001'],
    purpose: 'list the items of one obligation batch',
    resource_scope: 'one batch of a caller finance grant school',
    projection: 'a keyset page of at most 100 batch items',
    gates: [
      'supabase-session',
      'finance-capability',
      'tenant-school-predicate',
      'read-only',
      'manifest-admission',
    ],
    semantic_digest: 'sem.v1:finance.obligation_batch_item.list',
  },
  {
    ...FINANCE_SCREEN_READ,
    catalogue_operation_id: 'finance.settlement_allocation.list',
    binding: 'GET /api/v1/finance/settlements/:id/allocations',
    requirement_id: 'BP-PAYMENT-ALLOCATION-LIST-001',
    acceptance_ids: ['BP-PAYMENT-ALLOCATION-LIST-AC-001'],
    purpose: 'list the allocations of one settlement',
    resource_scope: 'one settlement of a caller finance grant school',
    projection:
      'a keyset page of at most 100 allocations and the settlement summary',
    gates: [
      'supabase-session',
      'finance-capability',
      'tenant-school-predicate',
      'read-only',
      'manifest-admission',
    ],
    semantic_digest: 'sem.v1:finance.settlement_allocation.list',
  },
  {
    ...FINANCE_SCREEN_READ,
    catalogue_operation_id: 'finance.outstanding_invoice.list',
    binding: 'GET /api/v1/finance/students/:studentId/invoices/unpaid',
    requirement_id: 'BP-PAYMENT-OUTSTANDING-LIST-001',
    acceptance_ids: ['BP-PAYMENT-OUTSTANDING-LIST-AC-001'],
    purpose: 'list the outstanding invoices of one learner',
    resource_scope:
      'one learner of a school where the caller holds BP-PAYMENT-ALLOCATE-001',
    projection: 'a keyset page of at most 100 outstanding invoices',
    gates: [
      'supabase-session',
      'school-capability',
      'tenant-school-predicate',
      'read-only',
      'manifest-admission',
    ],
    semantic_digest: 'sem.v1:finance.outstanding_invoice.list',
  },
  {
    ...FINANCE_SCREEN_READ,
    scope_kind: 'TENANT_SCHOOL',
    catalogue_operation_id: 'finance.statement_student.list',
    binding: 'GET /api/v1/finance/students/list-for-statements',
    requirement_id: 'BP-STATEMENT-STUDENT-LIST-001',
    acceptance_ids: ['BP-STATEMENT-STUDENT-LIST-AC-001'],
    purpose: 'pick the learner of a statement',
    resource_scope:
      'learners of the schools where the caller holds BP-STATEMENT-VIEW-001',
    projection:
      'a keyset page of at most 100 learner names, admission numbers, email addresses and school ids',
    gates: [
      'supabase-session',
      'school-capability',
      'tenant-school-predicate',
      'read-only',
      'manifest-admission',
    ],
    semantic_digest: 'sem.v1:finance.statement_student.list',
  },
  {
    ...FINANCE_SCREEN_READ,
    scope_kind: 'TENANT_SCHOOL',
    catalogue_operation_id: 'finance.payment.list',
    binding: 'GET /api/v1/finance/payments',
    requirement_id: 'BP-PAYMENT-LIST-001',
    acceptance_ids: ['BP-PAYMENT-LIST-AC-001'],
    purpose: 'list recorded payments',
    resource_scope: 'payments of the schools the caller may read',
    projection: 'a keyset page of at most 100 payments',
    gates: [
      'supabase-session',
      'school-capability',
      'tenant-school-predicate',
      'read-only',
      'manifest-admission',
    ],
    semantic_digest: 'sem.v1:finance.payment.list',
  },
  {
    ...FINANCE_SCREEN_READ,
    scope_kind: 'TENANT_SCHOOL',
    catalogue_operation_id: 'finance.payment_export.list',
    binding: 'GET /api/v1/finance/payments/export-page',
    requirement_id: 'BP-PAYMENT-EXPORT-LIST-001',
    acceptance_ids: ['BP-PAYMENT-EXPORT-LIST-AC-001'],
    purpose: 'page the payments for a CSV export',
    resource_scope: 'payments of the schools the caller may export',
    projection: 'a keyset page of at most 100 payment export rows',
    gates: [
      'supabase-session',
      'school-capability',
      'tenant-school-predicate',
      'read-only',
      'manifest-admission',
    ],
    semantic_digest: 'sem.v1:finance.payment_export.list',
  },
  {
    ...FINANCE_SCREEN_READ,
    scope_kind: 'TENANT_SCHOOL',
    catalogue_operation_id: 'finance.invoice_export.read',
    binding: 'GET /api/v1/finance/invoices/export',
    requirement_id: 'BP-INVOICE-EXPORT-READ-001',
    acceptance_ids: ['BP-INVOICE-EXPORT-READ-AC-001'],
    purpose: 'read invoice rows for a CSV export',
    resource_scope: 'invoices of the schools the caller may export',
    projection: 'the declared invoice export rows',
    gates: [
      'supabase-session',
      'school-capability',
      'tenant-school-predicate',
      'read-only',
      'manifest-admission',
    ],
    semantic_digest: 'sem.v1:finance.invoice_export.read',
  },
  {
    ...FINANCE_SCREEN_READ,
    catalogue_operation_id: 'finance.statement.read',
    binding: 'GET /api/v1/finance/students/:studentId/statement',
    requirement_id: 'BP-STATEMENT-READ-001',
    acceptance_ids: ['BP-STATEMENT-READ-AC-001'],
    purpose: 'read one learner statement',
    resource_scope:
      'one learner of a school where the caller holds BP-STATEMENT-VIEW-001',
    projection: 'the declared statement fields only',
    gates: [
      'supabase-session',
      'school-capability',
      'tenant-school-predicate',
      'read-only',
      'manifest-admission',
    ],
    semantic_digest: 'sem.v1:finance.statement.read',
  },
  {
    ...FINANCE_SCREEN_READ,
    scope_kind: 'TENANT_SCHOOL',
    catalogue_operation_id: 'finance.fee_choice_school.list',
    binding: 'GET /api/v1/finance/fee-choices/schools',
    requirement_id: 'BP-FEE-CHOICE-SCHOOL-001',
    acceptance_ids: ['BP-FEE-CHOICE-SCHOOL-AC-001'],
    purpose: 'pick schools on a fee drafting form',
    resource_scope: 'schools of a school the caller fee-drafting grant names',
    projection: 'a keyset page of at most 100 id and name pairs',
    gates: [
      'supabase-session',
      'finance-capability',
      'tenant-school-predicate',
      'read-only',
      'manifest-admission',
    ],
    semantic_digest: 'sem.v1:finance.fee_choice_school.list',
  },
  {
    ...FINANCE_SCREEN_READ,
    scope_kind: 'TENANT_SCHOOL',
    catalogue_operation_id: 'finance.fee_choice_academic_year.list',
    binding: 'GET /api/v1/finance/fee-choices/academic-years',
    requirement_id: 'BP-FEE-CHOICE-ACADEMIC-YEAR-001',
    acceptance_ids: ['BP-FEE-CHOICE-ACADEMIC-YEAR-AC-001'],
    purpose: 'pick academic years on a fee drafting form',
    resource_scope:
      'academic years of a school the caller fee-drafting grant names',
    projection: 'a keyset page of at most 100 id and name pairs',
    gates: [
      'supabase-session',
      'finance-capability',
      'tenant-school-predicate',
      'read-only',
      'manifest-admission',
    ],
    semantic_digest: 'sem.v1:finance.fee_choice_academic_year.list',
  },
  {
    ...FINANCE_SCREEN_READ,
    scope_kind: 'TENANT_SCHOOL',
    catalogue_operation_id: 'finance.fee_choice_term.list',
    binding: 'GET /api/v1/finance/fee-choices/terms',
    requirement_id: 'BP-FEE-CHOICE-TERM-001',
    acceptance_ids: ['BP-FEE-CHOICE-TERM-AC-001'],
    purpose: 'pick terms on a fee drafting form',
    resource_scope: 'terms of a school the caller fee-drafting grant names',
    projection: 'a keyset page of at most 100 id and name pairs',
    gates: [
      'supabase-session',
      'finance-capability',
      'tenant-school-predicate',
      'read-only',
      'manifest-admission',
    ],
    semantic_digest: 'sem.v1:finance.fee_choice_term.list',
  },
  {
    ...FINANCE_SCREEN_READ,
    scope_kind: 'TENANT_SCHOOL',
    catalogue_operation_id: 'finance.fee_choice_grade_level.list',
    binding: 'GET /api/v1/finance/fee-choices/grade-levels',
    requirement_id: 'BP-FEE-CHOICE-GRADE-LEVEL-001',
    acceptance_ids: ['BP-FEE-CHOICE-GRADE-LEVEL-AC-001'],
    purpose: 'pick grade levels on a fee drafting form',
    resource_scope:
      'grade levels of a school the caller fee-drafting grant names',
    projection: 'a keyset page of at most 100 id and name pairs',
    gates: [
      'supabase-session',
      'finance-capability',
      'tenant-school-predicate',
      'read-only',
      'manifest-admission',
    ],
    semantic_digest: 'sem.v1:finance.fee_choice_grade_level.list',
  },
  {
    ...FINANCE_SCREEN_READ,
    scope_kind: 'TENANT_SCHOOL',
    catalogue_operation_id: 'finance.fee_choice_fee_structure.list',
    binding: 'GET /api/v1/finance/fee-choices/fee-structures',
    requirement_id: 'BP-FEE-CHOICE-FEE-STRUCTURE-001',
    acceptance_ids: ['BP-FEE-CHOICE-FEE-STRUCTURE-AC-001'],
    purpose: 'pick fee structures on a fee drafting form',
    resource_scope:
      'fee structures of a school the caller fee-drafting grant names',
    projection: 'a keyset page of at most 100 id and name pairs',
    gates: [
      'supabase-session',
      'finance-capability',
      'tenant-school-predicate',
      'read-only',
      'manifest-admission',
    ],
    semantic_digest: 'sem.v1:finance.fee_choice_fee_structure.list',
  },
  ...thesisCatalogueEntries(),
  // P3-34: guardian authority review only, PENDING REGISTRATION (BM-242).
  // Disabled; supervisor ruling 2026-12-23, owner confirms before main.
  // Review: no accepted review on file
  {
    operation_class: 'BUSINESS_HTTP',
    artifact_member: BACKEND_ARTIFACT_MEMBER,
    client_versions: [],
    requirement_id: 'guardian.review.list',
    acceptance_ids: ['guardian.review.list'],
    scope_kind: 'TENANT_SCHOOL_RESOURCE',
    authentication_class: 'USER',
    dependencies: [],
    data_class: 'TENANT_IDENTITY_ACCESS_RECORD',
    signals: [DENIAL_SIGNAL],
    effect_time_revalidation: ['ENTITLEMENT', 'RELATIONSHIP', 'PROFILE'],
    catalogue_operation_id: 'guardian.review.list',
    binding: 'GET /api/v1/identity/schools/:organizationId/guardian-reviews',
    effect_class: 'NONE',
    gates: [
      'supabase-session',
      'school-named-approver',
      'tenant-school-predicate',
      'manifest-admission',
    ],
    audit_policy: 'denial without payload; decisions with relationship fact',
    recovery_path: 'reload scoped page; reconcile identical intent only',
    purpose: 'list guardian holds and the links a reviewer may hold',
    resource_scope: 'current guardian links in the authorized school only',
    duty_separation: 'one reviewer holds; a different one ends or lifts',
    projection: 'review fields and outcome only',
    semantic_digest: 'sem.v1:guardian.review.list',
    idempotency: 'NONE',
  },
  {
    operation_class: 'BUSINESS_HTTP',
    artifact_member: BACKEND_ARTIFACT_MEMBER,
    client_versions: [],
    requirement_id: 'guardian.access.paused.list',
    acceptance_ids: ['guardian.access.paused.list'],
    scope_kind: 'TENANT_SCHOOL_RESOURCE',
    authentication_class: 'USER',
    dependencies: [],
    data_class: 'TENANT_IDENTITY_ACCESS_RECORD',
    signals: [DENIAL_SIGNAL],
    effect_time_revalidation: ['ENTITLEMENT', 'RELATIONSHIP', 'PROFILE'],
    catalogue_operation_id: 'guardian.access.paused.list',
    binding: 'GET /api/v1/identity/me/guardian-access',
    effect_class: 'NONE',
    gates: [
      'supabase-session',
      'tenant-school-predicate',
      'manifest-admission',
    ],
    audit_policy: 'denial without payload; decisions with relationship fact',
    recovery_path: 'reload scoped page; reconcile identical intent only',
    purpose: 'tell the held guardian that access is paused',
    resource_scope: 'the caller own held links only',
    duty_separation: 'none; own read',
    projection: 'learner name only, never reason or evidence',
    semantic_digest: 'sem.v1:guardian.access.paused.list',
    idempotency: 'NONE',
  },
  {
    operation_class: 'BUSINESS_HTTP',
    artifact_member: BACKEND_ARTIFACT_MEMBER,
    client_versions: [],
    requirement_id: 'guardian.review.decide',
    acceptance_ids: ['guardian.review.decide'],
    scope_kind: 'TENANT_SCHOOL_RESOURCE',
    authentication_class: 'USER',
    dependencies: [],
    data_class: 'TENANT_IDENTITY_ACCESS_RECORD',
    signals: [DENIAL_SIGNAL],
    effect_time_revalidation: ['ENTITLEMENT', 'RELATIONSHIP', 'PROFILE'],
    catalogue_operation_id: 'guardian.review.decide',
    binding: 'POST /api/v1/identity/schools/:organizationId/guardian-reviews',
    effect_class: 'ZERO_OR_ONE',
    gates: [
      'supabase-session',
      'school-named-approver',
      'tenant-school-predicate',
      'manifest-admission',
    ],
    audit_policy: 'denial without payload; decisions with relationship fact',
    recovery_path: 'reload scoped page; reconcile identical intent only',
    purpose: 'decide guardian holds and withdrawals',
    resource_scope: 'current guardian links in the authorized school only',
    duty_separation: 'one reviewer holds; a different one ends or lifts',
    projection: 'review fields and outcome only',
    semantic_digest: 'sem.v1:guardian.review.decide',
    idempotency: 'INTENT_ID',
  },
  ...ALUMNI_OUTCOMES_CATALOGUE_ENTRIES,
  ...observabilityReplayEntries(),
];

// J115, BM-242: DISABLED, pending a requirement for subject designation.
// supervisor ruling 2026-12-23, owner confirms before main
// Review: merge-receipts/verifier-old-academic-1fb8975992.json
function pendingRow(row: {
  id: string;
  binding: string;
  requirement: string;
  gates: string[];
  purpose: string;
  duty: string;
  data: string;
  scope: CatalogueEntry['scope_kind'];
  resource: string;
}): CatalogueEntry {
  const write = row.binding.startsWith('POST ');
  return {
    catalogue_operation_id: row.id,
    operation_class: 'BUSINESS_HTTP',
    artifact_member: 'backend',
    binding: row.binding,
    client_versions: [],
    requirement_id: `BP-${row.requirement}-001`,
    acceptance_ids: [`BP-${row.requirement}-AC-001`],
    scope_kind: row.scope,
    authentication_class: 'USER',
    dependencies: [],
    data_class: row.data,
    effect_class: write ? 'ZERO_OR_ONE' : 'NONE',
    idempotency: write ? 'INTENT_ID' : 'NONE',
    gates: ['supabase-session', ...row.gates, 'manifest-admission'],
    signals: ['operation_gate_denied_total'],
    audit_policy: write
      ? 'append-only-record-and-audit-fact'
      : 'denial-audited-no-payload',
    recovery_path: write
      ? 'intent replay returns the first answer'
      : 'stateless read; no effect to replay',
    purpose: row.purpose,
    duty_separation: row.duty,
    projection: 'declared response fields only',
    resource_scope: row.resource,
    effect_time_revalidation: ['ENTITLEMENT', 'RELATIONSHIP', 'PROFILE'],
    semantic_digest: `sem.v1:${row.id}`,
  };
}

function subjectDesignationEntries(): CatalogueEntry[] {
  const path = '/api/v1/subject-catalogue/drafts';
  const of = (act: string, binding: string, gate: string, purpose: string) =>
    pendingRow({
      id: `academic.subject_catalogue.${act}`,
      binding,
      requirement: 'SUBJECT-DESIGNATION',
      gates: [gate, 'tenant-school-predicate'],
      purpose,
      duty: 'the school-named approver publishes, never the drafter',
      data: 'TENANT_ACADEMIC_RECORD',
      scope: 'TENANT_SCHOOL',
      resource: 'the core-subject designations of one school',
    });
  return [
    of(
      'draft',
      `POST ${path}`,
      'school-subject-write-grant',
      'draft a core-subject designation',
    ),
    of(
      'publish',
      `POST ${path}/:draftId/publish`,
      'school-named-approver',
      "publish another person's designation draft",
    ),
    of(
      'draft_list',
      `GET ${path}`,
      'school-subject-grant-or-named-approver',
      'list the designation drafts of one school',
    ),
  ];
}

/**
 * Feature 77 FR-032: the thesis routes, each on its own pending requirement id
 * (ledger BM-242) and on no release list.
 */
function thesisCatalogueEntries(): CatalogueEntry[] {
  const entry = (
    id: string,
    requirement: string,
    binding: string,
    purpose: string,
    projection: string,
    gates: string[],
    write = false,
  ): CatalogueEntry => ({
    catalogue_operation_id: id,
    operation_class: 'BUSINESS_HTTP',
    artifact_member: BACKEND_ARTIFACT_MEMBER,
    binding,
    client_versions: [],
    requirement_id: requirement,
    acceptance_ids: [requirement.replace(/-001$/, '-AC-001')],
    scope_kind: 'TENANT_SCHOOL',
    authentication_class: 'USER',
    dependencies: [],
    data_class: 'TENANT_ACADEMIC_RECORD',
    effect_class: write ? 'ZERO_OR_ONE' : 'NONE',
    idempotency: write ? 'INTENT_ID' : 'NONE',
    gates: [
      'supabase-session',
      ...gates,
      'tenant-school-predicate',
      ...(write ? ['intent-idempotency'] : []),
      'manifest-admission',
    ],
    audit_policy: write ? 'atomic-audit-and-fact' : 'none',
    signals: [DENIAL_SIGNAL],
    recovery_path: write
      ? 'resume the same intent_id and content; changed content under that intent is refused'
      : 'stateless read; no effect to replay',
    purpose,
    resource_scope: 'one leaf school inside the session tenant',
    duty_separation: write
      ? 'the enrolled student of the project only'
      : 'read only; no decision is taken',
    projection,
    effect_time_revalidation: ['RELATIONSHIP', 'PROFILE'],
    semantic_digest: `sem.v1:${id}`,
  });
  return [
    entry(
      'university.research_thesis.submit',
      'BP-THESIS-SUBMIT-001',
      'POST /api/v1/university/research/:id/submissions',
      'submit one exact-bytes thesis version as the enrolled student',
      'the version number and its receipt',
      ['student-relationship'],
      true,
    ),
    entry(
      'university.research_thesis.own_project_list',
      'BP-THESIS-OWN-PROJECT-LIST-001',
      'GET /api/v1/university/research/own/projects',
      "list the student's own research projects",
      'at most 100 project ids and titles, keyset-paged',
      ['student-relationship'],
    ),
    entry(
      'university.research_thesis.dvc_list',
      'BP-THESIS-DVC-LIST-001',
      'GET /api/v1/university/dvc/thesis',
      'list the theses of the institution',
      'thesis title, status, submission day and student name',
      ['school-capability'],
    ),
    entry(
      'university.research_thesis.dvc_stats',
      'BP-THESIS-DVC-STATS-001',
      'GET /api/v1/university/dvc/stats',
      'count the faculties, departments, research projects and theses',
      'six counts of the granted schools',
      ['school-capability'],
    ),
    entry(
      'university.research_thesis.dvc_pending_list',
      'BP-THESIS-DVC-PENDING-LIST-001',
      'GET /api/v1/university/dvc/pending/thesis',
      'list the theses with no recorded result',
      'thesis title, status, submission day and student name, keyset-paged',
      ['school-capability'],
    ),
  ];
}

/**
 * Features 55 and 56: the observability, callback receipt and replay routes.
 * no accepted review on file
 * supervisor ruling 2026-12-23, owner confirms before main
 * PENDING REGISTRATION (ledger BM-242) and deny-only: no release may run them.
 */
function observabilityReplayEntries(): CatalogueEntry[] {
  const rows: [string, string, string, string, string][] = [
    [
      'ops.signals.read',
      'GET /api/v1/ops/signals',
      'BP-OPS-SIGNALS-SNAPSHOT-001',
      'BP-OPS-SIGNALS-SNAPSHOT-AC-001',
      'read the redacted production signal snapshot',
    ],
    [
      'provider.callback.receipt.list',
      'GET /api/v1/integrations/callbacks/receipts',
      'BP-CALLBACK-RECEIPT-LIST-001',
      'BP-CALLBACK-RECEIPT-LIST-AC-001',
      'list the provider callback receipts of the acting school',
    ],
    [
      'api.replay.effect.indeterminate_list',
      'GET /api/v1/api-replay/effects/indeterminate',
      'BP-REPLAY-EFFECT-LIST-001',
      'BP-REPLAY-EFFECT-LIST-AC-001',
      'list the unconfirmed external effects of the acting school',
    ],
    [
      'provider.callback.receipt.read',
      'GET /api/v1/integrations/callbacks/receipts/:id',
      'BP-CALLBACK-RECEIPT-READ-001',
      'BP-CALLBACK-RECEIPT-READ-AC-001',
      'read one provider callback receipt of the school',
    ],
    [
      'provider.callback.reconcile',
      'POST /api/v1/integrations/callbacks/receipts/:id/reconcile',
      'BP-CALLBACK-RECEIPT-RECONCILE-001',
      'BP-CALLBACK-RECEIPT-RECONCILE-AC-001',
      'record the outcome of one callback receipt',
    ],
    [
      'api.replay.status.read',
      'GET /api/v1/api-replay/intents/:intentId',
      'BP-REPLAY-INTENT-READ-001',
      'BP-REPLAY-INTENT-READ-AC-001',
      'read the state of one intent of the school',
    ],
    [
      'api.replay.effect.reconcile',
      'POST /api/v1/api-replay/effects/:effectId/reconcile',
      'BP-REPLAY-EFFECT-RECONCILE-001',
      'BP-REPLAY-EFFECT-RECONCILE-AC-001',
      'reconcile one unconfirmed external effect by provider status',
    ],
  ];
  return rows.map(([id, binding, requirement, acceptance, purpose]) => {
    const writes = binding.startsWith('POST ');
    const platform = id.startsWith('ops.');
    return {
      catalogue_operation_id: id,
      deny_only: true,
      operation_class: 'BUSINESS_HTTP',
      artifact_member: BACKEND_ARTIFACT_MEMBER,
      binding,
      client_versions: [],
      requirement_id: requirement,
      acceptance_ids: [acceptance],
      scope_kind: platform ? 'PUBLICATION' : 'TENANT_SCHOOL_RESOURCE',
      authentication_class: platform ? 'CONTROL_PLANE' : 'USER',
      dependencies: [],
      data_class: platform
        ? 'REDACTED_OPERATIONAL_SIGNALS'
        : 'TENANT_OPERATION_EVIDENCE',
      effect_class: writes ? 'ZERO_OR_ONE' : 'NONE',
      idempotency: writes ? 'INTENT_ID' : 'NONE',
      gates: [
        ...(platform
          ? ['operator-roster', 'live-platform-grant']
          : ['supabase-session', 'school-capability-grant']),
        ...(writes ? ['intent-idempotency'] : []),
        'manifest-admission',
      ],
      audit_policy: 'denial-audited-no-payload',
      signals: [DENIAL_SIGNAL],
      recovery_path: writes
        ? 'repeat the same intent; nothing is initiated twice'
        : 'repeat the read',
      purpose,
      resource_scope: platform
        ? 'server deployment operational records; no learner or school record'
        : 'records of the schools where the capability is held',
      duty_separation: writes
        ? 'the act records an outcome and initiates no effect'
        : 'a read; it names no second actor',
      projection: 'opaque ids, states and aggregates; no payload',
      effect_time_revalidation: ['RELATIONSHIP', 'PROFILE'],
      semantic_digest: `sem.v1:${id}`,
    };
  });
}

/**
 * The wave d rows, all DISABLED: no boot rule, admitted by no manifest.
 * Literal data, because the build checks evaluate this file alone; kept equal
 * to fragments/wave-d.entries.ts by fragments/wave-d.entries.spec.ts.
 */
function waveDEntries(): CatalogueEntry[] {
  type Family = Pick<
    CatalogueEntry,
    | 'requirement_id'
    | 'acceptance_ids'
    | 'scope_kind'
    | 'authentication_class'
    | 'data_class'
    | 'audit_policy'
    | 'recovery_path'
    | 'resource_scope'
    | 'duty_separation'
  >;
  // Not BP-GRANT-ISSUE-001: a list A id would put the rows in the first release.
  const dutyPlatform: Family = {
    requirement_id: 'BP-BLUEPRINT-0420-001',
    acceptance_ids: ['BP-BLUEPRINT-0420-AC-001'],
    scope_kind: 'CONTROL_PLANE',
    authentication_class: 'CONTROL_PLANE',
    data_class: 'CONTROL_PLANE',
    audit_policy: 'append-only-draft-approval-publication-facts',
    recovery_path:
      'the same intent returns the first fact; a stale base is redrafted',
    resource_scope: 'platform rule versions; no tenant or school selector',
    duty_separation:
      'the approver differs from the drafter and the publisher from the approver',
  };
  const dutySchool: Family = {
    ...dutyPlatform,
    scope_kind: 'TENANT_SCHOOL',
    authentication_class: 'USER',
    data_class: 'TENANT_IDENTITY_ACCESS_RECORD',
    resource_scope: 'one school of the session tenant',
    duty_separation:
      'approval and publication by a school-named approver, never the drafter',
  };
  const releaseEvidence: Family = {
    requirement_id: 'BP-BLUEPRINT-0430-001',
    acceptance_ids: ['BP-BLUEPRINT-0430-AC-001'],
    scope_kind: 'CONTROL_PLANE',
    authentication_class: 'CONTROL_PLANE',
    data_class: 'CONTROL_PLANE',
    audit_policy: 'atomic-record-and-control-plane-audit-fact',
    recovery_path:
      'the same intent returns the stored record; a correction supersedes it',
    resource_scope: 'one admitted release manifest and surface',
    duty_separation: 'only an authorised producer; no role label makes one',
  };
  const profileCells: Family = {
    requirement_id: 'BP-BLUEPRINT-0022-001',
    acceptance_ids: ['BP-BLUEPRINT-0022-AC-001'],
    scope_kind: 'CONTROL_PLANE',
    authentication_class: 'CONTROL_PLANE',
    data_class: 'CONTROL_PLANE',
    audit_policy: 'append-only-draft-publication-facts',
    recovery_path:
      'the same intent returns the first result; a new version supersedes',
    resource_scope: 'one profile key; platform scope with no tenant',
    duty_separation: 'a named approver publishes, never the drafter',
  };
  const cohortMembership: Family = {
    ...profileCells,
    requirement_id: 'BP-RELEASE-TRUST-001',
    acceptance_ids: ['BP-RELEASE-AC-006'],
    resource_scope: 'one tenant and cohort named by a platform-scope person',
    duty_separation:
      'a named approver with a verified change receipt, never the drafter',
  };
  const communication: Family = {
    requirement_id: 'BP-COMMS-PROVIDER-CHANNEL-001',
    acceptance_ids: ['BP-BLUEPRINT-0301-R02-AC-001'],
    scope_kind: 'TENANT_SCHOOL',
    authentication_class: 'USER',
    data_class: 'TENANT_RECORD',
    audit_policy: 'atomic-write-and-audit-row-no-recipient-identifiers',
    recovery_path:
      'the same intent returns the first result; a new version supersedes',
    resource_scope: 'one school of the session tenant',
    duty_separation: 'a school-named approver publishes, never the drafter',
  };
  const row = (
    family: Family,
    id: string,
    binding: string,
    purpose: string,
    ...gates: string[]
  ): CatalogueEntry => {
    const write = binding.startsWith('POST ');
    return {
      catalogue_operation_id: id,
      operation_class: 'BUSINESS_HTTP',
      artifact_member: BACKEND_ARTIFACT_MEMBER,
      binding,
      client_versions: [],
      ...family,
      // A platform row has no execution definition yet, so it is refused outright
      // in a release-restricted runtime.
      ...(family.scope_kind === 'CONTROL_PLANE' ? { deny_only: true } : {}),
      duty_separation: /\.(approve|publish|sign)$/.test(id)
        ? family.duty_separation
        : 'one authorised actor; this operation decides no draft',
      dependencies: [],
      effect_class: write ? 'ZERO_OR_ONE' : 'NONE',
      idempotency: write ? 'INTENT_ID' : 'NONE',
      gates: ['supabase-session', ...gates, 'manifest-admission'],
      signals: [DENIAL_SIGNAL],
      purpose,
      projection: 'declared response fields only; no request digest or intent',
      effect_time_revalidation: ['ENTITLEMENT', 'RELATIONSHIP', 'PROFILE'],
      semantic_digest: `sem.v1:${id}`,
    };
  };
  const platformRules = 'access/duty-rules/platform/drafts';
  const schoolRules = 'access/duty-rules/school/drafts';
  const cells = 'profile/cells';
  const memberships = 'control/cohort-memberships';
  const audiences = 'communication/audiences';
  const quiet = 'communication/quiet-hours-policies';
  return [
    row(
      dutyPlatform,
      'access.duty_rules.platform.draft_list',
      `GET /api/v1/${platformRules}`,
      'read platform duty-rule drafts and their state',
      'live-platform-operator',
    ),
    row(
      dutyPlatform,
      'access.duty_rules.platform.draft',
      `POST /api/v1/${platformRules}`,
      'draft a platform duty-rule version',
      'live-platform-operator',
      'recent-reauth',
    ),
    row(
      dutyPlatform,
      'access.duty_rules.platform.approve',
      `POST /api/v1/${platformRules}/:id/approvals`,
      'approve a platform duty-rule draft',
      'live-platform-operator',
      'recent-reauth',
    ),
    row(
      dutyPlatform,
      'access.duty_rules.platform.publish',
      `POST /api/v1/${platformRules}/:id/publications`,
      'publish an approved platform duty-rule version',
      'live-platform-operator',
      'recent-reauth',
    ),
    row(
      dutySchool,
      'access.duty_rules.school.draft_list',
      `GET /api/v1/${schoolRules}`,
      'read a school’s duty-rule drafts and their state',
      'school-drafter-or-named-approver',
    ),
    row(
      dutySchool,
      'access.duty_rules.school.draft',
      `POST /api/v1/${schoolRules}`,
      'draft a school duty-rule version',
      'school-drafting-authority',
      'recent-reauth',
    ),
    row(
      dutySchool,
      'access.duty_rules.school.approve',
      `POST /api/v1/${schoolRules}/:id/approvals`,
      'approve a school duty-rule draft',
      'school-named-approver',
      'recent-reauth',
    ),
    row(
      dutySchool,
      'access.duty_rules.school.publish',
      `POST /api/v1/${schoolRules}/:id/publications`,
      'publish an approved school duty-rule version',
      'school-named-approver',
      'recent-reauth',
    ),
    row(
      releaseEvidence,
      'security.release_evidence.record',
      'POST /api/v1/security/release-evidence',
      'append one release evidence record',
      'release-evidence-producer',
    ),
    row(
      profileCells,
      'profile.cells.draft',
      `POST /api/v1/${cells}/drafts`,
      'draft a profile cell set',
      'named-platform-drafter',
    ),
    row(
      profileCells,
      'profile.cells.publish',
      `POST /api/v1/${cells}/drafts/:draftId/publication`,
      'publish a profile cell set as the next version',
      'named-platform-approver',
    ),
    row(
      profileCells,
      'profile.cells.draft_list',
      `GET /api/v1/${cells}/drafts`,
      'read profile cell drafts',
      'named-platform-drafter-or-approver',
    ),
    row(
      profileCells,
      'profile.cells.publication_list',
      `GET /api/v1/${cells}/publications`,
      'read profile cell publications',
      'named-platform-drafter-or-approver',
    ),
    row(
      cohortMembership,
      'release.cohort_membership.draft',
      `POST /api/v1/${memberships}/drafts`,
      'draft a cohort membership change',
      'named-platform-drafter',
    ),
    row(
      cohortMembership,
      'release.cohort_membership.publish',
      `POST /api/v1/${memberships}/drafts/:draftId/publication`,
      'publish a cohort membership change',
      'named-platform-approver',
      'verified-change-receipt',
    ),
    row(
      cohortMembership,
      'release.cohort_membership.draft_list',
      `GET /api/v1/${memberships}/drafts`,
      'read cohort membership drafts',
      'named-platform-drafter-or-approver',
    ),
    row(
      cohortMembership,
      'release.cohort_membership.version_list',
      `GET /api/v1/${memberships}/versions`,
      'read cohort membership versions',
      'named-platform-drafter-or-approver',
    ),
    // Own pending id (ledger BM-296): the signed change picker of FR-013 AC5.
    {
      ...row(
        cohortMembership,
        'release.cohort_membership.signed_change_list',
        `GET /api/v1/${memberships}/drafts/:draftId/signed-changes`,
        'choose the signed change that publishes a membership draft',
        'named-platform-drafter-or-approver',
      ),
      requirement_id: 'release.cohort_membership.signed_change_list',
      acceptance_ids: ['release.cohort_membership.signed_change_list'],
    },
    row(
      communication,
      'communication.audience.draft',
      `POST /api/v1/${audiences}/drafts`,
      'draft a purpose-bound audience',
      'communication-dispatch-capability',
    ),
    row(
      communication,
      'communication.audience.publish',
      `POST /api/v1/${audiences}/drafts/:id/publish`,
      'publish an audience a second person drafted',
      'school-named-approver',
    ),
    row(
      communication,
      'communication.audience.draft_list',
      `GET /api/v1/${audiences}/drafts`,
      'read a school’s audience drafts',
      'named-approver-or-author',
    ),
    row(
      communication,
      'communication.audience.draft_member_list',
      `GET /api/v1/${audiences}/drafts/:id/members`,
      'read the members of an audience draft',
      'named-approver-or-author',
    ),
    row(
      {
        ...communication,
        requirement_id: 'BP-COMMS-AUDIENCE-CANDIDATE-LIST-001',
        acceptance_ids: ['BP-COMMS-AUDIENCE-CANDIDATE-LIST-AC-001'],
      },
      'communication.audience.candidates.list',
      `GET /api/v1/${audiences}/member-candidates`,
      'list who a draft of one purpose may name',
      'communication-dispatch-capability',
    ),
    row(
      communication,
      'communication.audience.list',
      `GET /api/v1/${audiences}`,
      'read a school’s published audiences',
      'named-approver-or-author',
    ),
    row(
      communication,
      'communication.quiet_hours.draft',
      `POST /api/v1/${quiet}/drafts`,
      'draft a school quiet-hours policy',
      'communication-dispatch-capability',
    ),
    row(
      communication,
      'communication.quiet_hours.sign',
      `POST /api/v1/${quiet}/drafts/:id/sign`,
      'sign a quiet-hours policy a second person drafted',
      'school-named-approver',
    ),
    row(
      communication,
      'communication.quiet_hours.draft_list',
      `GET /api/v1/${quiet}/drafts`,
      'read a school’s quiet-hours drafts',
      'named-approver-or-author',
    ),
    row(
      communication,
      'communication.quiet_hours.list',
      `GET /api/v1/${quiet}`,
      'read a school’s signed quiet-hours policies',
      'named-approver-or-author',
    ),
  ];
}

// Feature 36 J035/J036/J041–J043. No release admission or deletion execution.
function tenantLifecycleEntries(): CatalogueEntry[] {
  const entry = (
    id: string,
    path: string,
    requirement: string,
    purpose: string,
    projection: string,
  ): CatalogueEntry => {
    const read = id.endsWith('.read');
    return {
      catalogue_operation_id: id,
      operation_class: 'BUSINESS_HTTP',
      artifact_member: 'backend',
      binding: `${read ? 'GET' : 'POST'} /api/v1/platform/tenants/:tenantId/${path}`,
      client_versions: [],
      requirement_id: requirement === id ? id : `${requirement}-001`,
      acceptance_ids: [
        requirement === id ? `${id}-AC-001` : `${requirement}-AC-001`,
      ],
      scope_kind: 'TENANT',
      authentication_class: 'USER',
      dependencies: [],
      data_class: 'TENANT_RECORD',
      effect_class: read ? 'NONE' : 'ZERO_OR_ONE',
      idempotency: read ? 'NONE' : 'INTENT_ID',
      gates: [
        'supabase-session',
        'recorded-tenant-owner',
        ...(id === 'platform.tenant.cancel' ||
        id === 'platform.tenant.delete' ||
        id === 'tenant.cancellation.read'
          ? ['tenant-lifecycle-step-up']
          : []),
        read ? 'read-only' : 'intent-idempotency',
        'manifest-admission',
      ],
      audit_policy: read
        ? 'denial-audited-no-payload'
        : 'mutation-and-denial-audited',
      signals: ['operation_gate_denied_total'],
      recovery_path: read
        ? 'repeat the read with the last returned cursor'
        : 'retry the same intent and payload for the verified tenant',
      purpose,
      resource_scope: 'path tenant must equal the verified session tenant',
      duty_separation:
        'live recorded owner only; no role label confers authority',
      projection,
      effect_time_revalidation: ['RELATIONSHIP', 'PROFILE'],
      deny_only: true,
      semantic_digest: `sem.v1:${id}`,
    };
  };
  return [
    // J035/J041/J042: pending registration, no release admission.
    // merge-receipts/verifier-owner-claims-ee215018e4.json
    // supervisor ruling 2026-12-23, owner confirms before main
    entry(
      'tenant.cancellation.read',
      'cancellations',
      'tenant.cancellation.read',
      'review current approved terms and cancellable subscription',
      'tenant name, subscription, policy version, earliest end and retained paths',
    ),
    entry(
      'tenant.slug.read',
      'slug-claims',
      'tenant.slug.read',
      'resume live address claims',
      'paged own addresses and expiry',
    ),
    entry(
      'tenant.domain.read',
      'domain-claims',
      'tenant.domain.read',
      'resume live domain claims',
      'paged own domains and outstanding public challenges',
    ),
    entry(
      'tenant.slug.confirm',
      'slug-claims/:claimId/confirm',
      'tenant.slug.confirm',
      'confirm one owned slug claim',
      'own slug claim after transition',
    ),
    entry(
      'tenant.slug.release',
      'slug-claims/:claimId/release',
      'tenant.slug.release',
      'release one owned slug claim',
      'own slug claim after transition',
    ),
    entry(
      'tenant.domain.verify',
      'domain-claims/:claimId/verify',
      'tenant.domain.verify',
      'verify one owned domain claim',
      'own domain claim after transition',
    ),
    entry(
      'tenant.domain.rotate',
      'domain-claims/:claimId/rotate',
      'tenant.domain.rotate',
      'rotate one owned domain claim',
      'own domain claim after transition',
    ),
    entry(
      'tenant.domain.remove',
      'domain-claims/:claimId/remove',
      'tenant.domain.remove',
      'remove one owned domain claim',
      'own domain claim after transition',
    ),
    entry(
      'platform.tenant.cancel',
      'cancellations',
      'BP-TENANT-CANCEL',
      'schedule cancellation under approved terms without deleting data',
      'cancellation schedule, retained paths and billing stop state',
    ),
    entry(
      'tenant.lifecycle.read',
      'lifecycle',
      'BP-TENANT-CANCEL',
      'review service history including cancellation and recovery events',
      'paged owner timeline without school content',
    ),
    entry(
      'tenant.slug.claim',
      'slug-claims',
      'BP-TENANT-SLUG-CLAIM',
      'reserve an organization address without conferring access',
      'own slug reservation and expiry',
    ),
    entry(
      'tenant.domain.claim',
      'domain-claims',
      'BP-TENANT-DOMAIN-VERIFY',
      'request a domain challenge without conferring access',
      'own domain claim and challenge reference',
    ),
    entry(
      'platform.tenant.delete',
      'deletion-plans',
      'BP-TENANT-DELETE',
      'inventory a dry-run plan only; retain and restrict at launch',
      'owner plan and per-store outcomes; never execution authority',
    ),
  ];
}

/**
 * Legacy generic table sync (spec API table). Catalogued so the binding is
 * known and classed, never so it can run: FIRST_SCHOOL_PORTAL_V1 and every
 * other profile leave these ids unadmitted (SC-003).
 */
function legacySync(
  id: string,
  binding: string,
  effect: CatalogueEntry['effect_class'],
  bound?: number,
): CatalogueEntry[] {
  return [
    {
      catalogue_operation_id: id,
      operation_class: 'GENERIC_SYNC',
      artifact_member: BACKEND_ARTIFACT_MEMBER,
      binding,
      client_versions: [],
      requirement_id: 'BP-RELEASE-OPERATIONS-001',
      acceptance_ids: ['BP-RELEASE-AC-005'],
      scope_kind: 'TENANT_SCHOOL_RESOURCE',
      authentication_class: 'USER',
      dependencies: [],
      data_class: 'TENANT_RECORD',
      effect_class: effect,
      ...(bound === undefined ? {} : { effect_bound: bound }),
      idempotency: effect === 'NONE' ? 'NONE' : 'INTENT_ID',
      gates: [
        'supabase-session',
        'sync-tenant-scope',
        'manifest-admission',
        'legacy-profile-enable',
      ],
      audit_policy: 'denial-audited-no-payload',
      signals: [DENIAL_SIGNAL],
      recovery_path:
        'retired; client compatibility window then route removal (LB-18)',
      purpose: 'legacy generic table sync (retired; never admitted)',
      resource_scope:
        'caller tenant and leaf school rows of an allowlisted table',
      duty_separation: 'none admitted; typed per-journey operations replace it',
      projection: 'none while denied',
      effect_time_revalidation: ['ENTITLEMENT', 'RELATIONSHIP', 'PROFILE'],
      boot_rule: 'MANIFEST_ADMITTED',
      semantic_digest: `sem.v1:${id}`,
    },
  ];
}

function hireExistingMemberEntries(): CatalogueEntry[] {
  // PENDING REGISTRATION (ledger BM-070): no register row names this act yet.
  const shared = {
    operation_class: 'BUSINESS_HTTP',
    artifact_member: 'backend',
    client_versions: [],
    requirement_id: 'BP-EMPLOYMENT-HIRE-001',
    acceptance_ids: ['BP-EMPLOYMENT-HIRE-AC-001'],
    scope_kind: 'TENANT_SCHOOL_RESOURCE',
    authentication_class: 'USER',
    dependencies: [],
    data_class: 'TENANT_EMPLOYMENT_RECORD',
    signals: ['operation_gate_denied_total'],
    effect_time_revalidation: ['ENTITLEMENT', 'RELATIONSHIP', 'PROFILE'],
  } as const;
  return [
    {
      ...shared,
      catalogue_operation_id: 'employment.existing_member.candidates.read',
      binding: 'GET /api/v1/schools/:organizationId/staff-candidates',
      effect_class: 'NONE',
      idempotency: 'NONE',
      gates: [
        'supabase-session',
        'school-administrator-authority',
        'second-factor',
        'read-only',
        'tenant-school-predicate',
        'manifest-admission',
      ],
      audit_policy: 'denial-audited-no-payload',
      recovery_path: 'stateless read; no effect to replay',
      purpose: 'list school members who have no staff record, by name',
      resource_scope:
        'the staff members of one leaf school of the session tenant',
      duty_separation: 'only a current school administrator of that school',
      projection: 'sign-in id and display name only',
      semantic_digest: 'sem.v1:employment.existing_member.candidates.read',
    },
    {
      ...shared,
      catalogue_operation_id: 'employment.existing_member.hire',
      binding: 'POST /api/v1/schools/:organizationId/staff-records',
      effect_class: 'ZERO_OR_ONE',
      idempotency: 'INTENT_ID',
      gates: [
        'supabase-session',
        'school-administrator-authority',
        'second-factor',
        'intent-idempotency',
        'tenant-school-predicate',
        'seat-quota',
        'manifest-admission',
      ],
      audit_policy: 'append-only-employment-audit-fact',
      recovery_path:
        'intent replay returns the first record; a second hire is a typed conflict',
      purpose: 'record one existing school member as staff; grants nothing',
      resource_scope: 'one staff record at the session leaf school',
      duty_separation:
        'only a current school administrator of that school; a hire grants nothing',
      projection: 'the new record id, person id and school id only',
      semantic_digest: 'sem.v1:employment.existing_member.hire',
    },
  ];
}

/**
 * Feature 04 FR-026: the twelve school policy set-up routes. Listed, and
 * admitted by no profile: no boot rule, no release list names these ids or
 * rows, so a release-restricted runtime refuses every one.
 */
function admissionsPolicySetUpEntries(): CatalogueEntry[] {
  return (
    [
      [
        'evidence_criteria',
        'evidence-criteria',
        'APPLICATION-EVIDENCE-REQUEST',
      ],
      ['offer_terms', 'offer-terms', 'ADMISSION-OFFER-ISSUE'],
      ['expiry_policy', 'expiry-policy', 'APPLICATION-EXPIRE'],
      ['capacity', 'capacity', 'ADMISSION-CAPACITY-RESERVE'],
    ] as const
  ).flatMap(([family, slug, row]) => {
    const base = `/api/v1/admissions/schools/:organizationId/${slug}`;
    const words = family.replace('_', ' ');
    return (
      [
        ['record.list', `GET ${base}/records`],
        ['record.create', `POST ${base}/records`],
        ['version.publish', `POST ${base}/publications`],
      ] as const
    ).map(([act, binding]): CatalogueEntry => {
      const id = `admissions.${family}.${act}`;
      const read = act === 'record.list';
      return {
        catalogue_operation_id: id,
        operation_class: 'BUSINESS_HTTP',
        artifact_member: BACKEND_ARTIFACT_MEMBER,
        binding,
        client_versions: [],
        requirement_id: `BP-${row}-001`,
        acceptance_ids: [`BP-${row}-AC-001`],
        scope_kind: 'TENANT_SCHOOL_RESOURCE',
        authentication_class: 'USER',
        dependencies: [],
        data_class: 'TENANT_RECORD',
        effect_class: read ? 'NONE' : 'ZERO_OR_ONE',
        idempotency: read ? 'NONE' : 'INTENT_ID',
        gates: [
          'supabase-session',
          'named-approver-grant',
          read ? 'read-only' : 'intent-idempotency',
          ...(act === 'version.publish' ? ['recent-reauth'] : []),
          'tenant-school-predicate',
          'manifest-admission',
        ],
        audit_policy: read
          ? 'denial-audited-no-payload'
          : 'state-change-audited',
        signals: [DENIAL_SIGNAL],
        recovery_path: read
          ? 'repeat the read'
          : 'replay the same intent_id; a stored version is never changed',
        purpose: {
          'record.list': `list the recorded ${words} values of one school`,
          'record.create': `record the ${words} values the caller authored`,
          'version.publish': `publish ${words} values another person wrote`,
        }[act],
        resource_scope: 'one leaf school (path) of the session tenant',
        duty_separation:
          act === 'version.publish'
            ? 'the school-named publisher is never the person who wrote the values'
            : 'a person the school currently names for this family; a role name grants nothing',
        projection: 'the declared fields of the record or version only',
        effect_time_revalidation: ['ENTITLEMENT', 'RELATIONSHIP', 'PROFILE'],
        semantic_digest: `sem.v1:${id}`,
      };
    });
  });
}

function progressionPolicyEntries(): CatalogueEntry[] {
  // PENDING REGISTRATION (ledger BM-111): no register row names this act yet.
  const shared = {
    operation_class: 'BUSINESS_HTTP',
    artifact_member: 'backend',
    client_versions: [],
    requirement_id: 'BP-PROGRESSION-POLICY-001',
    acceptance_ids: ['BP-PROGRESSION-POLICY-AC-001'],
    scope_kind: 'TENANT_SCHOOL_RESOURCE',
    authentication_class: 'USER',
    dependencies: [],
    data_class: 'TENANT_ACADEMIC_RECORD',
    signals: ['operation_gate_denied_total'],
    effect_time_revalidation: ['ENTITLEMENT', 'RELATIONSHIP', 'PROFILE'],
    resource_scope: 'the policy versions of the session leaf school',
  } as const;
  const write = (id: string, path: string, purpose: string, duty: string) => ({
    ...shared,
    catalogue_operation_id: id,
    binding: `POST /api/v1/progression/policy-versions${path}`,
    effect_class: 'ZERO_OR_ONE' as const,
    idempotency: 'INTENT_ID' as const,
    gates: [
      'supabase-session',
      'school-named-approver',
      'intent-idempotency',
      'tenant-school-predicate',
      'manifest-admission',
    ],
    audit_policy: 'append-only-record-and-audit-fact',
    recovery_path: 'intent replay returns the first answer',
    purpose,
    duty_separation: duty,
    projection: 'the declared policy version fields only',
    semantic_digest: `sem.v1:${id}`,
  });
  const read = (id: string, path: string, purpose: string) => ({
    ...shared,
    catalogue_operation_id: id,
    binding: `GET /api/v1/progression/policy-versions${path}`,
    effect_class: 'NONE' as const,
    idempotency: 'NONE' as const,
    gates: [
      'supabase-session',
      'school-named-approver',
      'read-only',
      'tenant-school-predicate',
      'manifest-admission',
    ],
    audit_policy: 'denial-audited-no-payload',
    recovery_path: 'stateless read; no effect to replay',
    purpose,
    duty_separation: 'a read; no second actor',
    projection: 'the declared policy version fields only',
    semantic_digest: `sem.v1:${id}`,
  });
  return [
    write(
      'progression.policy.version.draft',
      '',
      'draft one school progression policy version',
      'a draft takes effect only when another named person approves it',
    ),
    write(
      'progression.policy.version.approve',
      '/:id/approve',
      "approve another person's drafted policy version",
      'the approver is named by the school and is not the drafter',
    ),
    read(
      'progression.policy.versions.list',
      '',
      'list the policy versions of the school',
    ),
    read(
      'progression.policy.version.read',
      '/:id',
      'read one policy version of the school',
    ),
    // FR-012 (f), PENDING REGISTRATION like the four above.
    {
      ...write(
        'progression.policy.reference.add',
        '',
        'add one rule, evidence, notice or appeal reference of the school',
        'a reference grants nothing; the policy citing it needs a second person',
      ),
      binding: 'POST /api/v1/progression/policy-references',
      resource_scope: 'the policy references of the session leaf school',
      projection: 'the declared reference fields only',
    },
    {
      ...read(
        'progression.policy.references.list',
        '',
        'list the policy references of the school',
      ),
      binding: 'GET /api/v1/progression/policy-references',
      resource_scope: 'the policy references of the session leaf school',
      projection: 'the declared reference fields only',
    },
  ];
}

interface ResearchCatalogueSpec {
  id: string;
  binding: string;
  effect: 'NONE' | 'ZERO_OR_ONE';
  purpose: string;
  projection: string;
  recovery_path: string;
}

/** One school research catalogue operation (feature 77 FR-025 to FR-028). */
function researchCatalogueEntry(spec: ResearchCatalogueSpec): CatalogueEntry {
  const write = spec.effect !== 'NONE';
  return {
    catalogue_operation_id: spec.id,
    operation_class: 'BUSINESS_HTTP',
    artifact_member: BACKEND_ARTIFACT_MEMBER,
    binding: spec.binding,
    client_versions: [],
    requirement_id: 'BP-BLUEPRINT-0595-001',
    acceptance_ids: ['BP-BLUEPRINT-0595-AC-001'],
    scope_kind: 'TENANT_SCHOOL',
    authentication_class: 'USER',
    dependencies: [],
    data_class: 'TENANT_ACADEMIC_RECORD',
    effect_class: spec.effect,
    idempotency: write ? 'INTENT_ID' : 'NONE',
    gates: [
      'supabase-session',
      'school-named-approver',
      'tenant-school-predicate',
      ...(write ? ['intent-idempotency'] : []),
      'manifest-admission',
    ],
    audit_policy: write
      ? 'atomic-research-family-audit-and-fact'
      : 'denial-audited-no-payload',
    signals: [DENIAL_SIGNAL],
    recovery_path: spec.recovery_path,
    purpose: spec.purpose,
    resource_scope: 'one leaf school inside the session tenant',
    duty_separation:
      'the school-named research-catalogue approver only, and another one than the drafter activates; no role, administrator or platform operator',
    projection: spec.projection,
    effect_time_revalidation: ['ENTITLEMENT', 'RELATIONSHIP', 'PROFILE'],
    semantic_digest: `sem.v1:${spec.id}`,
  };
}

function waveBEntries(): CatalogueEntry[] {
  // [id, 'METHOD path', purpose, projection, duty when it differs]
  type Row = readonly [string, string, string, string, string?];
  interface Group {
    readonly requirement: string;
    readonly acceptance: readonly string[];
    readonly scope: CatalogueEntry['scope_kind'];
    readonly authentication: CatalogueEntry['authentication_class'];
    readonly data: string;
    readonly gates: readonly string[];
    readonly resource: string;
    readonly duty: string;
    readonly recovery: string;
    /** A route that only answers a refusal has no effect to declare. */
    readonly refusalOnly?: true;
    readonly writeGates?: readonly string[];
    readonly rows: readonly Row[];
  }
  const school = [
    'supabase-session',
    'release-applicability',
    'tenant-school-predicate',
  ];
  const schoolScope =
    'one school of the caller tenant, derived from the caller membership or the stored record';
  const published =
    'intent replay returns the same record; a stale or already published draft is a typed refusal';
  const groups: readonly Group[] = [
    {
      requirement: 'BP-SECURITY-VISITOR-ENTRY-001',
      acceptance: ['BP-SECURITY-VISITOR-ENTRY-AC-001'],
      scope: 'TENANT_SCHOOL',
      authentication: 'USER',
      data: 'TENANT_SECURITY_CONFIGURATION',
      gates: [...school, 'school-authority'],
      resource: schoolScope,
      duty: 'a visitor-capability holder drafts; a different person the school named publishes',
      recovery: published,
      rows: [
        [
          'security.entry_procedure.draft.create',
          'POST /api/v1/security-ops/entry-procedures/drafts',
          'draft one version of the school entry procedure',
          'the stored draft',
        ],
        [
          'security.entry_procedure.publish',
          'POST /api/v1/security-ops/entry-procedures/drafts/:draftId/publish',
          'publish one entry procedure draft as the named approver',
          'the publication record',
        ],
        [
          'security.entry_procedure.draft.read',
          'GET /api/v1/security-ops/entry-procedures/drafts',
          'list the entry procedure drafts of the school',
          'a bounded page of drafts',
        ],
        [
          'security.entry_procedure.version.read',
          'GET /api/v1/security-ops/entry-procedures/versions',
          'list the published entry procedure versions of the school',
          'a bounded page of versions',
        ],
        [
          'security.entry_procedure.in_force.read',
          'GET /api/v1/security-ops/entry-procedures/in-force',
          'read the entry procedure the school uses now',
          'the version in force or a not-available state',
        ],
      ],
    },
    {
      requirement: 'BP-SECURITY-OPERATION-PRIVACY-001',
      acceptance: ['BP-SECURITY-OPERATION-PRIVACY-AC-001'],
      scope: 'TENANT_SCHOOL',
      authentication: 'USER',
      data: 'TENANT_SECURITY_CONFIGURATION',
      gates: [...school, 'school-authority'],
      resource: schoolScope,
      duty: 'a record-capability holder drafts; a different person the school named publishes',
      recovery: published,
      rows: [
        [
          'security.retention_policy.draft.create',
          'POST /api/v1/security-ops/retention-policies/drafts',
          'draft one retention policy version with a period the school enters',
          'the stored draft',
        ],
        [
          'security.retention_policy.publish',
          'POST /api/v1/security-ops/retention-policies/drafts/:draftId/publish',
          'publish one retention policy draft as the named approver',
          'the publication record',
        ],
        [
          'security.retention_policy.draft.read',
          'GET /api/v1/security-ops/retention-policies/drafts',
          'list the retention policy drafts of the school',
          'a bounded page of drafts',
        ],
        [
          'security.retention_policy.version.read',
          'GET /api/v1/security-ops/retention-policies/versions',
          'list the published retention policy versions of one record kind',
          'a bounded page of versions',
        ],
        [
          'security.retention_policy.in_force.read',
          'GET /api/v1/security-ops/retention-policies/in-force',
          'read the retention policy in force for one record kind',
          'the version in force or a not-available state',
        ],
      ],
    },
    {
      requirement: 'BP-FACILITY-WORK-ORDER-001',
      acceptance: ['BP-FACILITY-WORK-ORDER-AC-001'],
      scope: 'TENANT_SCHOOL_RESOURCE',
      authentication: 'USER',
      data: 'TENANT_SECURITY_RECORD',
      gates: [...school, 'school-authority'],
      resource: schoolScope,
      duty: 'a current school appointment decides; the appointee never appoints themselves',
      recovery:
        'intent replay returns the same record; a stale version is refused',
      rows: [
        [
          'facility.workorder_type.publish',
          'POST /api/v1/security-ops/work-order-types',
          'publish the next version of one work-order type',
          'the published type version',
          'one appointed person publishes; no second approver is named',
        ],
        [
          'facility.workorder_type.read',
          'GET /api/v1/security-ops/work-order-types',
          'list the work-order type versions of the school',
          'a bounded page of versions',
        ],
        [
          'facility.workorder.safety.record',
          'POST /api/v1/security-ops/work-orders/:id/safety-decisions',
          'record or correct one site-safety decision',
          'the appended decision',
          'an appointed holder who is not the assignee or completer; the order creator is not yet excluded',
        ],
        [
          'facility.workorder.safety.read',
          'GET /api/v1/security-ops/work-orders/:id/safety-decisions',
          'read the safety decision history of one work order',
          'a bounded page of decisions',
        ],
      ],
    },
    {
      requirement: 'BP-SECURITY-ROUND-001',
      acceptance: ['BP-SECURITY-ROUND-AC-001'],
      scope: 'TENANT_SCHOOL_RESOURCE',
      authentication: 'USER',
      data: 'TENANT_SECURITY_RECORD',
      gates: [...school, 'school-named-approver'],
      resource: schoolScope,
      duty: 'a named approver who is not the assigned officer',
      recovery: 'intent replay returns the same assignment or revocation',
      rows: [
        [
          'security.round.assignment.issue',
          'POST /api/v1/security-ops/round-appointments',
          'assign one officer to one guard round',
          'the assignment id and replay outcome',
        ],
        [
          'security.round.assignment.read',
          'GET /api/v1/security-ops/round-appointments',
          'list the round assignments of the school for approvers',
          'a bounded page of assignments',
        ],
        [
          'security.round.assignment.revoke',
          'POST /api/v1/security-ops/round-appointments/:id/revoke',
          'append the revocation of one round assignment',
          'the revocation and replay outcome',
        ],
        [
          'security.round.assignment.reassign',
          'POST /api/v1/security-ops/round-appointments/:id/reassign',
          'revoke and reassign one round in one transaction',
          'the revocation and the new assignment id',
        ],
      ],
    },
    {
      requirement: 'BP-BLUEPRINT-0414-001',
      acceptance: ['BP-BLUEPRINT-0414-AC-001'],
      scope: 'TENANT_SCHOOL',
      authentication: 'USER',
      data: 'TENANT_OPERATION_EVIDENCE',
      gates: [...school, 'school-named-approver'],
      writeGates: ['evidence-pipeline'],
      resource: schoolScope,
      duty: 'a named collector who did not produce the evidence',
      recovery:
        'intent replay returns the same publication; a correction supersedes',
      rows: [
        [
          'audit.operation_evidence.publish',
          'POST /api/v1/audit/operation-evidence/publications',
          'publish one validated, artifact-bound evidence link',
          'the publication without digests or scope columns',
        ],
        [
          'audit.operation_evidence.read',
          'GET /api/v1/audit/operation-evidence/publications',
          'list the evidence publications of the school',
          'a bounded page without digests or scope columns',
        ],
      ],
    },
    {
      requirement: 'BP-REPORT-CARD-ISSUE-001',
      acceptance: ['BP-REPORT-CARD-ISSUE-AC-001'],
      scope: 'TENANT_SCHOOL_RESOURCE',
      authentication: 'USER',
      data: 'TENANT_ACADEMIC_RECORD',
      gates: [...school, 'school-authority'],
      resource: schoolScope,
      duty: 'the preparer, issuer or recipient never approves or records their own work',
      recovery:
        'intent replay returns the same record; a concurrent decision asks for a retry',
      rows: [
        [
          'reportcard.delivery.policy.draft.create',
          'POST /api/v1/report-cards/deliveries/policy-drafts',
          'save one delivery policy draft',
          'the stored draft',
        ],
        [
          'reportcard.delivery.policy.draft.read',
          'GET /api/v1/report-cards/deliveries/policy-drafts',
          'list the delivery policy drafts of the school',
          'a bounded page of drafts',
        ],
        [
          'reportcard.delivery.policy.publish',
          'POST /api/v1/report-cards/deliveries/policy-versions',
          'publish one stored delivery policy draft',
          'the published policy version',
        ],
        [
          'reportcard.delivery.policy.version.read',
          'GET /api/v1/report-cards/deliveries/policy-versions',
          'list the delivery policy versions of the school',
          'a bounded page of versions',
        ],
        [
          'reportcard.delivery.observation.record',
          'POST /api/v1/report-cards/deliveries/observations',
          'record a pending or failed delivery observation of one issue',
          'the observation without recipient identity',
        ],
        [
          'reportcard.delivery.observation.read',
          'GET /api/v1/report-cards/deliveries/observations',
          'list the delivery observations of one issue',
          'a bounded page of observations',
        ],
      ],
    },
    {
      requirement: 'BP-PWA-OFFLINE-BOUNDARY-001',
      acceptance: [
        'BP-PWA-OFFLINE-BOUNDARY-AC-001',
        'BP-NATIVE-OFFLINE-BOUNDARY-AC-001',
      ],
      scope: 'TENANT_SCHOOL',
      authentication: 'USER',
      data: 'NO_TENANT_DATA',
      gates: ['supabase-session', 'release-applicability', 'counsel-policy'],
      resource: 'no record; the request takes no value',
      duty: 'none admitted until counsel decides the retention basis',
      recovery: 'no effect; the refusal repeats',
      refusalOnly: true,
      rows: [
        [
          'offline.boundary.manifest.publish',
          'POST /api/v1/offline/boundaries',
          'refuse publication of a surface boundary',
          'a refusal only',
        ],
      ],
    },
  ];
  return groups.flatMap((group) =>
    group.rows.map(([id, binding, purpose, projection, duty]) => {
      const writes = binding.startsWith('POST ') && !group.refusalOnly;
      return {
        catalogue_operation_id: id,
        operation_class: 'BUSINESS_HTTP',
        artifact_member: BACKEND_ARTIFACT_MEMBER,
        binding,
        client_versions: [],
        requirement_id: group.requirement,
        acceptance_ids: group.acceptance,
        scope_kind: group.scope,
        authentication_class: group.authentication,
        dependencies: [],
        data_class: group.data,
        effect_class: writes ? 'ZERO_OR_ONE' : 'NONE',
        idempotency: writes ? 'INTENT_ID' : 'NONE',
        gates: [
          ...group.gates,
          ...(writes
            ? ['intent-idempotency', ...(group.writeGates ?? [])]
            : []),
          'manifest-admission',
        ],
        audit_policy: 'denial-audited-no-payload',
        signals: [DENIAL_SIGNAL],
        recovery_path:
          writes || group.refusalOnly ? group.recovery : 'repeat the read',
        purpose,
        resource_scope: group.resource,
        duty_separation:
          duty ??
          (writes || group.refusalOnly
            ? group.duty
            : 'a read; it names no second actor'),
        projection,
        effect_time_revalidation: ['RELATIONSHIP', 'PROFILE'],
        semantic_digest: `sem.v1:${id}`,
      };
    }),
  );
}

// Feature 67 FR-013.a to FR-013.c and feature 69 FR-002.a: governed LMS records.
// PENDING REGISTRATION: each cites its own id and is on no release list.
function lmsGovernedRecordEntries(): CatalogueEntry[] {
  const row = (
    id: string,
    binding: string,
    purpose: string,
    duty: string,
    projection: string,
  ): CatalogueEntry => {
    const read = binding.startsWith('GET ');
    return {
      catalogue_operation_id: id,
      operation_class: 'BUSINESS_HTTP',
      artifact_member: 'backend',
      binding,
      client_versions: [],
      requirement_id: id,
      acceptance_ids: [id],
      scope_kind: 'TENANT_SCHOOL_RESOURCE',
      authentication_class: 'USER',
      dependencies: [],
      data_class: 'TENANT_ACADEMIC_RECORD',
      effect_class: read ? 'NONE' : 'ZERO_OR_ONE',
      idempotency: read ? 'NONE' : 'INTENT_ID',
      gates: [
        'supabase-session',
        'school-capability-or-named-approver',
        'tenant-school-predicate',
        read ? 'read-only' : 'intent-idempotency',
        'manifest-admission',
      ],
      audit_policy: read
        ? 'denial-audited-no-payload'
        : 'append-only-versioned-record',
      signals: ['operation_gate_denied_total'],
      recovery_path: read
        ? 'stateless read; no effect to replay'
        : 'repeat the same intent and body; the recorded result is returned',
      purpose,
      resource_scope:
        'governed LMS records of one school of the session tenant',
      duty_separation: duty,
      projection,
      effect_time_revalidation: ['ENTITLEMENT', 'RELATIONSHIP', 'PROFILE'],
      semantic_digest: `sem.v1:${id}`,
    };
  };
  const drafter = 'the drafter never publishes the draft';
  const record = 'the governed record fields';
  return [
    row(
      'lms.discussion.hold.draft',
      'POST /api/v1/lms/governed/discussion-holds/drafts',
      'draft a hold on a discussion post or its release',
      drafter,
      record,
    ),
    row(
      'lms.discussion.retention_plan.draft',
      'POST /api/v1/lms/governed/discussion-retention/drafts',
      'draft a discussion retention plan version',
      drafter,
      record,
    ),
    row(
      'lms.offline.quiz.proof.draft',
      'POST /api/v1/lms/governed/offline-quiz-proofs/drafts',
      'draft an offline quiz proof receipt',
      drafter,
      record,
    ),
    row(
      'lms.governed.record.publish',
      'POST /api/v1/lms/governed/:family/drafts/:draftId/publication',
      "publish another person's draft",
      'only the person the school named for the family, never the drafter',
      record,
    ),
    row(
      'lms.governed.record.list',
      'GET /api/v1/lms/governed/:family/records',
      'list the governed records of one school, pages of 50',
      'a drafter or a named approver of the family',
      record,
    ),
    row(
      'lms.governed.record.post_options',
      'GET /api/v1/lms/governed/:family/contributions',
      'list the discussion posts a record can name, pages of 50',
      'a drafter or a named approver of the family',
      'post id, forum title, author name and time; never the text',
    ),
  ];
}

// Feature 36 FR-013 to FR-017a; kept equal to fragments/tenant-owner-lifecycle.
function tenantOwnerLifecycleEntries(): CatalogueEntry[] {
  // PENDING REGISTRATION (ledger BM-074): no register row carries these ids.
  const row = (
    id: string,
    binding: string,
    purpose: string,
    resources: string,
    projection: string,
  ): CatalogueEntry => {
    const read = binding.startsWith('GET ');
    return {
      catalogue_operation_id: id,
      operation_class: 'BUSINESS_HTTP',
      artifact_member: 'backend',
      binding,
      client_versions: [],
      requirement_id: id,
      acceptance_ids: [id],
      // The only authority is the tenant owner's: tenant-wide, over its schools.
      scope_kind: 'TENANT',
      authentication_class: 'USER',
      dependencies: [],
      data_class: 'TENANT_RECORD',
      effect_class: read ? 'NONE' : 'ZERO_OR_ONE',
      idempotency: read ? 'NONE' : 'INTENT_ID',
      gates: [
        'supabase-session',
        'recorded-tenant-owner',
        'tenant-lifecycle-step-up',
        'tenant-school-predicate',
        read ? 'read-only' : 'intent-idempotency',
        'manifest-admission',
      ],
      audit_policy: read
        ? 'denial-audited-no-payload'
        : 'mutation-and-denial-audited',
      signals: ['operation_gate_denied_total'],
      recovery_path: read
        ? 'stateless read; no effect to replay'
        : 'repeat the same intent and body; the recorded result is returned',
      purpose,
      resource_scope: resources,
      duty_separation:
        'the live recorded tenant owner only; a role label alone grants nothing',
      projection,
      effect_time_revalidation: ['RELATIONSHIP', 'PROFILE'],
      semantic_digest: `sem.v1:${id}`,
    };
  };
  return [
    row(
      'organization.school.create',
      'POST /api/v1/organization/schools',
      'create a school and its profile under a group of the session tenant',
      'one group of the session tenant and the one new school under it',
      'the created school pair and its creation fact',
    ),
    row(
      'organization.school.rename',
      'POST /api/v1/organization/schools/:id/name-versions',
      'append a display-name version of one school',
      'one school of the session tenant within the caller school scope',
      'the appended name version',
    ),
    row(
      'organization.school.archive',
      'POST /api/v1/organization/schools/:id/archive',
      'archive one school of a group and keep its history',
      'one school of the session tenant within the caller school scope',
      'the archive fact',
    ),
    row(
      'organization.school.move',
      'POST /api/v1/organization/schools/:id/move',
      'move one school to another group of the same tenant',
      'one school, its source group and destination group, all of the session tenant',
      'the move fact',
    ),
    row(
      'organization.school.topology_read',
      'GET /api/v1/organization/school-topology',
      'list the groups and schools the move and transfer screen chooses from',
      'organizations of the session tenant within the caller school scope, pages of at most 100',
      'id, name, type, parent and archive instant',
    ),
    row(
      'organization.staff.transfer',
      'POST /api/v1/organization/staff-transfers',
      'move one staff assignment between sibling schools',
      'one staff member and two sibling schools of the session tenant',
      'the transfer transition',
    ),
    row(
      'organization.staff.transfer_candidates_read',
      'GET /api/v1/organization/staff-transfers/candidates',
      'list the staff of the source school to choose who is transferred',
      'one school of the session tenant within the caller school scope, at most 100 rows',
      'the minimized staff directory fields',
    ),
  ];
}

/**
 * PENDING REGISTRATION (ledger BM-242), feature 09 J009: the recipient link
 * routes and the pickers. Each cites its own id, on no release list, so a
 * release-restricted runtime refuses it. Listing is not enabling.
 */
function commRecipientEntries(): CatalogueEntry[] {
  const row = (
    id: string,
    binding: string,
    requirement: string,
    purpose: string,
    authority: string,
  ): CatalogueEntry => {
    const effect = !binding.startsWith('GET ');
    return {
      catalogue_operation_id: id,
      operation_class: 'BUSINESS_HTTP',
      artifact_member: BACKEND_ARTIFACT_MEMBER,
      binding,
      client_versions: [],
      requirement_id: `BP-${requirement}-001`,
      acceptance_ids: [`BP-${requirement}-AC-001`],
      scope_kind: 'TENANT_SCHOOL',
      authentication_class: 'USER',
      dependencies: [],
      data_class: 'TENANT_COMMUNICATION_RECORD',
      effect_class: effect ? 'ZERO_OR_ONE' : 'NONE',
      idempotency: effect ? 'INTENT_ID' : 'NONE',
      gates: [
        'supabase-session',
        authority,
        effect ? 'intent-idempotency' : 'read-only',
        'tenant-school-predicate',
        'manifest-admission',
      ],
      audit_policy: effect
        ? 'atomic-write-and-audit-row-no-recipient-identifiers'
        : 'denial-audited-no-payload',
      signals: ['operation_gate_denied_total'],
      recovery_path: effect
        ? 'the same intent returns the first result'
        : 'stateless read; no effect to replay',
      purpose,
      resource_scope: 'one school of the session tenant',
      duty_separation: 'one authorised actor; this operation decides no draft',
      projection: 'declared response fields only; no contact detail',
      effect_time_revalidation: ['ENTITLEMENT', 'RELATIONSHIP', 'PROFILE'],
      semantic_digest: `sem.v1:${id}`,
    };
  };
  return [
    row(
      'communication.recipient_link.list',
      'GET /api/v1/communication/recipient-links',
      'COMMS-RECIPIENT-LINK-LIST',
      "list one school's recipient relationships by name and state",
      'school-capability',
    ),
    row(
      'communication.audience.conversation_candidates',
      'GET /api/v1/communication/audiences/conversation-candidates',
      'COMMS-AUDIENCE-CONVERSATION-LIST',
      'list the conversations a drafter may name',
      'school-capability',
    ),
    row(
      'communication.recipient_link.establish',
      'POST /api/v1/communication/recipient-links',
      'COMMS-RECIPIENT-LINK-ESTABLISH',
      'establish one purpose-specific recipient relationship',
      'school-capability',
    ),
    row(
      'communication.recipient_link.change',
      'PATCH /api/v1/communication/recipient-links/:id',
      'COMMS-RECIPIENT-LINK-CHANGE',
      'dispute, narrow or revoke one recipient relationship',
      'school-capability',
    ),
    row(
      'communication.recipient_link.check',
      'GET /api/v1/communication/recipient-links/dispatchable',
      'COMMS-RECIPIENT-LINK-CHECK',
      'recheck whether a relationship permits dispatch',
      'school-capability',
    ),
    row(
      'communication.recipient_link.learner_candidates',
      'GET /api/v1/communication/recipient-links/learner-candidates',
      'COMMS-RECIPIENT-LEARNER-LIST',
      'list the learners a recipient link may be made for',
      'school-capability',
    ),
    row(
      'communication.recipient_link.guardian_candidates',
      'GET /api/v1/communication/recipient-links/guardian-candidates',
      'COMMS-RECIPIENT-GUARDIAN-LIST',
      'list the guardians of one learner to link',
      'school-capability',
    ),
  ];
}

/**
 * Feature 30 AS-GL1: the Grade Levels screen's routes. PENDING REGISTRATION
 * (ledger BM-242): each cites its own id, on no release list, and is deny-only,
 * so a release-restricted runtime refuses it. INTENT_ID is the only value an
 * effectful row may declare: no route here replays an intent id yet, so that
 * must be built before any write is admitted.
 */
function gradeLevelScreenEntry(
  operation: string,
  binding: string,
  requirement: string,
  purpose: string,
  projection: string,
): CatalogueEntry {
  const reads = binding.startsWith('GET ');
  return {
    catalogue_operation_id: operation,
    operation_class: 'BUSINESS_HTTP',
    artifact_member: BACKEND_ARTIFACT_MEMBER,
    binding,
    client_versions: [],
    requirement_id: requirement,
    acceptance_ids: [requirement.replace(/-001$/, '-AC-001')],
    scope_kind: 'TENANT_SCHOOL',
    authentication_class: 'USER',
    dependencies: [],
    data_class: 'TENANT_ACADEMIC_RECORD',
    effect_class: reads ? 'NONE' : 'ZERO_OR_ONE',
    idempotency: reads ? 'NONE' : 'INTENT_ID',
    gates: [
      'supabase-session',
      'tenant-school-predicate',
      'manifest-admission',
    ],
    audit_policy: reads
      ? 'denial-audited-no-payload'
      : 'mutation-and-denial-audited',
    signals: [DENIAL_SIGNAL],
    recovery_path: reads
      ? 'repeat the read after session or grant refresh'
      : operation === 'academic.grade_level.add'
        ? 'a retry with the same intent_id and content gets the first result'
        : 'read the grade-level list before trying again',
    purpose,
    resource_scope: 'grade levels of the caller school scope in one tenant',
    duty_separation: 'no publication or approval is part of this operation',
    projection,
    effect_time_revalidation: ['ENTITLEMENT', 'RELATIONSHIP', 'PROFILE'],
    deny_only: true,
    semantic_digest: `sem.v1:${operation}`,
  };
}

function gradeLevelScreenEntries(): CatalogueEntry[] {
  return [
    gradeLevelScreenEntry(
      'academic.grade_level.list',
      'GET /api/v1/academic/grade-levels',
      'BP-SCHOOL-GRADE-LIST-001',
      'list the grade levels of the schools the caller reads',
      'at most 100 grade levels per page',
    ),
    gradeLevelScreenEntry(
      'academic.grade_level.add',
      'POST /api/v1/academic/grade-levels',
      'BP-SCHOOL-GRADE-ADD-001',
      'create one grade level from the Grade Levels screen',
      'the stored grade level only',
    ),
    gradeLevelScreenEntry(
      'academic.grade_level.read',
      'GET /api/v1/academic/grade-levels/:id',
      'BP-SCHOOL-GRADE-READ-001',
      'read one grade level',
      'one grade level',
    ),
    gradeLevelScreenEntry(
      'academic.grade_level.update',
      'PATCH /api/v1/academic/grade-levels/:id',
      'BP-SCHOOL-GRADE-AMEND-001',
      'change one grade level',
      'the stored grade level only',
    ),
    gradeLevelScreenEntry(
      'academic.grade_level.delete',
      'DELETE /api/v1/academic/grade-levels/:id',
      'BP-SCHOOL-GRADE-REMOVE-001',
      'delete one grade level',
      'the outcome of the deletion only',
    ),
    gradeLevelScreenEntry(
      'academic.grade_level.schools',
      'GET /api/v1/academic/grade-level-schools',
      'BP-SCHOOL-GRADE-SCHOOLS-001',
      'list the schools whose grade levels the caller may set up',
      'at most 100 schools per page, id and name only',
    ),
    // The screen's create records a client audit event; its own pending id.
    {
      ...gradeLevelScreenEntry(
        'security.client_event.record',
        'POST /api/v1/security/events',
        'BP-SECURITY-CLIENT-EVENT-001',
        'record one client-asserted audit event of the signed-in person',
        'the outcome of the write only',
      ),
      scope_kind: 'TENANT',
      data_class: 'TENANT_IDENTITY_RECORD',
      resource_scope: 'the signed-in person inside the session tenant',
      recovery_path:
        'no intent id is replayed: a repeat appends one more event',
    },
  ];
}

function institutionCountrySetupEntries(): CatalogueEntry[] {
  // PENDING REGISTRATION (ledger BM-242): no register row covers these screens.
  // Described, never run: deny_only, and no release list names them.
  type Holder = {
    requirement: string;
    acceptance: string;
    scope_kind: CatalogueEntry['scope_kind'];
    authentication_class: CatalogueEntry['authentication_class'];
    data_class: CatalogueEntry['data_class'];
    authority: string;
    duty: string;
  };
  const institution = {
    requirement: 'BP-INSTITUTION-SETUP-001',
    acceptance: 'BP-INSTITUTION-SETUP-AC-001',
    data_class: 'TENANT_RECORD',
  } as const;
  const country = {
    requirement: 'BP-COUNTRY-PROFILE-SCREEN-001',
    acceptance: 'BP-COUNTRY-PROFILE-SCREEN-AC-001',
  } as const;
  const school: Holder = {
    ...institution,
    scope_kind: 'TENANT_SCHOOL_RESOURCE',
    authentication_class: 'USER',
    authority: 'stored-school-capability',
    duty: 'the named school capability at that school; a role label grants nothing',
  };
  const owner: Holder = {
    ...institution,
    scope_kind: 'TENANT',
    authentication_class: 'USER',
    authority: 'recorded-tenant-owner',
    duty: 'the live recorded tenant owner with step-up only',
  };
  const selection: Holder = {
    ...country,
    scope_kind: 'TENANT_SCHOOL_RESOURCE',
    authentication_class: 'USER',
    data_class: 'TENANT_RECORD',
    authority: 'stored-school-capability',
    duty: 'the named school capability at that school; a role label grants nothing',
  };
  const schoolRead: Holder = {
    ...selection,
    authority: 'school-staff-membership',
    duty: 'a signed-in staff member of that school reads its own selection',
  };
  const catalogue: Holder = {
    ...country,
    scope_kind: 'PUBLICATION',
    authentication_class: 'USER',
    data_class: 'INTERNAL',
    authority: 'authenticated-read',
    duty: 'published versions for anyone signed in; proposals for operators only',
  };
  const nameCheck: Holder = {
    ...catalogue,
    authority: 'authenticated-read',
    duty: 'anyone signed in; it reads no stored record',
  };
  const publisher: Holder = {
    ...country,
    scope_kind: 'PUBLICATION',
    authentication_class: 'CONTROL_PLANE',
    data_class: 'CONTROL_PLANE',
    authority: 'operator-roster',
    duty: 'roster and live operator grant; a second operator publishes',
  };
  const row = (
    id: string,
    binding: string,
    holder: Holder,
    purpose: string,
    resources: string,
    projection: string,
  ): CatalogueEntry => {
    const read =
      binding.startsWith('GET ') || binding.includes('/locale/validate-');
    return {
      catalogue_operation_id: id,
      operation_class: 'BUSINESS_HTTP',
      artifact_member: 'backend',
      binding,
      client_versions: [],
      requirement_id: holder.requirement,
      acceptance_ids: [holder.acceptance],
      scope_kind: holder.scope_kind,
      authentication_class: holder.authentication_class,
      dependencies: [],
      data_class: holder.data_class,
      effect_class: read ? 'NONE' : 'ZERO_OR_ONE',
      idempotency: read ? 'NONE' : 'INTENT_ID',
      gates: [
        'supabase-session',
        holder.authority,
        read ? 'read-only' : 'intent-idempotency',
        'manifest-admission',
      ],
      audit_policy: read
        ? 'denial-audited-no-payload'
        : 'mutation-and-denial-audited',
      signals: ['operation_gate_denied_total'],
      recovery_path: read
        ? 'stateless read; no effect to replay'
        : 'repeat the same intent and body; the recorded result is returned',
      purpose,
      resource_scope: resources,
      duty_separation: holder.duty,
      projection,
      effect_time_revalidation: ['RELATIONSHIP', 'PROFILE'],
      deny_only: true,
      semantic_digest: `sem.v1:${id}`,
    };
  };
  const leaf = 'one school leaf of the session tenant';
  const own = 'the resolved school of the session tenant';
  const platform = 'the platform catalogue; no school or learner record';
  return [
    row(
      'institution.setup.create',
      'POST /api/v1/organization/institutions',
      owner,
      'create a school leaf with its first classification',
      'one new school of the session tenant',
      'the created school pair and taxonomy version',
    ),
    row(
      'institution.taxonomy_draft.save',
      'POST /api/v1/organization/institutions/:id/taxonomy-drafts',
      school,
      'save a classification draft of a school',
      leaf,
      'the draft',
    ),
    row(
      'institution.taxonomy_draft.read',
      'GET /api/v1/organization/institutions/:id/taxonomy-draft',
      school,
      'read the newest classification draft',
      leaf,
      'the draft and current version number',
    ),
    row(
      'institution.taxonomy_version.publish',
      'POST /api/v1/organization/institutions/:id/taxonomy-publications',
      school,
      'publish the classification draft of another person',
      leaf,
      'the taxonomy version',
    ),
    row(
      'institution.taxonomy_version.list',
      'GET /api/v1/organization/institutions/:id/taxonomy-versions',
      school,
      'list the classification versions of a school',
      leaf,
      'one page of versions',
    ),
    row(
      'institution.operation_access.read',
      'GET /api/v1/organization/institutions/:id/operations/:operation/access',
      school,
      'show whether one operation is open for a school',
      leaf,
      'the verdict and its blockers',
    ),
    row(
      'institution.policy_draft.save',
      'POST /api/v1/organization/institutions/:id/policy/drafts',
      school,
      'save a policy draft of a school',
      leaf,
      'the draft',
    ),
    row(
      'institution.policy_draft.read',
      'GET /api/v1/organization/institutions/:id/policy/draft',
      school,
      'read the newest policy draft',
      leaf,
      'the draft and current version number',
    ),
    row(
      'institution.policy_version.publish',
      'POST /api/v1/organization/institutions/:id/policy/publications',
      school,
      'publish the policy draft of another person',
      leaf,
      'the policy version',
    ),
    row(
      'institution.policy_version.list',
      'GET /api/v1/organization/institutions/:id/policy/history',
      school,
      'list the policy versions of a school',
      leaf,
      'one page of versions',
    ),
    row(
      'settings.country_profile.list',
      'GET /api/v1/settings/country-profiles',
      catalogue,
      'list country-profile versions',
      platform,
      'one page of versions',
    ),
    row(
      'settings.country_profile.version_read',
      'GET /api/v1/settings/country-profiles/:code/versions/:version',
      catalogue,
      'read the rules of one country-profile version',
      platform,
      'one version',
    ),
    row(
      'settings.country_profile.selection_read',
      'GET /api/v1/settings/country-profile',
      schoolRead,
      'read the profile version a school uses',
      own,
      'the selection and version summary',
    ),
    row(
      'settings.country_profile.select',
      'PUT /api/v1/settings/country-profile',
      selection,
      'select the profile version a school uses',
      own,
      'the new selection',
    ),
    row(
      'settings.locale.contact_check',
      'POST /api/v1/settings/locale/validate-contact',
      schoolRead,
      'check a phone or address against the selected rules',
      own,
      'the verdict; the value is not stored',
    ),
    row(
      'settings.locale.name_check',
      'POST /api/v1/settings/locale/validate-name',
      nameCheck,
      'check a name without rewriting it',
      'the submitted value only',
      'the verdict; the value is not stored',
    ),
    row(
      'settings.labels.manage',
      'PUT /api/v1/settings/locale/labels',
      selection,
      'publish a purpose-bound label set of a school',
      own,
      'the new label set version',
    ),
    row(
      'platform.country_profile.publish',
      'PUT /api/v1/platform/country-profiles/:code',
      publisher,
      'propose, publish or retire a country-profile version',
      platform,
      'the catalogue version and its event',
    ),
  ];
}
