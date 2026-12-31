import type { PrismaService } from '../prisma/prisma.service';
import type { CohortExportPurpose } from './api-cohort-export.helper';
import {
  currentlyHoldsCapability,
  failExportJob,
} from './cohort-export-generation.helper';
import {
  decideIssue,
  sealIssuedDocument,
  supersessionLink,
  type IssueRefusal,
} from './cohort-export-issuance.helper';
import { exportAuditRow } from './cohort-export-mapping.helper';
import type {
  CohortExportArtifactStore,
  CohortExportGrantSource,
  CohortExportIssuer,
  CohortExportPolicy,
  CohortExportSources,
} from './cohort-export-ports';
import {
  issueBindingDigest,
  sha256Hex,
  type ServerIssueBinding,
} from './cohort-export-snapshot.helper';

/**
 * BPB-API-COHORT-EXPORT FR-008, FR-009: issue a VERIFIED official document (report card,
 * transcript, payslip). Issuance is a separate step after generation:
 *
 *   requested -> source_frozen -> generating -> verified -> issued (READY)
 *
 * The stored bytes are re-read and re-hashed (the artifact is verified, not assumed), the
 * source must be complete and fully published, the requester must still hold the
 * capability, and the issuer port must supply a key and a signature. Issue binds the
 * source digest, template, locale, artifact hash and issuer key id; a correction links
 * to the prior issue through `supersedes_id` and never rewrites the prior artifact.
 *
 * No upload, quarantine or scan step takes part (FR-009/FR-018). With the default
 * UnavailableCohortExportIssuer there is no key, so an official document stays VERIFIED
 * with its age signal raised; it is never issued without a key.
 */

export interface OfficialIssueDeps {
  prisma: PrismaService;
  policy: CohortExportPolicy;
  sources: CohortExportSources;
  store: CohortExportArtifactStore;
  grants: CohortExportGrantSource;
  issuer: CohortExportIssuer;
  now?: () => Date;
}

export type OfficialIssueOutcome =
  | { state: 'READY'; issuer_key_id: string; seal_digest: string }
  | { state: 'VERIFIED'; refusal: IssueRefusal | 'SIGNER_UNAVAILABLE' }
  | { state: 'FAILED'; reason: string }
  | { state: 'NOT_ISSUABLE' };

/** Refusals that no later retry can cure on this job: the job fails with that reason. */
const TERMINAL_REFUSALS: ReadonlySet<IssueRefusal> = new Set([
  'CLIENT_RENDERED',
  'UPLOAD_HAS_NO_ISSUER_AUTHORITY',
  'RENDER_INCOMPLETE',
  'SOURCE_PARTIAL',
  'RESULT_UNPUBLISHED',
]);

/** Prior states an official issue may supersede (it was issued, whatever happened later). */
const ISSUED_STATES = ['READY', 'EXPIRED', 'REVOKED_FOR_FUTURE_ACCESS'];

