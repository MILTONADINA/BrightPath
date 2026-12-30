import { StreamableFile } from '@nestjs/common';
import { randomUUID } from 'crypto';
import { routeResponseMismatches } from '../common/testing/response-shape.spec-helper';
import { TranscriptIssuanceController } from './transcript-issuance.controller';
import {
  FIELDS,
  HOLDER,
  ISSUER,
  REQUEST,
  issuanceFixture,
} from './transcript-issuance-fixture.spec-helper';

// FR-026: open the activation gate so issuance itself is exercised;
// fr-026-activation-gate.spec.ts proves the unmocked gate refuses.
jest.mock('./transcript-activation-gate.helper', () => ({
  ...jest.requireActual('./transcript-activation-gate.helper'),
  assertTranscriptActivationEvidenced: jest.fn().mockResolvedValue(undefined),
}));
jest.mock('./grades-read-authorization.helper', () => ({
  gradeStaffSchoolWhere: jest.fn(),
}));

/**
 * INV-CONTRACT-023 / FR-018: the issue answer is the issuance projection, never
 * the stored row. The signed bytes (`artifact_bytes`, Prisma Bytes) stay out of
 * the JSON body and are retrieved only through the FR-019 capability download.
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

async function readStream(file: StreamableFile): Promise<Buffer> {
  const chunks: Buffer[] = [];
  for await (const chunk of file.getStream()) chunks.push(Buffer.from(chunk));
  return Buffer.concat(chunks);
}

describe('INV-CONTRACT-023 transcript issuance publishes its projection, not the row', () => {
  it('issue: no artifact bytes in the JSON answer, a replay answers the same body, the bytes download by capability', async () => {
    const env = await issuanceFixture();
    const dto = {
      intent_id: randomUUID(),
      issuer_id: ISSUER,
      requested_fields: FIELDS,
    };
    const issued = await env.issueController.issue(
      REQUEST,
      dto,
      env.as(HOLDER),
    );
    const replay = await env.issueController.issue(
      REQUEST,
      dto,
      env.as(HOLDER),
    );

    const wire = JSON.parse(JSON.stringify(issued)) as Record<string, unknown>;
    for (const withheld of [
      'artifact_bytes',
      'tenant_id',
      'intent_id',
      'issued_by',
    ]) {
      expect(wire).not.toHaveProperty(withheld);
    }
    expect(JSON.stringify(replay)).toBe(JSON.stringify(issued));
    expect(env.issuances).toHaveLength(1);
    for (const body of [issued, replay]) {
      expect(
        routeResponseMismatches(TranscriptIssuanceController, 'issue', body),
      ).toEqual([]);
    }

    const stored = env.issuances[0] as { id: string; artifact_bytes: Buffer };
    expect(issued.id).toBe(stored.id);
    const minted = await env.retrieval.mint(
      issued.id,
      { intent_id: randomUUID() } as never,
      env.as(HOLDER),
    );
    const file = await env.retrieval.download(
      issued.id,
      minted.capability as string,
      env.as(HOLDER),
    );
    expect(
      (await readStream(file)).equals(Buffer.from(stored.artifact_bytes)),
    ).toBe(true);
  });
});
