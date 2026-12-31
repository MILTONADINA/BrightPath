/**
 * FR-014 scope-class check for the feature 14 persistence-contract gate.
 *
 * Every tenant-scoped table carries a NOT NULL tenant_id; a school or resource
 * row also carries the ADR-006 leaf organization_id (NOT NULL: a NULL leaf is
 * never a wildcard); a table without tenant_id must declare an approved closed
 * catalogue class with an owner AND have an independently reviewed
 * authorization contract recorded in REVIEWED_CLOSED_CATALOGUE_CONTRACTS.
 * Omission is never an implicit wildcard. Pure: callers pass parsed facts.
 */

import {
  CLOSED_CATALOGUE_CLASSES,
  classifyTableScope,
  SYSTEM_IDENTITY_EMAIL_TABLES,
  type ScopeClass,
} from '../graph-domain-persistence-policy-helper';
import type { ContractFinding } from './contract-findings.helper';
import type { ScopeClassDeclaration } from './migration-replay.helper';
import { columnOf, type PrismaModelFacts } from './prisma-schema-parser.helper';

export interface ReviewedClosedCatalogueContract {
  table: string;
  scopeClass: ScopeClass;
  /** Path of the reviewed authorization contract (ADR or spec section). */
  contract: string;
  /** Who reviewed it independently of the author. */
  reviewedBy: string;
  reviewedOn: string;
}

/**
 * Independently reviewed closed-catalogue authorization contracts.
 *
 * EMPTY by design: feature 14 names the classes and owners in the migration
 * header but no independent review of any closed-class table is recorded, and
 * neither the spec nor BLUEPRINT.md names the reviewer. Every closed-class
 * table is therefore reported as CLOSED_CLASS_CONTRACT_UNREVIEWED (recorded
 * debt in the baseline) until an entry is added here in a reviewed diff.
 */
export const REVIEWED_CLOSED_CATALOGUE_CONTRACTS: readonly ReviewedClosedCatalogueContract[] =
  [];

/** CTO authorization is limited to slice A's exact store tables, not initiation. */
export const SYSTEM_IDENTITY_EMAIL_STORE_CONTRACTS: readonly ReviewedClosedCatalogueContract[] =
  SYSTEM_IDENTITY_EMAIL_TABLES.map((table) => ({
    table,
    scopeClass: 'SYSTEM_IDENTITY_EMAIL',
    contract:
      'docs/architecture/proposals/EMAIL-SYSTEM-EFFECT.md#durable-intent-effect-and-audit',
    reviewedBy:
      'CTO — explicit slice A store-only authorization in worker assignment',
    reviewedOn: '2026-11-22',
  }));

/**
 * ADR-012 F18 tenant-less custody audit (INV-TENANCY-032). The worker job that wrote the
 * table did not review it: the CTO read the final migration, the two writers and the
 * grants against the contract and recorded the result in
 * docs/evidence/native-custody-unscoped-contract-review-20261202.md. The review covers
 * the authorization contract only; retention and erasure stay open under LB-08.
 */
export const NATIVE_CUSTODY_UNSCOPED_CONTRACTS: readonly ReviewedClosedCatalogueContract[] =
  [
    {
      table: 'native_session_custody_unscoped_events',
      scopeClass: 'CONTROL_PLANE',
      contract:
        'docs/architecture/proposals/NATIVE-CUSTODY-UNSCOPED-CONTRACT.md',
      reviewedBy:
        'CTO — review of the final diff, not the author (docs/evidence/native-custody-unscoped-contract-review-20261202.md)',
      reviewedOn: '2026-12-02',
    },
  ];

/** Store-only tenant custody, explicitly ruled by the CTO in the leaf archive assignment. */
export const LEAF_SCOPE_LEGACY_ARCHIVE_CONTRACTS: readonly ReviewedClosedCatalogueContract[] =
  [
    'batch_operations_unscoped_legacy',
    'exam_timetable_slots_unscoped_legacy',
  ].map((table) => ({
    table,
    scopeClass: 'CONTROL_PLANE',
    contract: 'docs/architecture/LEAF_SCOPE_LEGACY_ARCHIVES.md',
    reviewedBy:
      'CTO — explicit store-only authorization in leaf archive assignment',
    reviewedOn: '2026-12-09',
  }));

