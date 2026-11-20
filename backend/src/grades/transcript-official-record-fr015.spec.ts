import { NotFoundException, ConflictException } from '@nestjs/common';
import { generateKeyPairSync, randomUUID, sign } from 'crypto';
import { TranscriptIssuanceRecordService } from './transcript-issuance-record.service';
import { TranscriptIssuanceRecordController } from './transcript-issuance-record.controller';
import {
  fakePrisma,
  makeTable,
  type Row,
} from './transcript-issuer-key-fake.spec-helper';
import { buildIssuanceArtifact } from './transcript-issuance-state.helper';
import { transcriptRequestSchoolWhere } from './transcript-request-scope.helper';

jest.mock('./transcript-request-scope.helper', () => ({
  transcriptRequestSchoolWhere: jest.fn(),
}));

/**
 * FR-015 (BP-BLUEPRINT-0586-001): an official issuance record binds issuer, exact
 * bytes, issuance time, algorithm and key version, and re-verifies them on read. A
 * digest mismatch is refused; a sibling school's issuance is the same 404 as a missing
 * one. Exercised through the service and the controller route.
 */

const TENANT = 'tenant-A';
const ISSUER = 'univ-issuer-01';
const CALLER = 'registrar-1';
const SCHOOL = 'school-1';
const SIBLING = 'school-2';
const REQUEST = '40000000-0000-4000-8000-000000000015';
const ISSUANCE = '60000000-0000-4000-8000-000000000015';
const PROJECTION = '50000000-0000-4000-8000-000000000015';
const ADDRESS = `sha256:${'b'.repeat(64)}`;
const ISSUED_AT = new Date('2026-11-10T12:00:00.000Z');

const { publicKey, privateKey } = generateKeyPairSync('ed25519');
const PUBLIC_PEM = publicKey.export({ type: 'spki', format: 'pem' }) as string;
const OTHER = generateKeyPairSync('ed25519');
const OTHER_PEM = OTHER.publicKey.export({
  type: 'spki',
  format: 'pem',
}) as string;

function signedRow(overrides: Row = {}): Row {
  const artifact = buildIssuanceArtifact({
    issuerId: ISSUER,
    schemaVersion: 1,
    document: { learner_name: 'A. Learner' },
    sourceProjectionId: PROJECTION,
    sourceContentAddress: ADDRESS,
    issuedAt: ISSUED_AT,
  });
  return {
    id: ISSUANCE,
    tenant_id: TENANT,
    request_id: REQUEST,
    issuance_no: 1,
    intent_id: randomUUID(),
    issuer_id: ISSUER,
    schema_version: 1,
    source_projection_id: PROJECTION,
    source_content_address: ADDRESS,
    artifact_digest: artifact.digest,
    artifact_bytes: artifact.bytes,
    algorithm: 'ed25519',
    key_version: 1,
    signature: sign(null, artifact.bytes, privateKey).toString('base64'),
    transitions: [],
    supersedes: null,
    issued_by: CALLER,
    issued_at: ISSUED_AT,
    retrieval_expires_at: new Date('2026-12-10T12:00:00.000Z'),
    ...overrides,
  };
}

function setup(
  opts: {
    issuance?: Row | null;
    requestSchool?: string;
    keyPem?: string | null;
    extraIssuances?: Row[];
  } = {},
) {
  const issuances: Row[] = [
    ...(opts.issuance === null ? [] : [opts.issuance ?? signedRow()]),
    ...(opts.extraIssuances ?? []),
  ];
  const requests: Row[] = [
    {
      id: REQUEST,
      tenant_id: TENANT,
      organization_id: opts.requestSchool ?? SCHOOL,
    },
  ];
  const keys: Row[] =
    opts.keyPem === null
      ? []
      : [
          {
            tenant_id: TENANT,
            issuer_id: ISSUER,
            key_version: 1,
            public_key_pem: opts.keyPem ?? PUBLIC_PEM,
          },
        ];
  const prisma = fakePrisma({
    transcript_issuances: makeTable(issuances),
    transcript_requests: makeTable(requests),
    transcript_issuer_keys: makeTable(keys),
  });
  (transcriptRequestSchoolWhere as jest.Mock).mockResolvedValue({
    tenant_id: TENANT,
    organization_id: { in: [SCHOOL] },
  });
  const service = new TranscriptIssuanceRecordService(prisma.client as never);
  const controller = new TranscriptIssuanceRecordController(service);
  return { service, controller };
}

const caller = { userId: CALLER, roles: ['registrar'] };

beforeEach(() => jest.clearAllMocks());

