import { Prisma } from '@prisma/client';
import type {
  CatalogueProjection,
  PublicationFamily,
  PublicationRequest,
  PublicationScope,
  ScopedPublicationRequest,
} from './catalogue-publication.types';
import { SCHOOL_SCOPED_FAMILIES } from './catalogue-publication.types';
import type { CatalogueSourceDraft } from './catalogue-publication-source.helper';

/** Where each family's reviewed values live: platform families have their own
 * tables, school families tables that carry tenant AND school on every row. */
type Kind = 'uuid' | 'date' | 'list';
type Column = readonly [key: string, column: Name, kind?: Kind];
/** A column name as written here: a template literal with no interpolation, so
 * no value can become SQL text. */
type Name = { name: string; sql: Prisma.Sql };
const col = (literal: TemplateStringsArray): Name => ({
  name: literal[0],
  sql: Prisma.sql(literal),
});
type SourcedFamily = Exclude<
  PublicationFamily,
  'plan_entitlements' | 'entitlement_operation_maps'
>;
const VIDEO_REFS = [
  ['providerRef', col`provider_ref`],
  ['accountRef', col`account_ref`],
  ['countryCode', col`country_code`],
  ['agePolicyRef', col`age_policy_ref`],
  ['privacyEvidenceRef', col`privacy_evidence_ref`],
  ['accessibilityEvidenceRef', col`accessibility_evidence_ref`],
  ['custodyRef', col`custody_ref`],
  ['webhookReconciliationRef', col`webhook_reconciliation_ref`],
  ['outageRef', col`outage_ref`],
  ['residencyRetentionRef', col`residency_retention_ref`],
  ['costOwnerRef', col`cost_owner_ref`],
  ['killSwitchRef', col`kill_switch_ref`],
] as const;
/** The FR-001 evidence references of an exchange connection, one typed column
 * each; `evidence.<key>` in the projection. */
const EVIDENCE_COLUMNS: readonly Column[] = [
  ['authoritative_schema_version', col`evidence_authoritative_schema_version`],
  ['effective_date', col`evidence_effective_date`],
  ['legal_owner', col`evidence_legal_owner`],
  ['identifier_provenance_mapping', col`evidence_identifier_provenance_mapping`],
  ['correction_rejection_semantics', col`evidence_correction_rejection_semantics`],
  ['minimum_disclosure', col`evidence_minimum_disclosure`],
  ['signing_encryption', col`evidence_signing_encryption`],
  ['sandbox_certification', col`evidence_sandbox_certification`],
  ['mixed_version_migration', col`evidence_mixed_version_migration`],
  ['reconciliation', col`evidence_reconciliation`],
];
const PROJECTION: Record<SourcedFamily, readonly Column[]> = {
  provider_operation_contracts: [
    ['providerOperation', col`provider_operation`],
    ['contractVersion', col`contract_version`],
    ['callbackClass', col`callback_class`],
    ['algorithm', col`algorithm`],
    ['replayWindowSeconds', col`replay_window_seconds`],
    ['payloadMaxBytes', col`payload_max_bytes`],
  ],
  exchange_connections: [
    ['connection', col`connection`],
    ['kind', col`connection_kind`],
    ['legalOwner', col`legal_owner`],
    ['certificationRef', col`certification_ref`],
    ['schemaAuthorityRef', col`schema_authority_ref`],
    ['correctionContractRef', col`correction_contract_ref`],
    ['disclosureContractRef', col`disclosure_contract_ref`],
  ],
  exchange_schema_versions: [
    ['connection', col`connection`],
    ['legalOwner', col`legal_owner`],
    ['connectionPublicationId', col`connection_publication_id`, 'uuid'],
    ['version', col`schema_version`],
    ['effectiveFrom', col`schema_effective_from`, 'date'],
    ['effectiveTo', col`schema_effective_to`, 'date'],
    ['certificationStatus', col`certification_status`],
  ],
  webhook_event_types: [
    ['eventType', col`event_type`],
    ['schemaVersion', col`schema_version`],
    ['payloadContractRef', col`payload_contract_ref`],
    ['allowedFields', col`allowed_fields`, 'list'],
    ['dataClasses', col`data_classes`, 'list'],
    ['maxPayloadBytes', col`max_payload_bytes`],
  ],
  lms_video_provider_profiles: [
    ['operation', col`operation`],
    ['profileVersion', col`profile_version`],
    ['killSwitchTripped', col`kill_switch_tripped`],
    ...VIDEO_REFS,
  ],
  identifier_mappings: [
    ['connection', col`connection`],
    ['internalId', col`internal_id`, 'uuid'],
    ['externalId', col`external_id`],
    ['effectiveFrom', col`mapping_effective_from`, 'date'],
    ['effectiveTo', col`mapping_effective_to`, 'date'],
    ['provenance', col`provenance`],
    ['verifiedEvidenceRef', col`verified_evidence_ref`],
  ],
};
const COMMON: readonly Column[] = [
  ['sourceRef', col`source_ref`],
  ['sourceVersion', col`source_version`],
  ['authorId', col`author_id`, 'uuid'],
  ['catalogueKey', col`catalogue_key`],
  ['publicationVersion', col`publication_version`],
  ['provenanceRef', col`provenance_ref`],
  ['reason', col`reason`],
  ['effectiveFrom', col`effective_from`],
  ['effectiveTo', col`effective_to`],
  ['supersedesId', col`supersedes_id`, 'uuid'],
];
const columnsOf = (family: PublicationFamily): readonly Column[] =>
  family === 'plan_entitlements' || family === 'entitlement_operation_maps'
    ? []
    : PROJECTION[family];