/**
 * ADR-007 Amendment 4 sections 6-7 pending prerequisite elevation (PR #911). Neither the CTO fix commits nor the
 * branch's builder reviewed it: an independent verifier that wrote none of the table, migration or helper reviewed
 * the class, the server-derived session/principal scope and the grants at 2f892b6328, recorded in
 * docs/evidence/control-plane-pending-elevations-contract-review-20261214.md.
 */
export const RELEASE_CONTROL_PENDING_ELEVATION_CONTRACTS: readonly ReviewedClosedCatalogueContract[] =
  [
    {
      table: 'control_plane_pending_elevations',
      scopeClass: 'CONTROL_PLANE',
      contract:
        'docs/architecture/ADR/ADR-007-AMENDMENT-4-RELEASE-CONTROL-RUNTIME.md#6-authenticated-control-plane-prerequisites',
      reviewedBy:
        'independent verifier, not the author (docs/evidence/control-plane-pending-elevations-contract-review-20261214.md)',
      reviewedOn: '2026-12-14',
    },
  ];

/**
 * Platform operator authority records (feature 30 FR-056 and FR-062). Contract texts from the independent review
 * docs/evidence/review-staff-permission-control-plane-d3929685c8.json.
 *
 * platform_operator_roster_marks: control plane, owner platform operator authority. Holds only the order and digest
 * of verified signed platform-operator rosters; no tenant, school, person or secret. Written only by
 * PrismaOperatorRosterMark.raise, reached only through operatorRefusal after the roster signature, deployment target
 * and validity window verify and the roster names the caller, on a write path, at most 1000 above the mark. Read only
 * by the same check. Append-only for every role. Backend service_role SELECT and INSERT; anon and authenticated have
 * no grant and a deny-all policy. No route serves a row. No caller, header or body supplies either value.
 *
 * platform_operator_drafts: control plane, owner platform operator authority. Holds the separation-of-duty evidence
 * of who drafted the exact locale evidence, signal inventory or release manifest a platform approval takes; platform
 * artefacts only, no tenant-owned record; drafted_by is the operator's person id. Written only by
 * OperatorDraftsService.submit, after the signed-roster operator capability and a platform step-up backed by a live
 * platform-operator grant, never while impersonating. Read by OperatorDraftsService (intent replay, drafter lookup)
 * and ManifestTransitionAuthority (drafter of a manifest). The drafter lookup may run before the grant check; it
 * returns nothing to the caller and the refusal is identical whether a row exists. Append-only for every role.
 * Backend service_role SELECT and INSERT; anon and authenticated have no grant and a deny-all policy. No route
 * returns content. drafted_by, kind and digest are server-derived.
 */
export const PLATFORM_OPERATOR_AUTHORITY_CONTRACTS: readonly ReviewedClosedCatalogueContract[] =
  [
    {
      table: 'platform_operator_roster_marks',
      scopeClass: 'CONTROL_PLANE',
      contract:
        'features/feature-30-principal-capabilities.md#call-sites-durable-roster-order-and-drafters-fr-055-to-fr-059',
      reviewedBy:
        'Ledger BM-166; supervisor ruling 2026-12-23, owner confirms before main; review merge-receipts/verifier-integration-2-d1ca5a48ad.json',
      reviewedOn: '2026-12-23',
    },
    {
      table: 'platform_operator_drafts',
      scopeClass: 'CONTROL_PLANE',
      contract:
        'features/feature-30-principal-capabilities.md#owner-view-operator-step-up-drafter-records-and-roster-rules-fr-060-to-fr-068',
      reviewedBy:
        'Ledger BM-166; supervisor ruling 2026-12-23, owner confirms before main; review merge-receipts/verifier-integration-2-d1ca5a48ad.json',
      reviewedOn: '2026-12-23',
    },
  ];

