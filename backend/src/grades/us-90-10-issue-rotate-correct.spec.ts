import { StreamableFile } from '@nestjs/common';
import { randomUUID } from 'crypto';
import {
  CORRECTED_ADDRESS,
  FIELDS,
  FIRST_ADDRESS,
  HOLDER,
  ISSUER,
  PREPARER,
  REQUEST,
  STUDENT,
  TENANT,
  issuanceFixture,
  pem,
  second,
  storedArtifactBytes,
} from './transcript-issuance-fixture.spec-helper';

// FR-026: open the activation gate so these cases exercise issuance past it;
// fr-026-activation-gate.spec.ts proves the unmocked gate refuses.
jest.mock('./transcript-activation-gate.helper', () => ({
  ...jest.requireActual('./transcript-activation-gate.helper'),
  assertTranscriptActivationEvidenced: jest.fn().mockResolvedValue(undefined),
}));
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

const setup = () => issuanceFixture();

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
    const originalBytes = storedArtifactBytes(env.issuances, original.id);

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
        document_base64: storedArtifactBytes(
          env.issuances,
          original.id,
        ).toString('base64'),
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
      env.fees.decideRetrievalAccess(REQUEST, TENANT, HOLDER, true),
    ).resolves.toEqual({
      request_id: REQUEST,
      access: 'granted',
      fee_status: 'outstanding',
    });
    await expect(
      env.fees.totalCurrentObligations(STUDENT, TENANT, HOLDER),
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
      (await readStream(file)).equals(
        storedArtifactBytes(env.issuances, issued.id),
      ),
    ).toBe(true);
  });
});

describe('BP-BLUEPRINT-0588-001 FR-020 / US-90.10 fee, rotation and historical verification', () => {
  it('BP-BLUEPRINT-0588-001 FR-020 a fee is an exact-money obligation that holds only an unprotected retrieval, and the old bytes stay verifiable after rotation', async () => {
    const env = await setup();
    const original = await env.issueController.issue(
      REQUEST,
      issueDto(),
      env.as(HOLDER),
    );
    env.db.client.transcript_fee_obligations.rows.push({
      id: randomUUID(),
      tenant_id: TENANT,
      request_id: REQUEST,
      amount: '1250.50',
      currency: 'KES',
      schedule_version: 1,
    });
    // Exact decimal total, never a Boolean paid flag.
    await expect(
      env.fees.totalCurrentObligations(STUDENT, TENANT, HOLDER),
    ).resolves.toEqual({
      currency: 'KES',
      amount: '1250.50',
      request_count: 1,
    });
    // The fee never silently denies a protected right but does hold an unprotected one.
    await expect(
      env.fees.decideRetrievalAccess(REQUEST, TENANT, HOLDER, true),
    ).resolves.toMatchObject({ access: 'granted', fee_status: 'outstanding' });
    const held = await env.fees.decideRetrievalAccess(
      REQUEST,
      TENANT,
      HOLDER,
      false,
    );
    expect(held.access).not.toBe('granted');
    expect(held.fee_status).toBe('outstanding');

    // Key rotation: the old bytes keep verifying under the historical key version.
    await env.keys.register(TENANT, PREPARER, {
      intent_id: randomUUID(),
      issuer_id: ISSUER,
      public_key_pem: pem(second.publicKey),
      custody_ref: 'transcript.issuer.v2',
    });
    const record = await env.records.record(original.id, env.as(HOLDER));
    expect(record.verification).toMatchObject({
      key_version: 1,
      key_state: 'superseded',
      signature_valid: true,
      digest_matches: true,
    });
  });

  it('BP-BLUEPRINT-0588-001 US-90.10 bytes altered after issuance fail verification under the historical key while the original bytes still pass', async () => {
    const env = await setup();
    const original = await env.issueController.issue(
      REQUEST,
      issueDto(),
      env.as(HOLDER),
    );
    await env.keys.register(TENANT, PREPARER, {
      intent_id: randomUUID(),
      issuer_id: ISSUER,
      public_key_pem: pem(second.publicKey),
      custody_ref: 'transcript.issuer.v2',
    });
    const good = storedArtifactBytes(env.issuances, original.id);
    const input = (bytes: Buffer) => ({
      issuer_id: ISSUER,
      key_version: 1,
      algorithm: 'ed25519',
      document_base64: bytes.toString('base64'),
      signature_base64: original.signature,
    });
    await expect(
      env.verifier.verify(TENANT, input(good)),
    ).resolves.toMatchObject({
      verified: true,
      key_version: 1,
      key_state: 'superseded',
    });
    const altered = Buffer.concat([good, Buffer.from(' ')]);
    await expect(
      env.verifier.verify(TENANT, input(altered)),
    ).rejects.toBeDefined();
  });
});