export const isSchoolFamily = (family: PublicationFamily) =>
  SCHOOL_SCOPED_FAMILIES.includes(family);

/** The school a request names, inside the session's tenant. `null` for a
 * platform family, and for a school family that names no school: the caller
 * must refuse the latter, never read by tenant alone. */
export function requestScope(
  r: PublicationRequest & Partial<ScopedPublicationRequest>,
): PublicationScope | null {
  return isSchoolFamily(r.family) && r.tenantId && r.organizationId
    ? { tenantId: r.tenantId, organizationId: r.organizationId }
    : null;
}

/** The statements' table names; no caller text reaches the SQL. */
export function catalogueTables(family: PublicationFamily) {
  return isSchoolFamily(family)
    ? {
        publications: Prisma.sql`public.governed_school_catalogue_publications`,
        sources: Prisma.sql`public.governed_school_catalogue_sources`,
        decisions: Prisma.sql`public.governed_school_catalogue_source_decisions`,
      }
    : {
        publications: Prisma.sql`public.governed_catalogue_publications`,
        sources: Prisma.sql`public.governed_catalogue_sources`,
        decisions: Prisma.sql`public.governed_catalogue_source_decisions`,
      };
}

/** Leads a WHERE clause: tenant AND school for a school row, else nothing. */
export function scopeFilter(scope: PublicationScope | null): Prisma.Sql {
  return scope
    ? Prisma.sql`tenant_id = ${scope.tenantId}::uuid AND organization_id = ${scope.organizationId}::uuid AND `
    : Prisma.empty;
}
type Value = [Name, Prisma.Sql];
export function scopeValues(scope: PublicationScope | null): Value[] {
  return scope
    ? [
        [col`tenant_id`, Prisma.sql`${scope.tenantId}::uuid`],
        [col`organization_id`, Prisma.sql`${scope.organizationId}::uuid`],
      ]
    : [];
}
/** `[column, value]` pairs for `insertSql`, named by literals. */
export const named = col;
export function insertSql(
  table: Prisma.Sql,
  values: readonly Value[],
): Prisma.Sql {
  return Prisma.sql`INSERT INTO ${table}(${Prisma.join(values.map(([c]) => c.sql))})
    VALUES (${Prisma.join(values.map(([, v]) => v))})`;
}

/** The draft as the column values it is stored under. */
export function sourceColumns(
  draft: CatalogueSourceDraft,
): Record<string, unknown> {
  const read = (holder: object, columns: readonly Column[]) =>
    columns.map(([key, column]): [string, unknown] => {
      const value: unknown = Reflect.get(holder, key);
      return [column.name, value ?? null];
    });
  const p = draft.projection;
  return Object.fromEntries([
    ...read(draft, COMMON),
    ...read(p, columnsOf(p.family)),
    ...(p.family === 'exchange_connections'
      ? read(p.evidence ?? {}, EVIDENCE_COLUMNS)
      : []),
  ]);
}
const storedColumns = (family: PublicationFamily): readonly Column[] => [
  ...COMMON,
  ...columnsOf(family),
  ...(family === 'exchange_connections' ? EVIDENCE_COLUMNS : []),
];
export function sourceColumnValues(draft: CatalogueSourceDraft): Value[] {
  const row = sourceColumns(draft);
  return storedColumns(draft.projection.family).map(
    ([, column, kind]) => {
      const value = row[column.name];
      if (kind === 'uuid') return [column, Prisma.sql`${value}::uuid`];
      if (kind === 'date') return [column, Prisma.sql`${value}::date`];
      if (kind === 'list') return [column, Prisma.sql`${value}::text[]`];
      return [column, Prisma.sql`${value}`];
    },
  );
}
/** Dates come back as `YYYY-MM-DD` text, as they were staged. */
export function sourceSelectList(family: PublicationFamily): Prisma.Sql {
  return Prisma.join(
    storedColumns(family).map(([, column, kind]) =>
      kind === 'date'
        ? Prisma.sql`${column.sql}::text AS ${column.sql}`
        : column.sql,
    ),
  );
}
export function draftFromColumns(
  row: Record<string, unknown>,
  family: PublicationFamily,
  scope: PublicationScope | null,
): CatalogueSourceDraft {
  const read = (columns: readonly Column[]) =>
    Object.fromEntries(columns.map(([key, column]) => [key, row[column.name]]));
  const evidence = Object.fromEntries(
    family === 'exchange_connections'
      ? EVIDENCE_COLUMNS.filter(([, column]) => row[column.name]).map(
          ([key, column]) => [key, row[column.name]],
        )
      : [],
  );
  return {
    ...read(COMMON),
    projection: {
      family,
      ...(scope ? { scope } : {}),
      ...read(columnsOf(family)),
      ...(Object.keys(evidence).length ? { evidence } : {}),
    } as CatalogueProjection,
  } as CatalogueSourceDraft;
}

/** The stored columns rewrite a uuid in lower case, so a source must already
 * spell its ids that way or it would not read back as staged. */
export function hasCanonicalIds(draft: CatalogueSourceDraft): boolean {
  const row = sourceColumns(draft);
  const scope = 'scope' in draft.projection ? draft.projection.scope : null;
  return [
    ...[...COMMON, ...columnsOf(draft.projection.family)]
      .filter(([, , kind]) => kind === 'uuid')
      .map(([, column]) => row[column.name]),
    scope?.tenantId,
    scope?.organizationId,
  ].every((id) => typeof id !== 'string' || id === id.toLowerCase());
}