/** Feature 36 J091: platform drafts of plan-tier entitlements. */
export const PLAN_ENTITLEMENT_CONTRACTS: readonly ReviewedClosedCatalogueContract[] =
  [
    {
      table: 'plan_entitlement_drafts',
      scopeClass: 'CONTROL_PLANE',
      contract:
        'features/feature-36-tenancy-lifecycle.md#closed-catalogue-class-control_plane-plan_entitlement_drafts',
      reviewedBy:
        'merge-receipts/review-platform-tables-1231.md; PROVISIONAL, owner confirms before main',
      reviewedOn: '2026-12-31',
    },
  ];

/**
 * Feature 24 schema-variant lifecycle (wiring wave a2): the drafts and publication record of the global variant
 * catalogue, and its platform-wide intent table. An independent reviewer that wrote none of the code judged class,
 * server-derived scope and grants, while no caller can pass the authority check; review again when a real
 * control-plane authority is bound. The intent table was refused at 1739dcc14c (it also held one tenant's
 * jurisdiction rows) and accepted at repair commit 358f7d1766, where a CHECK keeps it to the variant operations.
 * Ledger BM-158; list review merge-receipts/verifier-wave-a2-list-entries.json;
 * supervisor ruling 2026-12-23, owner confirms before main.
 */
export const LOCALE_SCHEMA_VARIANT_CONTRACTS: readonly ReviewedClosedCatalogueContract[] =
  [
    ...[
      'institution_schema_variant_drafts',
      'institution_schema_variant_publications',
    ].map((table) => ({
      table,
      scopeClass: 'PLATFORM_CATALOGUE' as const,
      contract:
        'docs/database-schema.md#closed-catalogue-class-platform_catalogue-schema-variant-lifecycle-feature-24',
      reviewedBy:
        'independent reviewer agent, not the author (docs/evidence/review-wave-a2-closed-classes-1739dcc14c.md)',
      reviewedOn: '2026-12-23',
    })),
    {
      table: 'locale_policy_control_intents',
      scopeClass: 'CONTROL_PLANE',
      contract:
        'docs/database-schema.md#closed-catalogue-class-control_plane-locale_policy_control_intents-feature-24',
      reviewedBy:
        'independent reviewer agent, not the author (docs/evidence/review-wave-a2-closed-classes-1739dcc14c.md, second look of 2026-12-23 on commit 358f7d1766)',
      reviewedOn: '2026-12-23',
    },
  ];

/**
 * Feature 33 FR-031 / FR-032 security profile and redirect allowlist versions. An independent reviewer agent that
 * wrote none of the code read the writers, readers, server-derived scope and grants at ed5f5cb057; recorded in
 * docs/evidence/review-wave-b-closed-classes-ed5f5cb057.md. REVIEWED-OK on one condition, carried by every entry.
 */
const SECURITY_CONTENT_REVIEW =
  'independent reviewer agent, not the author (docs/evidence/review-wave-b-closed-classes-ed5f5cb057.md); condition: holds while the platform operator check in front of the writers keeps refusing everyone; when a real operator check is added, this table is reviewed again';

export const SECURITY_CONTENT_VERSION_CONTRACTS: readonly ReviewedClosedCatalogueContract[] =
  (
    [
      ['security_profile_version_drafts', 'FR-031'],
      ['security_profile_version_publications', 'FR-031'],
      ['redirect_allowlist_version_drafts', 'FR-032'],
      ['redirect_allowlist_version_publications', 'FR-032'],
    ] as const
  ).map(([table, clause]) => ({
    table,
    scopeClass: 'CONTROL_PLANE',
    contract: `features/feature-33-security-operations.md (${clause})`,
    // The drafts columns changed after the first review; the same reviewer read them again.
    reviewedBy:
      table === 'security_profile_version_drafts'
        ? `${SECURITY_CONTENT_REVIEW}; re-reviewed with typed columns at e940a3cfce (docs/evidence/review-wave-b-security-profile-drafts-e940a3cfce.md)`
        : SECURITY_CONTENT_REVIEW,
    reviewedOn: '2026-12-23',
  }));

/**
 * Platform duty-rule tables (feature 82) and profile cell tables (feature 08),
 * drafts and their typed rows included. An independent reviewer that wrote none
 * of the code judged class, scope and grants of each. Label, owner and reason
 * are free text. Supervisor ruling, owner confirms before main.
 */
