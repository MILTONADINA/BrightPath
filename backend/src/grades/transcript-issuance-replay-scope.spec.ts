import { ConflictException, NotFoundException } from '@nestjs/common';
import { randomUUID } from 'crypto';
import { assertTranscriptActivationEvidenced } from './transcript-activation-gate.helper';
import {
  FIELDS,
  HOLDER,
  ISSUER,
  REQUEST,
  SCHOOL,
  TENANT,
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
 * API_DESIGN_SPEC.md:38: "`idempotency_key` reserves/deduplicates one intent and
 * is bound to the catalogue operation, actor/scope, `intent_id` and
 * effect-defining digest". Feature 90:295: the key and `intent_id` are "both
 * bound to `catalogue_operation_id`, actor/scope and semantic digest". A
 * replay therefore passes the first write's school scope before any stored
 * answer is read, and only the issuing actor is answered from it.
 */
const OUTSIDER = 'principal-outside';
const COLLEAGUE = 'principal-2';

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

async function issuedFixture() {
  const env = await issuanceFixture();
  const roles = (env.db.client.user_roles as { rows: unknown[] }).rows;
  roles.push(
    {
      user_id: OUTSIDER,
      tenant_id: TENANT,
      role: 'principal',
      organization_id: 'school-2',
    },
    {
      user_id: COLLEAGUE,
      tenant_id: TENANT,
      role: 'principal',
      organization_id: SCHOOL,
    },
  );
  const dto = {
    intent_id: randomUUID(),
    issuer_id: ISSUER,
    requested_fields: FIELDS,
  };
  const issued = await env.issueController.issue(REQUEST, dto, env.as(HOLDER));
  return { env, dto, issued };
}

async function refusal(promise: Promise<unknown>) {
  const error = await promise.then(
    () => null,
    (caught: unknown) => caught,
  );
  if (!(error instanceof Error)) throw new Error('expected a refusal');
  return error;
}

describe('F-1 transcript issue replay is bound to the first write scope and actor', () => {
  it('an outsider learns nothing from known versus unknown intent even when activation is blocked', async () => {
    const { env, dto } = await issuedFixture();
    jest
      .mocked(assertTranscriptActivationEvidenced)
      .mockRejectedValueOnce(new ConflictException('activation blocked'));
    try {
      const known = await refusal(
        env.issueController.issue(REQUEST, dto, env.as(OUTSIDER)),
      );
      const unknown = await refusal(
        env.issueController.issue(
          REQUEST,
          { ...dto, intent_id: randomUUID() },
          env.as(OUTSIDER),
        ),
      );
      expect(known).toBeInstanceOf(NotFoundException);
      expect(unknown).toBeInstanceOf(NotFoundException);
      expect(JSON.stringify((known as NotFoundException).getResponse())).toBe(
        JSON.stringify((unknown as NotFoundException).getResponse()),
      );
    } finally {
      jest.mocked(assertTranscriptActivationEvidenced).mockReset();
      jest
        .mocked(assertTranscriptActivationEvidenced)
        .mockResolvedValue(undefined);
    }
  });

  it('a same-tenant caller outside the request school gets the ordinary 404, identical whether the intent exists or not', async () => {
    const { env, dto } = await issuedFixture();
    const known = await refusal(
      env.issueController.issue(REQUEST, dto, env.as(OUTSIDER)),
    );
    const unknown = await refusal(
      env.issueController.issue(
        REQUEST,
        { ...dto, intent_id: randomUUID() },
        env.as(OUTSIDER),
      ),
    );
    expect(known).toBeInstanceOf(NotFoundException);
    expect(unknown).toBeInstanceOf(NotFoundException);
    expect(JSON.stringify((known as NotFoundException).getResponse())).toBe(
      JSON.stringify((unknown as NotFoundException).getResponse()),
    );
    expect(env.issuances).toHaveLength(1);
  });

  it('another in-scope actor presenting the same intent is refused as a reused intent, never answered the stored issuance', async () => {
    const { env, dto } = await issuedFixture();
    const error = await refusal(
      env.issueController.issue(REQUEST, dto, env.as(COLLEAGUE)),
    );
    expect(error).toBeInstanceOf(ConflictException);
    expect(JSON.stringify((error as ConflictException).getResponse())).toBe(
      JSON.stringify(
        new ConflictException(
          'This intent_id was already used for a different transcript issuance',
        ).getResponse(),
      ),
    );
    expect(env.issuances).toHaveLength(1);
  });

  it('the issuing actor in scope still replays the first answer', async () => {
    const { env, dto, issued } = await issuedFixture();
    const replay = await env.issueController.issue(
      REQUEST,
      dto,
      env.as(HOLDER),
    );
    expect(JSON.stringify(replay)).toBe(JSON.stringify(issued));
    expect(env.issuances).toHaveLength(1);
  });
});

/**
 * API_DESIGN_SPEC.md:38: the key is also bound to the effect-defining digest.
 * `requested_fields` defines what the signed document may carry, so the same
 * issuing actor replaying the intent with another field set is the reused-intent
 * conflict, never the first issuance.
 */
describe('F-1 transcript issue replay is bound to the requested field set', () => {
  const REUSED = new ConflictException(
    'This intent_id was already used for a different transcript issuance',
  ).getResponse();

  it('the issuing actor replaying with a wider field set gets the reused-intent 409', async () => {
    const { env, dto } = await issuedFixture();
    const error = await refusal(
      env.issueController.issue(
        REQUEST,
        { ...dto, requested_fields: [...FIELDS, 'issue_date'] },
        env.as(HOLDER),
      ),
    );
    expect(error).toBeInstanceOf(ConflictException);
    expect(JSON.stringify((error as ConflictException).getResponse())).toBe(
      JSON.stringify(REUSED),
    );
    expect(env.issuances).toHaveLength(1);
  });

  it('the issuing actor replaying with a narrower field set gets the reused-intent 409', async () => {
    const { env, dto } = await issuedFixture();
    const error = await refusal(
      env.issueController.issue(
        REQUEST,
        { ...dto, requested_fields: [FIELDS[0]] },
        env.as(HOLDER),
      ),
    );
    expect(error).toBeInstanceOf(ConflictException);
    expect(env.issuances).toHaveLength(1);
  });

  it('the same field set in another order is the same intent and replays the first answer', async () => {
    const { env, dto, issued } = await issuedFixture();
    const replay = await env.issueController.issue(
      REQUEST,
      { ...dto, requested_fields: [...FIELDS].reverse() },
      env.as(HOLDER),
    );
    expect(JSON.stringify(replay)).toBe(JSON.stringify(issued));
    expect(env.issuances).toHaveLength(1);
  });

  it('a row issued before the digest column falls back to the recorded document keys', async () => {
    const { env, dto, issued } = await issuedFixture();
    env.issuances[0].requested_fields_digest = null;
    const missing = await refusal(
      env.issueController.issue(
        REQUEST,
        { ...dto, requested_fields: [FIELDS[0]] },
        env.as(HOLDER),
      ),
    );
    expect(missing).toBeInstanceOf(ConflictException);
    const same = await env.issueController.issue(REQUEST, dto, env.as(HOLDER));
    expect(JSON.stringify(same)).toBe(JSON.stringify(issued));
  });
});
