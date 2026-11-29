import { generateKeyPairSync, randomUUID, sign } from 'crypto';
import { TranscriptIssuanceService } from './transcript-issuance.service';
import { TranscriptIssuanceController } from './transcript-issuance.controller';
import { TranscriptIssuanceRecordService } from './transcript-issuance-record.service';
import { TranscriptIssuanceRecordController } from './transcript-issuance-record.controller';
import { TranscriptIssuerKeyService } from './transcript-issuer-key.service';
import { TranscriptDocumentService } from './transcript-document.service';
import { TranscriptVerifyService } from './transcript-verify.service';
import { TranscriptRetrievalService } from './transcript-retrieval.service';
import { TranscriptRetrievalController } from './transcript-retrieval.controller';
import { TranscriptCustodyService } from './transcript-custody.service';
import { TranscriptFeeAccessService } from './transcript-fee-access.service';
import {
  fakePrisma,
  makeTable,
} from './transcript-issuer-key-fake.spec-helper';
import { gradeStaffSchoolWhere } from './grades-read-authorization.helper';
import type { TranscriptSigner } from './transcript-signer.adapter';

/**
 * Spec fixture shared by the US-90.10 and US-90.14 specs: one tenant, one school, one
 * request, one issuer with key version 1 registered, and the real issuance, key, record,
 * verify, retrieval and fee services over migration-equivalent in-memory tables. The
 * importing spec must mock './grades-read-authorization.helper' (gradeStaffSchoolWhere).
 * Signing keys are generated per run and never stored.
 */

export const TENANT = 'tenant-A';
export const ISSUER = 'univ-issuer-01';
export const PREPARER = 'registrar-1';
export const HOLDER = 'principal-1';
export const SCHOOL = 'school-1';
export const STUDENT = '30000000-0000-4000-8000-000000000010';
export const REQUEST = '40000000-0000-4000-8000-000000000010';
export const FIELDS = ['learner_name', 'student_number'];
export const FIRST_ADDRESS = `sha256:${'1'.repeat(64)}`;
export const CORRECTED_ADDRESS = `sha256:${'2'.repeat(64)}`;

export const first = generateKeyPairSync('ed25519');
export const second = generateKeyPairSync('ed25519');
export const pem = (key: typeof first.publicKey) =>
  key.export({ type: 'spki', format: 'pem' }).toString();
export const PRIVATE_BY_CUSTODY: Record<string, typeof first.privateKey> = {
  'transcript.issuer.v1': first.privateKey,
  'transcript.issuer.v2': second.privateKey,
};

/**
 * The stored signed bytes of one issuance. The issue answer never carries them
 * (TranscriptIssuanceResponseDto); a spec reads them from the stored row, as
 * the FR-019 download does.
 */
export function storedArtifactBytes(
  issuances: readonly Record<string, unknown>[],
  issuanceId: string,
): Buffer {
  const row = issuances.find((candidate) => candidate.id === issuanceId);
  if (!row || !(row.artifact_bytes instanceof Uint8Array)) {
    throw new Error(`no stored artifact bytes for issuance ${issuanceId}`);
  }
  return Buffer.from(row.artifact_bytes);
}

export async function issuanceFixture(
  opts: {
    /** Replaces the signer: receives the custody ref and the exact bytes. */
    signWith?: (custodyRef: string, bytes: Buffer) => Promise<Buffer>;
  } = {},
) {
  const projections: Record<string, unknown>[] = [
    {
      id: '50000000-0000-4000-8000-000000000010',
      tenant_id: TENANT,
      student_id: STUDENT,
      version_no: 1,
      content_address: FIRST_ADDRESS,
    },
  ];
  const issuances: Record<string, unknown>[] = [];
  const db = fakePrisma({
    transcript_requests: makeTable([
      {
        id: REQUEST,
        tenant_id: TENANT,
        organization_id: SCHOOL,
        student_id: STUDENT,
        requested_by: PREPARER,
        status: 'pending',
        processed_by: null,
        processed_at: null,
      },
    ]),
    gpa_projections: makeTable(projections),
    transcript_issuances: makeTable(issuances, [
      (r, d) => r.tenant_id === d.tenant_id && r.intent_id === d.intent_id,
      (r, d) =>
        r.tenant_id === d.tenant_id &&
        r.request_id === d.request_id &&
        r.issuance_no === d.issuance_no,
    ]),
    transcript_download_capabilities: makeTable(
      [],
      [
        (r, d) => r.tenant_id === d.tenant_id && r.intent_id === d.intent_id,
        (r, d) => r.token_sha256 === d.token_sha256,
      ],
    ),
    transcript_fee_obligations: makeTable([]),
    user_roles: makeTable([
      {
        user_id: PREPARER,
        tenant_id: TENANT,
        role: 'registrar',
        organization_id: SCHOOL,
      },
      {
        user_id: HOLDER,
        tenant_id: TENANT,
        role: 'principal',
        organization_id: SCHOOL,
      },
    ]),
    student_program_enrollments: {
      findFirst: jest.fn(() => Promise.resolve({ id: 'enr-1' })),
    },
  });
  const audit = { logAwait: jest.fn(() => Promise.resolve(undefined)) };
  (gradeStaffSchoolWhere as jest.Mock).mockResolvedValue({
    students: { school_id: SCHOOL },
  });
  const keys = new TranscriptIssuerKeyService(
    db.client as never,
    audit as never,
  );
  await keys.register(TENANT, PREPARER, {
    intent_id: randomUUID(),
    issuer_id: ISSUER,
    public_key_pem: pem(first.publicKey),
    custody_ref: 'transcript.issuer.v1',
  });
  const documents = new TranscriptDocumentService(
    {
      generateTranscript: jest.fn(() =>
        Promise.resolve({
          student: {
            first_name: 'Ada',
            last_name: 'Lovelace',
            admission_number: 'ADM-1',
          },
          generatedAt: new Date('2026-11-01T00:00:00Z'),
          history: [{ course: 'MATH', grade: 'A' }],
        }),
      ),
    } as never,
    {
      findLatestApproved: jest.fn(() =>
        Promise.resolve({
          issuer_id: ISSUER,
          schema_version: 1,
          allowed_fields: [...FIELDS, 'issue_date'],
        }),
      ),
    } as never,
    audit as never,
    { assertReady: jest.fn(() => Promise.resolve(undefined)) } as never,
  );
  const signer: TranscriptSigner = {
    sign: jest.fn(
      opts.signWith ??
        ((custodyRef: string, bytes: Buffer) =>
          Promise.resolve(sign(null, bytes, PRIVATE_BY_CUSTODY[custodyRef]))),
    ),
  };
  const issuance = new TranscriptIssuanceService(
    db.client as never,
    audit as never,
    keys,
    documents,
    signer,
  );
  const as = (userId: string) =>
    ({ user: { sub: userId, tenant_id: TENANT } }) as never;
  const retrievalService = new TranscriptRetrievalService(
    db.client as never,
    audit as never,
  );
  return {
    db,
    keys,
    projections,
    issuances,
    as,
    issueController: new TranscriptIssuanceController(issuance),
    records: new TranscriptIssuanceRecordController(
      new TranscriptIssuanceRecordService(db.client as never),
    ),
    verifier: new TranscriptVerifyService(db.client as never),
    retrieval: new TranscriptRetrievalController(
      retrievalService,
      new TranscriptCustodyService(db.client as never, audit as never),
    ),
    fees: new TranscriptFeeAccessService(db.client as never),
  };
}