export const PLATFORM_RULE_AND_CELL_CONTRACTS: readonly ReviewedClosedCatalogueContract[] =
  [
    [
      'access_duty_platform_rule_drafts',
      'features/feature-82-security-principal-threat.md#closed-catalogue-class-control_plane-platform-duty-rule-tables',
    ],
    [
      'access_duty_platform_rule_draft_pairs',
      'features/feature-82-security-principal-threat.md#closed-catalogue-class-control_plane-platform-duty-rule-tables',
    ],
    [
      'access_duty_platform_rule_approvals',
      'features/feature-82-security-principal-threat.md#closed-catalogue-class-control_plane-platform-duty-rule-tables',
    ],
    [
      'access_duty_platform_rule_publications',
      'features/feature-82-security-principal-threat.md#closed-catalogue-class-control_plane-platform-duty-rule-tables',
    ],
    [
      'profile_cell_drafts',
      'features/feature-08-cohort-profiles.md#closed-catalogue-class-control_plane-profile-cell-tables',
    ],
    [
      'profile_cell_draft_cells',
      'features/feature-08-cohort-profiles.md#closed-catalogue-class-control_plane-profile-cell-tables',
    ],
    [
      'profile_cell_publications',
      'features/feature-08-cohort-profiles.md#closed-catalogue-class-control_plane-profile-cell-tables',
    ],
  ].map(([table, contract]) => ({
    table,
    scopeClass: 'CONTROL_PLANE' as const,
    contract,
    reviewedBy:
      'merge-receipts/review-platform-tables-35d2598f5e.md and review-platform-tables-1230b.md',
    reviewedOn: '2026-12-30',
  }));

/** Platform catalogue publication tables; review review-governed-catalogue-shape.json. */
export const GOVERNED_CATALOGUE_CONTRACTS: readonly ReviewedClosedCatalogueContract[] =
  [
    'governed_catalogue_publications',
    'governed_catalogue_sources',
    'governed_catalogue_source_decisions',
  ].map((table) => ({
    table,
    scopeClass: 'CONTROL_PLANE',
    contract:
      'features/feature-36-tenancy-lifecycle.md#closed-catalogue-class-control_plane-governed-platform-catalogue',
    reviewedBy:
      'independent reviewer agent, not the author (merge-receipts/review-platform-tables-1231.md; re-read in review-governed-catalogue-shape.json)',
    reviewedOn: '2026-12-31',
  }));

/** Only application tables are in scope; Supabase-owned `auth` tables are not. */
export const SCOPE_CHECKED_SCHEMAS: readonly string[] = ['public'];

export type ScopeReason =
  | 'MISSING_TENANT_WITHOUT_CLOSED_CLASS'
  | 'UNKNOWN_SCOPE_CLASS'
  | 'CLOSED_CLASS_WITHOUT_OWNER'
  | 'CLOSED_CLASS_WITH_TENANT_ID'
  | 'CLOSED_CLASS_CONTRACT_UNREVIEWED'
  | 'NULLABLE_TENANT_ID'
  | 'NULLABLE_LEAF_ORGANIZATION'
  | 'SCHOOL_SCOPE_WITHOUT_LEAF_ORGANIZATION'
  | 'RESOURCE_SCOPE_WITHOUT_LEAF_ORGANIZATION';

export const TENANT_COLUMN = 'tenant_id';
export const LEAF_ORGANIZATION_COLUMN = 'organization_id';

function finding(
  table: string,
  reason: ScopeReason,
  detail: string,
): ContractFinding {
  return { rule: 'FR-014', subject: table, reason, detail };
}

export const SUBSCRIPTION_POLICY_DRAFT_CONTRACTS: readonly ReviewedClosedCatalogueContract[] =
  [
    {
      table: 'platform_default_subscription_policy_drafts',
      scopeClass: 'CONTROL_PLANE',
      contract:
        'features/feature-93-workflow-account-release-recovery.md#data-model-requirements',
      reviewedBy:
        'independent verifier, not the author (merge-receipts/table-review-platform-default-policy-drafts.json)',
      reviewedOn: '2026-12-31',
    },
  ];