export async function issueVerifiedDocument(
  deps: OfficialIssueDeps,
  tenantId: string,
  exportId: string,
): Promise<OfficialIssueOutcome> {
  const { prisma } = deps;
  const now = deps.now ?? (() => new Date());
  // System worker path: the job row supplies the leaf for every later predicate.
  const job = await prisma.export_jobs.findFirst({
    where: {
      id: exportId,
      tenant_id: tenantId,
      state: 'VERIFIED',
      official_document: true,
    },
  });
  if (!job) return { state: 'NOT_ISSUABLE' };
  const scope = {
    tenant_id: job.tenant_id,
    organization_id: job.organization_id,
  };
  const fail = async (reason: string): Promise<OfficialIssueOutcome> => {
    await failExportJob(prisma, job, reason);
    return { state: 'FAILED', reason };
  };

  const policy = deps.policy.forPurpose(job.purpose as CohortExportPurpose);
  const source = deps.sources.find((s) => s.purpose === job.purpose);
  if (!policy || !policy.official_document || !source)
    return fail('PURPOSE_DISABLED');
  const authorized = await currentlyHoldsCapability(
    prisma,
    deps.grants,
    job.tenant_id,
    job.requester_id,
    job.organization_id,
    job.purpose as CohortExportPurpose,
    'REQUEST',
  );
  if (!authorized) return fail('REQUESTER_REVOKED');
  if (!job.artifact_digest) return fail('RENDER_INCOMPLETE');

  // Verify: the stored bytes are exactly the content-addressed artifact.
  const artifact = await prisma.export_artifacts.findFirst({
    where: { ...scope, digest: job.artifact_digest },
  });
  if (!artifact) return fail('ARTIFACT_MISSING');
  let bytes: Buffer;
  try {
    bytes = await deps.store.readChunk(
      job.tenant_id,
      artifact.object_ref,
      0,
      artifact.size_bytes,
    );
  } catch {
    return { state: 'VERIFIED', refusal: 'NOT_VERIFIED' };
  }
  if (
    bytes.length !== artifact.size_bytes ||
    sha256Hex(bytes) !== job.artifact_digest
  )
    return fail('ARTIFACT_MISMATCH');

  // FR-009: a missing or unpublished result is never issued as final.
  const members = await prisma.export_snapshot_members.findMany({
    where: { ...scope, export_id: job.id },
    select: { source_id: true },
    orderBy: { ordinal: 'asc' },
    take: job.row_limit,
  });
  const filters = job.filters as Record<string, string>;
  const published = source.resultsPublished
    ? await source.resultsPublished(
        job.tenant_id,
        [job.organization_id],
        members.map((m) => m.source_id),
        filters,
      )
    : false;
  const key = await deps.issuer.currentKey(job.tenant_id, job.organization_id);
  const refusal = decideIssue({
    origin: 'SERVER_RENDERER',
    render_complete:
      job.artifact_row_count !== null &&
      job.artifact_row_count === job.cohort_row_count,
    source_complete:
      job.completeness === 'COMPLETE' &&
      members.length === (job.cohort_row_count ?? -1),
    all_results_published: published,
    state: job.state,
    issuer_key_id: key?.key_id ?? null,
  });
  if (refusal && TERMINAL_REFUSALS.has(refusal)) return fail(refusal);
  if (refusal || !key) {
    return { state: 'VERIFIED', refusal: refusal ?? 'ISSUER_KEY_MISSING' };
  }

  // FR-008 binding: source digest, template, locale and artifact hash.
  if (!job.cohort_digest || !job.template_id || !job.template_version)
    return fail('ISSUE_BINDING_INCOMPLETE');
  const binding: ServerIssueBinding = {
    source_digest: job.cohort_digest,
    template_id: job.template_id,
    template_version: job.template_version,
    locale: job.locale,
    artifact_digest: job.artifact_digest,
  };
  const bindingDigest = issueBindingDigest(binding);

  // FR-008 correction: link to the prior issue; the prior artifact stays as it is.
  let supersession: ReturnType<typeof supersessionLink> | null = null;
  if (job.supersedes_id) {
    const prior = await prisma.export_jobs.findFirst({
      where: {
        ...scope,
        id: job.supersedes_id,
        purpose: job.purpose,
        official_document: true,
        state: { in: ISSUED_STATES },
      },
      select: { id: true, artifact_digest: true },
    });
    if (!prior?.artifact_digest) return fail('SUPERSEDED_ISSUE_NOT_FOUND');
    if (prior.artifact_digest === job.artifact_digest)
      return fail('CORRECTION_UNCHANGED');
    supersession = supersessionLink(
      prior.id,
      prior.artifact_digest,
      job.artifact_digest,
    );
  }

  const issuedAt = now();
  const seal = sealIssuedDocument(job.artifact_digest, key.key_id, issuedAt);
  let signatureRef: string;
  try {
    const signed = await deps.issuer.sign(
      job.tenant_id,
      key.key_id,
      sha256Hex(`${seal.seal_digest}|${bindingDigest}`),
    );
    signatureRef = signed.signature_ref;
  } catch {
    return { state: 'VERIFIED', refusal: 'SIGNER_UNAVAILABLE' };
  }

  const issued = await prisma.$transaction(async (tx) => {
    // Compare-and-set from VERIFIED: a job cancelled meanwhile is never issued.
    const res = await tx.export_jobs.updateMany({
      where: { ...scope, id: job.id, state: 'VERIFIED' },
      data: {
        state: 'READY',
        issuer_key_id: key.key_id,
        state_changed_at: issuedAt,
      },
    });
    if (res.count !== 1) return false;
    await tx.audit_logs.create({
      data: exportAuditRow(
        job.tenant_id,
        job.organization_id,
        job.requester_id,
        job.id,
        'export.issued',
        {
          seal: { ...seal },
          binding: { ...binding },
          binding_digest: bindingDigest,
          signature_ref: signatureRef,
          supersession: supersession ? { ...supersession } : null,
        },
      ),
    });
    if (supersession) {
      await tx.audit_logs.create({
        data: exportAuditRow(
          job.tenant_id,
          job.organization_id,
          job.requester_id,
          supersession.supersedes_id,
          'export.superseded',
          { superseded_by: job.id, corrected_digest: job.artifact_digest },
        ),
      });
    }
    return true;
  });
  if (!issued) return { state: 'NOT_ISSUABLE' };
  return {
    state: 'READY',
    issuer_key_id: key.key_id,
    seal_digest: seal.seal_digest,
  };
}
