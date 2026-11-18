/**
 * Feature 83 FR-015 / US-83.8 (BP-RIGHTS-ACCESS-001): eligibility, copy-state
 * reporting, requester binding, canonical bytes and capability tokens for the
 * access/portability export. The export is never returned inline; only its
 * manifest (counts, digest, withheld list, copy states) leaves the backend.
 */
import { createHash, randomBytes } from 'crypto';
import { Prisma } from '@prisma/client';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { RightsStore, WorkItemState } from './rights-case-policy.helper';
import {
  AccessExport,
  CopyState,
  SourceRecord,
  stableJson,
} from './rights-fulfilment.helper';
import { requiredOrganizationRecordScopeWhere } from '../common/organization-scope.helper';
import {
  PrivacyActor,
  auditPrivacy,
  caseScopeWhere,
  notFound,
} from './privacy-rights-scope.helper';
import { invalidTransition } from './rights-case-transition-helper';

type Tx = Prisma.TransactionClient;

export const EXPORTABLE_CASE_TYPES = ['ACCESS', 'PORTABILITY'] as const;
export const EXPORT_DELIVERY_MODE = 'MANUAL_THROUGH_SCHOOL' as const;
/** i18n key: delivered bytes can never be recalled (feature 52 FR-012). */
export const EXPORT_IRREVERSIBILITY_NOTICE_KEY =
  'privacy.rights_export.delivered_bytes_not_recallable';

export const ACCESS_EXPORT_VIEW = {
  id: true,
  case_id: true,
  digest: true,
  record_count: true,
  redacted_third_party_fields: true,
  withheld: true,
  copies: true,
  appeal_path: true,
  artifact_ref: true,
  created_at: true,
} satisfies Prisma.rights_access_exportsSelect;

export type AccessExportRow = Prisma.rights_access_exportsGetPayload<{
  select: typeof ACCESS_EXPORT_VIEW;
}>;

export function capabilityInvalid(): DomainException {
  return new DomainException(
    ErrorCode.RIGHTS_EXPORT_CAPABILITY_INVALID,
    'No usable export capability was found',
  );
}

export function exportDisabled(): DomainException {
  return new DomainException(
    ErrorCode.RIGHTS_EXPORT_DISABLED,
    'Rights export delivery is not enabled in this release profile',
  );
}

/** The case row an export path needs, tenant and school predicated, or 404. */
export async function loadExportableCase(
  tx: Tx,
  actor: PrivacyActor,
  caseId: string,
) {
  const row = await tx.rights_cases.findFirst({
    where: { id: caseId, ...caseScopeWhere(actor) },
    select: {
      id: true,
      organization_id: true,
      case_type: true,
      status: true,
      decision: true,
      requester_authority: true,
      requester_ref: true,
      subject_ref: true,
      identity_verified_at: true,
    },
  });
  if (!row) throw notFound();
  return row;
}

export type ExportableCase = Awaited<ReturnType<typeof loadExportableCase>>;

/**
 * FR-015: only a verified, granted (fully or partly) access or portability
 * case exports. A denied case (including the unrelated-guardian denial) is a
 * transition refusal that names no subject; its lawful-denial notice and
 * appeal path travel in the closure receipt.
 */
export function assertExportable(c: ExportableCase): string {
  const typeOk = (EXPORTABLE_CASE_TYPES as readonly string[]).includes(
    c.case_type,
  );
  const decided = c.decision === 'GRANTED' || c.decision === 'PARTIAL';
  const statusOk = c.status === 'FULFILLING' || c.status === 'DECIDED';
  if (
    !typeOk ||
    !decided ||
    !statusOk ||
    !c.subject_ref ||
    !c.identity_verified_at
  ) {
    throw invalidTransition();
  }
  return c.subject_ref;
}

/**
 * The verified requester the capability binds to: the recorded requester
 * principal, or the subject when the subject requested for themself.
 */
export function boundRequesterRef(c: ExportableCase): string | null {
  if (c.requester_ref) return c.requester_ref;
  if (c.requester_authority === 'SUBJECT') return c.subject_ref;
  return null;
}

const COPY_STATE: Readonly<Record<WorkItemState, CopyState['state']>> = {
  DONE: 'COMPLETE',
  FAILED: 'PARTIAL',
  PENDING: 'UNAVAILABLE',
  EXCEPTED: 'LEGAL_HOLD',
};

/**
 * US-83.8: partial provider and backup state is reported, never hidden. A
 * lawfully EXCEPTED store is a legal-hold restriction in the copy list.
 */
