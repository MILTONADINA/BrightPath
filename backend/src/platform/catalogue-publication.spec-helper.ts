import type {
  CatalogueProjection,
  ReviewedPublication,
  ScopedPublicationRequest,
} from './catalogue-publication.types';
import { catalogueIdentity } from './catalogue-publication-validation.helper';
export const AUTHOR = '10000000-0000-4000-8000-000000000001';
export const REVIEWER = '10000000-0000-4000-8000-000000000002';
export const TENANT = '10000000-0000-4000-8000-000000000003';
export const SCHOOL = '10000000-0000-4000-8000-000000000004';
export const CONNECTION_PUBLICATION = '10000000-0000-4000-8000-000000000005';
export const NOW = new Date('2026-12-22T12:00:00.000Z');
export function projectionFixtures(): CatalogueProjection[] {
  return [
    {
      family: 'plan_entitlements',
      planTier: 'test-tier',
      rows: [
        {
          featureKey: 'student_limit',
          enabled: true,
          limit: 4,
          description: null,
        },
        {
          featureKey: 'reports',
          enabled: false,
          limit: null,
          description: 'Reviewed test terms',
        },
      ],
    },
    {
      family: 'entitlement_operation_maps',
      mapVersion: 1,
      entitlementKeys: ['reports'],
      retainedOperations: ['BILLING_DISPUTE'],
      rows: [{ entitlementKey: 'reports', operationId: 'REPORT_CREATE' }],
    },
    {
      family: 'provider_operation_contracts',
      providerOperation: 'test.payment',
      contractVersion: 1,
      callbackClass: 'payment',
      algorithm: 'hmac-sha256',
      replayWindowSeconds: 5,
      payloadMaxBytes: 8,
    },
    {
      family: 'lms_video_provider_profiles',
      scope: { tenantId: TENANT, organizationId: SCHOOL },
      operation: 'schedule',
      profileVersion: 1,
      providerRef: null,
      accountRef: null,
      countryCode: null,
      agePolicyRef: null,
      privacyEvidenceRef: null,
      accessibilityEvidenceRef: null,
      custodyRef: null,
      webhookReconciliationRef: null,
      outageRef: null,
      residencyRetentionRef: null,
      costOwnerRef: null,
      killSwitchRef: null,
      killSwitchTripped: false,
    },
    {
      family: 'exchange_connections',
      connection: 'test-exchange',
      kind: 'government_exam',
      legalOwner: 'test-owner',
      certificationRef: 'test-certification',
      schemaAuthorityRef: 'test-schema-authority',
      correctionContractRef: 'test-corrections',
      disclosureContractRef: 'test-disclosure',
    },
    {
      family: 'exchange_schema_versions',
      connection: 'test-exchange',
      connectionPublicationId: CONNECTION_PUBLICATION,
      version: 'v1',
      effectiveFrom: '2026-12-01',
      effectiveTo: null,
      legalOwner: 'test-owner',
      certificationStatus: 'sandbox',
    },
    {
      family: 'identifier_mappings',
      scope: { tenantId: TENANT, organizationId: SCHOOL },
      connection: 'test-exchange',
      internalId: '10000000-0000-4000-8000-000000000006',
      externalId: 'test-external-1',
      effectiveFrom: '2026-12-01',
      effectiveTo: '2026-12-31',
      provenance: 'test-registry',
      verifiedEvidenceRef: 'test-verified',
    },
    {
      family: 'webhook_event_types',
      eventType: 'test.changed.v1',
      schemaVersion: 'v1',
      payloadContractRef: 'test-contract-v1',
      allowedFields: ['resource_ref'],
      dataClasses: ['reference'],
      maxPayloadBytes: 8,
    },
  ];
}
export function reviewed(projection: CatalogueProjection): ReviewedPublication {
  return {
    sourceRef: `test-source:${projection.family}`,
    sourceVersion: 1,
    catalogueKey: catalogueIdentity(projection),
    publicationVersion: 1,
    authorId: AUTHOR,
    reviewerId: REVIEWER,
    reviewRef: 'test-review-1',
    provenanceRef: 'test-provenance-1',
    reason: 'Test publication',
    reviewedAt: new Date('2026-12-21T12:00:00.000Z'),
    effectiveFrom: new Date('2026-12-01T00:00:00.000Z'),
    effectiveTo: new Date('2027-01-01T00:00:00.000Z'),
    state: 'reviewed',
    supersedesId: null,
    projection,
  };
}
export function requestFor(s: ReviewedPublication): ScopedPublicationRequest {
  return {
    tenantId: TENANT,
    ...('scope' in s.projection
      ? { organizationId: s.projection.scope.organizationId }
      : {}),
    family: s.projection.family,
    sourceRef: s.sourceRef,
    sourceVersion: s.sourceVersion,
    actorId: s.authorId,
  };
}

export type FakeRow = Record<string, unknown>;
/** The value a statement binds to `column = $n`; undefined without it. */
export function bound(
  sql: { text: string; values: unknown[] },
  column: string,
): unknown {
  const found = new RegExp(`\\b${column} = \\$(\\d+)`).exec(sql.text);
  return found ? sql.values[Number(found[1]) - 1] : undefined;
}
/** The columns and bound values of `INSERT INTO t(a, b) VALUES (...)`. */
export function insertedRow(sql: {
  text: string;
  values: unknown[];
}): [string, FakeRow] {
  const found = /INSERT INTO public\.(\w+)\s*\(([^)]*)\)/.exec(sql.text);
  if (!found) throw new Error(`not an insert: ${sql.text}`);
  const columns = found[2].split(',').map((c) => c.trim());
  if (columns.length !== sql.values.length)
    throw new Error('one bound value per column');
  return [
    found[1],
    Object.fromEntries(columns.map((c, i) => [c, sql.values[i]])),
  ];
}
/** Applies only the equality predicates the statement really carries. */
export function matching(
  rows: FakeRow[],
  sql: { text: string; values: unknown[] },
): FakeRow[] {
  const where = sql.text.slice(sql.text.indexOf('WHERE'));
  const asked = [...where.matchAll(/\b(\w+) = \$(\d+)/g)];
  return rows.filter((row) =>
    asked.every(([, column, n]) => row[column] === sql.values[Number(n) - 1]),
  );
}