describe('FR-015 official issuance record binds and re-verifies issuer, bytes, time and key', () => {
  it('FR-015 record reports the issuer, issued_at, exact-bytes digest, algorithm and key version, with the signature verified', async () => {
    const { service } = setup();
    const record = await service.record(TENANT, caller, ISSUANCE);
    expect(record).toMatchObject({
      id: ISSUANCE,
      issuer_id: ISSUER,
      issued_at: ISSUED_AT,
      artifact_digest: expect.stringMatching(/^sha256:[0-9a-f]{64}$/),
      issuance_no: 1,
      supersedes: null,
      verification: {
        algorithm: 'ed25519',
        key_version: 1,
        key_found: true,
        digest_matches: true,
        signature_valid: true,
      },
    });
  });

  it('FR-015 route returns the same record for the authenticated tenant and caller', async () => {
    const { controller } = setup();
    const req = {
      user: { sub: CALLER, tenant_id: TENANT },
      authorizedRoles: ['registrar'],
    } as never;
    const record = await controller.record(ISSUANCE, req);
    expect(record.verification.signature_valid).toBe(true);
    expect(record.issuer_id).toBe(ISSUER);
  });

  it('FR-015 a signature that does not verify against the bound key version is reported false, not as verified', async () => {
    const { service } = setup({ keyPem: OTHER_PEM });
    const record = await service.record(TENANT, caller, ISSUANCE);
    expect(record.verification.signature_valid).toBe(false);
    expect(record.verification.key_found).toBe(true);
  });

  it('FR-015 stored bytes that no longer match the recorded digest are refused as a conflict', async () => {
    const tampered = signedRow({
      artifact_bytes: Buffer.from('{"schema":"tampered"}', 'utf8'),
    });
    const { service } = setup({ issuance: tampered });
    const error = await service
      .record(TENANT, caller, ISSUANCE)
      .catch((e: unknown) => e);
    expect(error).toBeInstanceOf(ConflictException);
    expect((error as ConflictException).getResponse()).toMatchObject({
      code: 'TRANSCRIPT.ISSUANCE.DIGEST_MISMATCH',
    });
  });

  it('FR-015 a sibling-school issuance is the same not-found as a missing one', async () => {
    const { service } = setup({ requestSchool: SIBLING });
    const sibling = await service
      .record(TENANT, caller, ISSUANCE)
      .catch((e: unknown) => e);
    const missing = await service
      .record(TENANT, caller, randomUUID())
      .catch((e: unknown) => e);
    expect(sibling).toBeInstanceOf(NotFoundException);
    expect(missing).toBeInstanceOf(NotFoundException);
    expect((sibling as NotFoundException).message).toBe(
      (missing as NotFoundException).message,
    );
  });

  it('FR-015 a missing issuer key is reported as key_found false and never as a valid signature', async () => {
    const { service } = setup({ keyPem: null });
    const record = await service.record(TENANT, caller, ISSUANCE);
    expect(record.verification).toMatchObject({
      key_found: false,
      signature_valid: false,
    });
  });
});

describe('BP-BLUEPRINT-0586-001 FR-015 an official issuance binds issuer, exact bytes, time and mechanism; a seal image supplies no authority', () => {
  it('BP-BLUEPRINT-0586-001 FR-015 a scanned-seal image stored in place of the signature is reported as an invalid signature although issuer, time and digest are present', async () => {
    const scanned = signedRow({
      signature: Buffer.from('\x89PNG scanned seal image').toString('base64'),
    });
    const { service } = setup({ issuance: scanned });
    const record = await service.record(TENANT, caller, ISSUANCE);
    expect(record).toMatchObject({ issuer_id: ISSUER, issued_at: ISSUED_AT });
    expect(record.verification).toMatchObject({
      digest_matches: true,
      key_found: true,
      signature_valid: false,
    });
  });

  it('BP-BLUEPRINT-0586-001 FR-015 a valid signature over different bytes does not authenticate the stored bytes', async () => {
    const forged = signedRow({
      signature: sign(
        null,
        Buffer.from('some other document', 'utf8'),
        privateKey,
      ).toString('base64'),
    });
    const { service } = setup({ issuance: forged });
    const record = await service.record(TENANT, caller, ISSUANCE);
    expect(record.verification.signature_valid).toBe(false);
  });

  it('BP-BLUEPRINT-0586-001 FR-015 the record exposes the binding but never the signed bytes or the raw signature, and names the superseding issuance', async () => {
    const successor = signedRow({
      id: '60000000-0000-4000-8000-000000000099',
      issuance_no: 2,
      supersedes: ISSUANCE,
    });
    const { service } = setup({ extraIssuances: [successor] });
    const record = await service.record(TENANT, caller, ISSUANCE);
    expect(record.superseded_by).toBe(successor.id);
    expect(record).not.toHaveProperty('artifact_bytes');
    expect(record).not.toHaveProperty('signature');
    expect(record.verification.algorithm).toBe('ed25519');
    expect(record.verification.key_version).toBe(1);
  });
});