export function copyStatesFromWorkItems(
  items: ReadonlyArray<{ store: string; state: string }>,
): CopyState[] {
  return [...items]
    .sort((a, b) => a.store.localeCompare(b.store))
    .map((i) => ({
      copy: i.store,
      store: i.store as RightsStore,
      state: COPY_STATE[i.state as WorkItemState] ?? 'UNAVAILABLE',
    }));
}

export interface LawfulWithholding {
  readonly source: string;
  readonly field: string;
  readonly basis_ref: string;
}

/** Merges the handler's lawful withholdings into the collected records. */
export function applyWithholdings(
  records: readonly SourceRecord[],
  withholdings: readonly LawfulWithholding[],
): SourceRecord[] {
  return records.map((r) => {
    const extra = withholdings
      .filter((w) => w.source === r.source)
      .map((w) => w.field);
    if (extra.length === 0) return r;
    return {
      ...r,
      lawfullyWithheldFields: [
        ...new Set([...(r.lawfullyWithheldFields ?? []), ...extra]),
      ],
    };
  });
}

/** Withheld list with the basis for each lawful denial (no field values). */
export function withheldWithBasis(
  exp: AccessExport,
  withholdings: readonly LawfulWithholding[],
) {
  return exp.withheld.map((w) => ({
    source: w.source,
    field: w.field,
    basis_ref:
      withholdings.find((h) => h.source === w.source && h.field === w.field)
        ?.basis_ref ?? 'SOURCE_POLICY',
  }));
}

/** Canonical bytes of the export; the same inputs give the same bytes. */
export function canonicalExportBytes(caseId: string, exp: AccessExport) {
  return Buffer.from(
    stableJson({
      case_id: caseId,
      digest: exp.digest,
      records: exp.records,
      copies: exp.copies,
      redacted_third_party_fields: exp.redactedThirdPartyFields,
      withheld: exp.withheld,
    }),
    'utf8',
  );
}

/** A fresh bearer and its digest; only the digest is ever stored. */
export function newCapabilityToken(): { token: string; digest: string } {
  const token = randomBytes(32).toString('base64url');
  return { token, digest: capabilityTokenDigest(token) };
}

export function capabilityTokenDigest(token: string): string {
  return createHash('sha256').update(token, 'utf8').digest('hex');
}

/** Manifest view: never the exported records themselves. */
export function exportManifest(row: AccessExportRow) {
  return {
    export_id: row.id,
    case_id: row.case_id,
    digest: row.digest,
    record_count: row.record_count,
    redacted_third_party_fields: row.redacted_third_party_fields,
    withheld: row.withheld,
    copies: row.copies,
    appeal_path: row.appeal_path,
    delivery: EXPORT_DELIVERY_MODE,
    artifact_available: row.artifact_ref !== null,
    created_at: row.created_at,
  };
}

/** The case's export, tenant and school predicated (service_role bypasses RLS). */
export function findAccessExport(
  client: Pick<Tx, 'rights_access_exports'>,
  actor: PrivacyActor,
  caseId: string,
) {
  return client.rights_access_exports.findFirst({
    where: {
      tenant_id: actor.tenantId,
      case_id: caseId,
      ...(requiredOrganizationRecordScopeWhere(
        actor.scope,
      ) as Prisma.rights_access_exportsWhereInput),
    },
    select: ACCESS_EXPORT_VIEW,
  });
}

/** Persists the export manifest and its audit row inside the caller's tx. */
export async function writeAccessExport(
  tx: Tx,
  actor: PrivacyActor,
  c: ExportableCase,
  exp: AccessExport,
  input: {
    readonly subjectRef: string;
    readonly withholdings: readonly LawfulWithholding[];
    readonly appealPath: string;
    readonly artifactRef: string | null;
    readonly intentId: string;
  },
): Promise<AccessExportRow> {
  const created = await tx.rights_access_exports.create({
    data: {
      tenant_id: actor.tenantId,
      organization_id: c.organization_id,
      case_id: c.id,
      subject_ref: input.subjectRef,
      digest: exp.digest,
      record_count: exp.records.length,
      redacted_third_party_fields: exp.redactedThirdPartyFields,
      withheld: withheldWithBasis(exp, input.withholdings),
      copies: exp.copies.map((x) => ({ ...x })) as Prisma.InputJsonValue,
      appeal_path: input.appealPath,
      artifact_ref: input.artifactRef,
      intent_id: input.intentId,
      created_by: actor.userId,
    },
    select: ACCESS_EXPORT_VIEW,
  });
  await auditPrivacy(
    tx,
    actor,
    'privacy.rights_export.prepared',
    'rights_case',
    c.id,
    {
      digest: exp.digest,
      records: exp.records.length,
      redacted: exp.redactedThirdPartyFields,
      withheld: exp.withheld.length,
      artifact_stored: input.artifactRef !== null,
    },
  );
  return created;
}
