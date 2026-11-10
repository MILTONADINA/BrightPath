import { StreamableFile } from '@nestjs/common';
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

jest.mock('./grades-read-authorization.helper', () => ({
  gradeStaffSchoolWhere: jest.fn(),
}));

/**
 * US-90.10 (BP-BLUEPRINT-0588-AC-001): after the issuer key is rotated and a source grade
 * is corrected, the original issued bytes still verify with their historical key and the
 * original issuance points to the corrected one. Retrieval goes through a short-lived
 * capability and an outstanding exact-money fee does not deny a protected right.
 * Exercised through the issuance, key, record, verify, retrieval and fee services and
 * their controllers over the migration-equivalent tables.
 */

const TENANT = 'tenant-A';
const ISSUER = 'univ-issuer-01';
const PREPARER = 'registrar-1';
const HOLDER = 'principal-1';
const SCHOOL = 'school-1';
const STUDENT = '30000000-0000-4000-8000-000000000010';
const REQUEST = '40000000-0000-4000-8000-000000000010';
const FIELDS = ['learner_name', 'student_number'];
const FIRST_ADDRESS = `sha256:${'1'.repeat(64)}`;
const CORRECTED_ADDRESS = `sha256:${'2'.repeat(64)}`;

const first = generateKeyPairSync('ed25519');
const second = generateKeyPairSync('ed25519');
const pem = (key: typeof first.publicKey) =>
  key.export({ type: 'spki', format: 'pem' }) as string;
const PRIVATE_BY_CUSTODY: Record<string, typeof first.privateKey> = {
  'transcript.issuer.v1': first.privateKey,
  'transcript.issuer.v2': second.privateKey,
};

const TTL_ENV_NAMES = [
  'TRANSCRIPT_RETENTION_MS',
  'TRANSCRIPT_RETRIEVAL_TTL_MS',
];
const priorTtlEnv = new Map<string, string | undefined>();
beforeAll(() => {
  for (const name of TTL_ENV_NAMES) priorTtlEnv.set(name, process.env[name]);
  process.env.TRANSCRIPT_RETENTION_MS = String(14 * 24 * 60 * 60 * 1000);
  process.env.TRANSCRIPT_RETRIEVAL_TTL_MS = String(5 * 60 * 1000);
});
afterAll(() => {
  for (const [name, value] of priorTtlEnv) {
    if (value === undefined) delete process.env[name];
    else process.env[name] = value;
  }
});

