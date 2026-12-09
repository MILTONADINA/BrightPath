/**
 * ADR-007 D-CP-2: the operator-session adapter. The session AUTHORITY is a
 * test double (who holds it, and which elevation purpose proves MFA, is an open
 * owner/CTO question); everything behind it is real: the control service, the
 * admission and transition stores, PostgreSQL (PGlite) with the repository's
 * migrations, and root-signed receipts. A session alone never widens.
 */
import { ReleaseAuthorityAdmissionStore } from './release-authority-admission.service';
import { ReleaseAuthorityControlService } from './release-authority-control.service';
import { ReleaseAuthorityControlStore } from './release-authority-control-store.service';
import { ReleaseAuthorityStore } from './release-authority-store.service';
import {
  OperatorSessionControlAuthority,
  closedOperatorSession,
  type ControlContextSource,
  type OperatorSessionSource,
} from './release-authority-operator-session.adapter';
import { controlAuthorityFrom } from './release-authority-control.providers';
import {
  transitionIdempotencyKey,
  transitionRequestDigest,
  type TransitionRequest,
} from './release-authority-transition.helper';
import {
  practiceBaselineBody,
  practiceBaselineContract,
  type PracticeBaselineInput,
} from './practice-baseline-manifest.helper';
import { manifestDigest } from './manifest-admission.helper';
import {
  startReleaseAuthorityDb,
  type ReleaseAuthorityDb,
} from './testing/release-authority-pglite.fixtures';
import { practiceWorld } from './testing/practice-flow.fixtures';

const world = practiceWorld();
const ACTOR = 'practice-owner-principal';
const REF = 'session-ref-1';

type Facts = Record<string, unknown>;
const facts = (request: TransitionRequest, over: Facts = {}): Facts => ({
  principal: ACTOR,
  owner: true,
  platform_operator: true,
  mfa_stepped_up: true,
  channel: 'OPERATOR',
  csrf_verified: false,
  rate_limit_allowed: true,
  idempotency_key: transitionIdempotencyKey(request),
  evidence_digest: transitionRequestDigest(request),
  ...over,
});