export function reviewModelScope(
  model: PrismaModelFacts,
  declaration: ScopeClassDeclaration | undefined,
  reviewed: readonly ReviewedClosedCatalogueContract[] = REVIEWED_CLOSED_CATALOGUE_CONTRACTS,
): ContractFinding[] {
  const tenant = columnOf(model, TENANT_COLUMN);
  const leaf = columnOf(model, LEAF_ORGANIZATION_COLUMN);
  const declared = declaration?.declaredClass ?? null;
  const verdict = classifyTableScope({
    table: model.table,
    hasTenantId: tenant !== undefined,
    hasOrganizationId: leaf !== undefined,
    declaredClass: declared,
    owner: declaration?.owner ?? null,
  });
  if (!verdict.ok) {
    return [
      finding(
        model.table,
        verdict.reason,
        declared
          ? `declared ${declared} in ${declaration?.file}`
          : 'no tenant_id and no closed catalogue class declared in a migration header',
      ),
    ];
  }

  const findings: ContractFinding[] = [];
  const closed = CLOSED_CATALOGUE_CLASSES.includes(verdict.scopeClass);
  if (closed) {
    const contract = [
      ...reviewed,
      ...SYSTEM_IDENTITY_EMAIL_STORE_CONTRACTS,
      ...NATIVE_CUSTODY_UNSCOPED_CONTRACTS,
      ...LEAF_SCOPE_LEGACY_ARCHIVE_CONTRACTS,
      ...RELEASE_CONTROL_PENDING_ELEVATION_CONTRACTS,
      ...PLATFORM_OPERATOR_AUTHORITY_CONTRACTS,
      ...LOCALE_SCHEMA_VARIANT_CONTRACTS,
      ...SECURITY_CONTENT_VERSION_CONTRACTS,
      ...SUBSCRIPTION_POLICY_DRAFT_CONTRACTS,
      ...GOVERNED_CATALOGUE_CONTRACTS,
      ...PLAN_ENTITLEMENT_CONTRACTS,
      ...PLATFORM_RULE_AND_CELL_CONTRACTS,
    ].find(
      (entry) =>
        entry.table === model.table && entry.scopeClass === verdict.scopeClass,
    );
    if (!contract) {
      findings.push(
        finding(
          model.table,
          'CLOSED_CLASS_CONTRACT_UNREVIEWED',
          `${verdict.scopeClass} declared in ${declaration?.file} without an independently reviewed authorization contract`,
        ),
      );
    }
    return findings;
  }

  if (tenant?.optional) {
    findings.push(
      finding(
        model.table,
        'NULLABLE_TENANT_ID',
        'tenant_id is nullable on a tenant-scoped table',
      ),
    );
  }
  if (declared === 'SCHOOL' && !leaf) {
    findings.push(
      finding(
        model.table,
        'SCHOOL_SCOPE_WITHOUT_LEAF_ORGANIZATION',
        'declared SCHOOL without organization_id',
      ),
    );
  }
  if (declared === 'RESOURCE' && !leaf) {
    findings.push(
      finding(
        model.table,
        'RESOURCE_SCOPE_WITHOUT_LEAF_ORGANIZATION',
        'declared RESOURCE without organization_id',
      ),
    );
  }
  if (leaf?.optional) {
    findings.push(
      finding(
        model.table,
        'NULLABLE_LEAF_ORGANIZATION',
        'organization_id is nullable; a NULL leaf is never a wildcard (ADR-006)',
      ),
    );
  }
  return findings;
}

export function reviewSchemaScopes(
  models: readonly PrismaModelFacts[],
  declarations: ReadonlyMap<string, ScopeClassDeclaration>,
  reviewed: readonly ReviewedClosedCatalogueContract[] = REVIEWED_CLOSED_CATALOGUE_CONTRACTS,
): ContractFinding[] {
  return (
    models
      // A model without @@schema is treated as public (fail closed).
      .filter((model) =>
        SCOPE_CHECKED_SCHEMAS.includes(model.schema ?? 'public'),
      )
      .flatMap((model) =>
        reviewModelScope(model, declarations.get(model.table), reviewed),
      )
  );
}