async function setup() {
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
      findFirst: jest.fn(async () => ({ id: 'enr-1' })),
    },
  });
  const audit = { logAwait: jest.fn(async () => undefined) };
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
      generateTranscript: jest.fn(async () => ({
        student: {
          first_name: 'Ada',
          last_name: 'Lovelace',
          admission_number: 'ADM-1',
        },
        generatedAt: new Date('2026-11-01T00:00:00Z'),
        history: [{ course: 'MATH', grade: 'A' }],
      })),
    } as never,
    {
      findLatestApproved: jest.fn(async () => ({
        issuer_id: ISSUER,
        schema_version: 1,
        allowed_fields: [...FIELDS, 'issue_date'],
      })),
    } as never,
    audit as never,
    { assertReady: jest.fn(async () => undefined) } as never,
  );
  const signer: TranscriptSigner = {
    sign: jest.fn(async (custodyRef: string, bytes: Buffer) =>
      sign(null, bytes, PRIVATE_BY_CUSTODY[custodyRef]),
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

const issueDto = () => ({
  intent_id: randomUUID(),
  issuer_id: ISSUER,
  requested_fields: FIELDS,
});

async function readStream(file: StreamableFile): Promise<Buffer> {
  const chunks: Buffer[] = [];
  for await (const chunk of file.getStream()) chunks.push(Buffer.from(chunk));
  return Buffer.concat(chunks);
}

describe('US-90.10 (BP-BLUEPRINT-0588-AC-001) rotation, correction, retrieval and fee', () => {
  it('US-90.10 after a key rotation and a source correction the old bytes still verify with the historical key and point to the corrected issuance', async () => {
    const env = await setup();
    const original = await env.issueController.issue(
      REQUEST,
      issueDto(),
      env.as(HOLDER),
    );
    const originalBytes = Buffer.from(original.artifact_bytes);

    // The issuer key is rotated (version 2), then a source grade is corrected: a new
    // frozen projection exists and the registrar reissues.
    await env.keys.register(TENANT, PREPARER, {
      intent_id: randomUUID(),
      issuer_id: ISSUER,
      public_key_pem: pem(second.publicKey),
      custody_ref: 'transcript.issuer.v2',
    });
    env.projections.push({
      id: '50000000-0000-4000-8000-000000000011',
      tenant_id: TENANT,
      student_id: STUDENT,
      version_no: 2,
      content_address: CORRECTED_ADDRESS,
    });
    const corrected = await env.issueController.issue(
      REQUEST,
      issueDto(),
      env.as(HOLDER),
    );

    expect(corrected.supersedes).toBe(original.id);
    expect(corrected.key_version).toBe(2);
    expect(corrected.source_content_address).toBe(CORRECTED_ADDRESS);

    // The original row and bytes are untouched by the rotation and the correction.
    const stored = env.issuances.find((row) => row.id === original.id) as {
      artifact_bytes: Buffer;
      key_version: number;
      source_content_address: string;
    };
    expect(Buffer.from(stored.artifact_bytes).equals(originalBytes)).toBe(true);
    expect(stored.key_version).toBe(1);
    expect(stored.source_content_address).toBe(FIRST_ADDRESS);

    const oldRecord = await env.records.record(original.id, env.as(HOLDER));
    expect(oldRecord.superseded_by).toBe(corrected.id);
    expect(oldRecord.verification).toMatchObject({
      key_version: 1,
      key_found: true,
      key_state: 'superseded',
      digest_matches: true,
      signature_valid: true,
    });
    const newRecord = await env.records.record(corrected.id, env.as(HOLDER));
    expect(newRecord.superseded_by).toBeNull();
    expect(newRecord.supersedes).toBe(original.id);
    expect(newRecord.verification).toMatchObject({
      key_version: 2,
      key_state: 'active',
      signature_valid: true,
    });

    // Official verification of the old bytes names the historical key version.
    const verdict = await env.verifier.verify(TENANT, {
      issuer_id: ISSUER,
      key_version: 1,
      algorithm: 'ed25519',
      document_base64: originalBytes.toString('base64'),
      signature_base64: original.signature,
    });
    expect(verdict).toMatchObject({
      verified: true,
      key_version: 1,
      key_state: 'superseded',
    });
  });

  it('US-90.10 a revoked historical key is reported on the record and verification refuses', async () => {
    const env = await setup();
    const original = await env.issueController.issue(
      REQUEST,
      issueDto(),
      env.as(HOLDER),
    );
    await env.keys.revoke(TENANT, HOLDER, ISSUER, 1, {
      intent_id: randomUUID(),
      reason: 'key compromise suspected',
    });
    const record = await env.records.record(original.id, env.as(HOLDER));
    expect(record.verification.key_state).toBe('revoked');
    await expect(
      env.verifier.verify(TENANT, {
        issuer_id: ISSUER,
        key_version: 1,
        algorithm: 'ed25519',
        document_base64: Buffer.from(original.artifact_bytes).toString(
          'base64',
        ),
        signature_base64: original.signature,
      }),
    ).rejects.toMatchObject({
      response: { code: 'TRANSCRIPT.KEY.REVOKED' },
    });
  });

  it('US-90.10 retrieval is a short-lived capability, e-mail is a notice only, and an outstanding exact-money fee does not deny the protected right', async () => {
    const env = await setup();
    const issued = await env.issueController.issue(
      REQUEST,
      issueDto(),
      env.as(HOLDER),
    );
    env.db.client.transcript_fee_obligations.rows.push({
      id: randomUUID(),
      tenant_id: TENANT,
      request_id: REQUEST,
      amount: '500.00',
      currency: 'KES',
      schedule_version: 1,
    });

    await expect(
      env.fees.decideRetrievalAccess(REQUEST, TENANT, true),
    ).resolves.toEqual({
      request_id: REQUEST,
      access: 'granted',
      fee_status: 'outstanding',
    });
    await expect(
      env.fees.totalCurrentObligations(STUDENT, TENANT),
    ).resolves.toEqual({
      currency: 'KES',
      amount: '500.00',
      request_count: 1,
    });

    const minted = await env.retrieval.mint(
      issued.id,
      { intent_id: randomUUID() } as never,
      env.as(HOLDER),
    );
    expect(minted.expires_at.getTime() - Date.now()).toBeLessThanOrEqual(
      5 * 60 * 1000 + 1000,
    );
    expect(minted.email_notice?.body).toContain('No transcript is attached');
    const file = await env.retrieval.download(
      issued.id,
      minted.capability as string,
      env.as(HOLDER),
    );
    expect(
      (await readStream(file)).equals(Buffer.from(issued.artifact_bytes)),
    ).toBe(true);
  });
});