describe('operator-session adapter (D-CP-2) through the real control service', () => {
  let db: ReleaseAuthorityDb;
  let control: ReleaseAuthorityControlService;
  let answer: (reference: string) => unknown = () => null;
  const sessions: OperatorSessionSource = {
    resolve: async (reference) => answer(reference),
    // ADR-007 Amendment 4 ruling R1: the step-up spend (real source: release-authority-operator-session.source).
    consume: async () => true,
  };
  const contexts: ControlContextSource = {
    resolve: async () => world.context(contract),
  };
  const input: PracticeBaselineInput = {
    target: world.target,
    artifact_manifest_digest: world.artifact_digest,
    catalogue_digest: world.catalogue_digest,
    catalogue_ids: world.context().catalogue_ids,
    proof: world.proof,
    sequence: 1,
    effective_from: world.from,
    effective_to: world.to,
  };
  const body = practiceBaselineBody(input);
  const contract = practiceBaselineContract(input);
  const digest = manifestDigest(body);
  const request = (receipt: boolean, id = 'one'): TransitionRequest => ({
    target_key: world.target_key,
    manifest_digest: digest,
    from: 'DISABLED',
    to: 'STAGED',
    expected_row_version: 1,
    intent_id: `intent-${id}`,
    request_id: `req-${id}`,
    actor_ref: ACTOR,
    owner_receipt: receipt
      ? world.receipt({
          manifest_digest: digest,
          from: 'DISABLED',
          to: 'STAGED',
          intent_id: `intent-${id}`,
        })
      : null,
  });
  const auditRows = () => db.prisma.release_authority_audit.count();

  beforeAll(async () => {
    db = await startReleaseAuthorityDb();
    const admissions = new ReleaseAuthorityAdmissionStore(db.prisma);
    control = new ReleaseAuthorityControlService(
      admissions,
      new ReleaseAuthorityStore(db.prisma),
      new OperatorSessionControlAuthority(sessions, contexts),
      new ReleaseAuthorityControlStore(db.prisma),
    );
    const intent = (what: string) => ({
      intent_id: `admit-${what}`,
      request_id: `admit-req-${what}`,
      actor_ref: ACTOR,
    });
    await admissions.admitArtifact(
      world.artifact_bytes,
      world.context(),
      intent('artifact'),
    );
    const admitted = await admissions.admitProfile(
      world.sign(body),
      world.context(contract),
      intent('baseline'),
    );
    expect(admitted.outcome).toBe('ADMITTED');
  }, 120_000);
  afterAll(async () => {
    await db.stop();
  });

  const refusedNoSession = {
    outcome: 'REFUSED',
    code: 'OPERATOR_SESSION_REQUIRED',
  };

  it('an unknown or expired session reference answers no session and writes nothing', async () => {
    answer = () => null;
    const before = await auditRows();
    expect(await control.transition(REF, request(true))).toEqual(
      refusedNoSession,
    );
    expect(await auditRows()).toBe(before);
  });

  it.each([
    ['not a platform operator', { platform_operator: false }],
    ['no MFA step-up', { mfa_stepped_up: false }],
    ['rate limit exceeded', { rate_limit_allowed: false }],
    ['BFF channel without CSRF', { channel: 'BFF', csrf_verified: false }],
    ['another idempotency key', { idempotency_key: 'another-key' }],
    ['another evidence digest', { evidence_digest: 'sha256:other' }],
    ['another principal than the audited actor', { principal: 'someone-else' }],
  ])('refuses a session with %s', async (_name, over) => {
    const req = request(true);
    answer = () => facts(req, over);
    const before = await auditRows();
    expect(await control.transition(REF, req)).toEqual(refusedNoSession);
    expect(await auditRows()).toBe(before);
  });

  it('refuses facts that are not a closed, well-typed session', async () => {
    const req = request(true);
    for (const raw of [
      { ...facts(req), extra_claim: 'admin' },
      { ...facts(req), owner: 'true' },
      { ...facts(req), channel: 'WEB' },
      { ...facts(req), principal: '' },
      'owner',
      null,
    ]) {
      answer = () => raw;
      expect(await control.transition(REF, req)).toEqual(refusedNoSession);
    }
    answer = () => {
      throw new Error('session store down');
    };
    expect(await control.transition(REF, req)).toEqual(refusedNoSession);
  });

  it('a valid operator session that is not the owner never widens', async () => {
    const req = request(true);
    answer = () => facts(req, { owner: false });
    expect(await control.transition(REF, req)).toEqual({
      outcome: 'REFUSED',
      code: 'OWNER_REQUIRED',
    });
  });

  it('an owner session WITHOUT the root-signed receipt never widens (a session alone carries no authority)', async () => {
    const req = request(false, 'norcpt');
    answer = () => facts(req);
    const before = await auditRows();
    expect(await control.transition(REF, req)).toEqual({
      outcome: 'REFUSED',
      code: 'OWNER_RECEIPT_REQUIRED',
    });
    expect(await auditRows()).toBe(before);
  });

  it('an owner session with the root-signed receipt commits DISABLED -> STAGED', async () => {
    const req = request(true);
    answer = (reference) => (reference === REF ? facts(req) : null);
    expect(await control.transition(REF, req)).toMatchObject({
      outcome: 'COMMITTED',
      state: 'STAGED',
    });
  });
});

describe('operator-session adapter: pure shape and wiring', () => {
  it('closedOperatorSession returns only the nine named fields', () => {
    const req = request0();
    expect(closedOperatorSession(facts(req))).toEqual(facts(req));
  });

  it('is installed only when BOTH sources exist; otherwise nothing resolves', async () => {
    const source: OperatorSessionSource = {
      resolve: async () => ({}),
      consume: async () => true,
    };
    const ctx: ControlContextSource = { resolve: async () => null };
    for (const authority of [
      controlAuthorityFrom(undefined, undefined),
      controlAuthorityFrom(source, undefined),
      controlAuthorityFrom(undefined, ctx),
    ]) {
      expect(await authority.session(REF)).toBeNull();
      expect(await authority.context()).toBeNull();
    }
    expect(controlAuthorityFrom(source, ctx)).toBeInstanceOf(
      OperatorSessionControlAuthority,
    );
  });
});

function request0(): TransitionRequest {
  return {
    target_key: world.target_key,
    manifest_digest: 'sha256:' + 'a'.repeat(64),
    from: 'DISABLED',
    to: 'STAGED',
    expected_row_version: 1,
    intent_id: 'intent-x',
    request_id: 'req-x',
    actor_ref: ACTOR,
  };
}
