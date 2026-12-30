// The BFF intake attaches the server-side web session id to the principal it
// authenticated (bffSessionIdOf); this unit spec stands in for that intake
// with the request's own field. The real intake is proved in
// release-authority-control.transport.bff-session.spec.ts and over HTTP.
jest.mock('../auth/bff-session-authenticator', () => ({
  bffSessionIdOf: (principal: { sessionId?: unknown } | undefined) =>
    typeof principal?.sessionId === 'string' ? principal.sessionId : null,
}));
import { HttpException } from '@nestjs/common';
import type { AuthenticatedRequest } from '../auth/authenticated-request.interface';
import { PrismaService } from '../prisma/prisma.service';
import {
  isPlainObject,
  sha256Digest,
} from './release-authority-canonical.helper';
import { ReleaseAuthorityControlController } from './release-authority-control.controller';
import type {
  ControlOwnerAct,
  ControlTransitionDto,
} from './release-authority-control.dto';
import { uninstalledControlAuthority } from './release-authority-control.providers';
import {
  ReleaseAuthorityControlService,
  type ControlAuthority,
  type OperatorSession,
} from './release-authority-control.service';
import {
  CONTROL_ACTOR_MISMATCH,
  CONTROL_OWNER_ACT_REFUSED,
  CONTROL_SESSION_REQUIRED,
} from './release-authority-control.transport.helper';
import { admissionIdempotencyKey } from './release-authority-admission-write.helper';
import { commitTransition } from './release-authority-store-transition.helper';
import {
  isPreCommitFailure,
  transitionIdempotencyKey,
  transitionRequestDigest,
  type TransitionRequest,
  type TransitionOutcome,
} from './release-authority-transition.helper';
import type { AdmissionContext } from './manifest-admission.helper';
import {
  deploymentTargetKey,
  type BootPolicy,
} from './release-authority.types';
import type { ReleaseActivationState } from '../release-activation/release-activation-states';
import {
  ownerReceipt,
  testPolicy,
  testSigner,
  TEST_CATALOGUE_DIGEST,
  TEST_CATALOGUE_IDS,
  TEST_TARGET,
} from './testing/release-authority.fixtures';
import { stubDelegateMethod } from '../common/testing/stub-delegate-method.spec-helper';

/**
 * T3: the control-plane transport must never add authority. The store's real
 * transaction body (commitTransition) is exercised against a stubbed Prisma
 * client, as the existing control-plane spec does, so the edge table, the
 * root-signed WIDEN receipt check and the row_version compare-and-set are
 * production code; only the database is a mock.
 */

const signer = testSigner('disposable-control-owner');
const policy: BootPolicy = testPolicy([
  {
    signer,
    roles: [
      'OWNER_APPROVER',
      'RECOVERY_ROOT',
      'ARTIFACT_SIGNER',
      'PROFILE_SIGNER',
    ],
  },
]);
const targetKey = deploymentTargetKey(TEST_TARGET);
const now = new Date('2026-06-01T00:00:00Z');
const context: AdmissionContext = {
  policy,
  policy_digest: sha256Digest('policy'),
  target: TEST_TARGET,
  catalogue_digest: TEST_CATALOGUE_DIGEST,
  catalogue_ids: TEST_CATALOGUE_IDS,
  now,
};
const manifestDigest = sha256Digest('profile');

function request(
  overrides: Partial<TransitionRequest> = {},
): TransitionRequest {
  return {
    target_key: targetKey,
    manifest_digest: manifestDigest,
    from: 'DISABLED',
    to: 'STAGED',
    expected_row_version: 1,
    intent_id: 'intent-1',
    request_id: 'request-1',
    actor_ref: 'owner',
    owner_receipt: null,
    anti_rollback_receipt: null,
    ...overrides,
  };
}

function dtoFor(
  req: TransitionRequest,
  owner_act: ControlOwnerAct,
): ControlTransitionDto {
  return {
    intent_id: req.intent_id,
    request_id: req.request_id,
    actor_ref: req.actor_ref,
    target_key: req.target_key,
    manifest_digest: req.manifest_digest,
    from: req.from,
    to: req.to,
    expected_row_version: req.expected_row_version,
    owner_act,
    owner_receipt: req.owner_receipt ?? undefined,
    anti_rollback_receipt: req.anti_rollback_receipt ?? undefined,
  };
}

function operatorRequest(
  principal = 'owner',
  sessionId: string | null = 'session-1',
): AuthenticatedRequest {
  return { user: { sub: principal, sessionId } };
}

/** An installed adapter bound to exactly this request, as the BFF would be. */
function authorityFor(
  req: TransitionRequest,
  overrides: Partial<OperatorSession> = {},
): ControlAuthority {
  const session: OperatorSession = {
    principal: req.actor_ref,
    owner: true,
    platform_operator: true,
    mfa_stepped_up: true,
    channel: 'BFF',
    csrf_verified: true,
    rate_limit_allowed: true,
    evidence_digest: transitionRequestDigest(req),
    idempotency_key: transitionIdempotencyKey(req),
    ...overrides,
  };
  return {
    session: async () => session,
    context: async () => context,
    consume: async () => true,
  };
}

/**
 * The durable store's transaction body with only the database replaced. A
 * pre-commit refusal maps exactly as ReleaseAuthorityStore.transition maps it.
 */
function storeOver(prisma: PrismaService) {
  const transition = async (
    req: TransitionRequest,
    boot: BootPolicy | null,
  ): Promise<TransitionOutcome> => {
    try {
      return await commitTransition(
        prisma,
        req,
        transitionRequestDigest(req),
        boot,
      );
    } catch (error) {
      const preCommit = isPreCommitFailure(error);
      if (preCommit === 'UNAVAILABLE') return { outcome: 'UNAVAILABLE' };
      if (preCommit) return { outcome: 'REFUSED', code: preCommit };
      return { outcome: 'INDETERMINATE', intent_id: req.intent_id };
    }
  };
  return {
    transition,
    lookupIntent: async () => ({ outcome: 'UNAVAILABLE' as const }),
  };
}

function harness(options: {
  state: ReleaseActivationState;
  rowVersion: number;
}) {
  const prisma = new PrismaService();
  jest
    .spyOn(prisma.release_authority_activations, 'findUnique')
    .mockResolvedValue({
      manifest_digest: manifestDigest,
      target_key: targetKey,
      state: options.state,
      row_version: options.rowVersion,
      cohort_id: null,
      last_audit_id: null,
      updated_at: now,
    });
  jest.spyOn(prisma.release_authority_fences, 'findUnique').mockResolvedValue({
    target_key: targetKey,
    generation: 1n,
    last_transition_at: new Date('2026-01-01T00:00:00Z'),
    max_enabled_sequence: 0n,
    last_xact: null,
  });
  jest.spyOn(prisma, '$queryRaw').mockResolvedValue([{ now }]);
  jest
    .spyOn(prisma.release_authority_manifests, 'findUnique')
    .mockResolvedValue({
      manifest_digest: manifestDigest,
      kind: 'PROFILE',
      target_key: targetKey,
      sequence: 2n,
      manifest_bytes: JSON.stringify({ body: { predecessor_digest: null } }),
    });
  stubDelegateMethod(
    prisma.release_authority_key_revocations,
    'findMany',
  ).mockResolvedValue([]);
  const write = jest
    .spyOn(prisma.release_authority_audit, 'create')
    .mockResolvedValue({ id: 'audit-2' });
  jest
    .spyOn(prisma.release_authority_fences, 'updateMany')
    .mockResolvedValue({ count: 1 });
  jest
    .spyOn(prisma.release_authority_activations, 'updateMany')
    .mockResolvedValue({ count: 1 });
  const store = storeOver(prisma);
  return { store, write };
}

function controlOver(
  store: ReturnType<typeof storeOver>,
  authority: ControlAuthority,
): ReleaseAuthorityControlController {
  const service = new ReleaseAuthorityControlService(
    { admitArtifact: jest.fn(), admitProfile: jest.fn() },
    store,
    authority,
    { revokeKey: jest.fn(), changeCohort: jest.fn() },
  );
  return new ReleaseAuthorityControlController(service);
}

function signed(
  req: TransitionRequest,
  kind: 'WIDEN' | 'ANTI_ROLLBACK' = 'WIDEN',
): string {
  return ownerReceipt(signer, {
    action: kind,
    target_key: req.target_key,
    manifest_digest: req.manifest_digest,
    from: req.from,
    to: req.to,
    intent_id: req.intent_id,
  });
}

async function refusalOf(
  action: () => Promise<unknown>,
): Promise<{ status: number; code: string }> {
  try {
    await action();
  } catch (error) {
    if (!(error instanceof HttpException)) throw error;
    const body: unknown = error.getResponse();
    const code =
      isPlainObject(body) && typeof body.code === 'string'
        ? body.code
        : 'NO_CODE';
    return { status: error.getStatus(), code };
  }
  throw new Error('expected a refusal');
}

describe('ADR-007 control-plane transport (T3)', () => {
  it('refuses every request while no server-owned operator-session adapter is installed', async () => {
    const { store } = harness({ state: 'DISABLED', rowVersion: 1 });
    const transition = jest.spyOn(store, 'transition');
    const controller = controlOver(store, uninstalledControlAuthority());
    const req = request();
    await expect(
      refusalOf(() =>
        controller.transition(operatorRequest(), dtoFor(req, 'OWNER_SESSION')),
      ),
    ).resolves.toEqual({ status: 403, code: CONTROL_SESSION_REQUIRED });
    expect(transition).not.toHaveBeenCalled();
  });

  it('a widening edge without the root-signed owner receipt is refused and writes nothing', async () => {
    const { store, write } = harness({ state: 'DISABLED', rowVersion: 1 });
    const req = request();
    const controller = controlOver(store, authorityFor(req));
    await expect(
      refusalOf(() =>
        controller.transition(operatorRequest(), dtoFor(req, 'OWNER_SESSION')),
      ),
    ).resolves.toEqual({
      status: 422,
      code: 'RELEASE_AUTHORITY_OWNER_RECEIPT_REQUIRED',
    });
    expect(write).not.toHaveBeenCalled();
  });

  it('a widening edge with the root-signed owner receipt commits through the real transaction body', async () => {
    const { store, write } = harness({ state: 'DISABLED', rowVersion: 1 });
    const req = request();
    const signedReq = { ...req, owner_receipt: signed(req) };
    const controller = controlOver(store, authorityFor(signedReq));
    const outcome = await controller.transition(
      operatorRequest(),
      dtoFor(signedReq, 'OWNER_SESSION'),
    );
    expect(outcome).toEqual({
      outcome: 'COMMITTED',
      state: 'STAGED',
      generation: 2,
      effect_id: expect.any(String),
    });
    expect(write).toHaveBeenCalledTimes(1);
    // The success body must survive JSON serialisation (bigint would throw).
    expect(JSON.parse(JSON.stringify(outcome))).toMatchObject({
      generation: 2,
    });
  });

  it('a stale expected_row_version is a compare-and-set refusal that writes nothing', async () => {
    const { store, write } = harness({ state: 'DISABLED', rowVersion: 2 });
    const req = request();
    const signedReq = { ...req, owner_receipt: signed(req) };
    const controller = controlOver(store, authorityFor(signedReq));
    await expect(
      refusalOf(() =>
        controller.transition(
          operatorRequest(),
          dtoFor(signedReq, 'OWNER_SESSION'),
        ),
      ),
    ).resolves.toEqual({ status: 409, code: 'RELEASE_AUTHORITY_CAS_CONFLICT' });
    expect(write).not.toHaveBeenCalled();
  });

  it('the owner emergency-disable act may REVOKE a live manifest', async () => {
    const { store } = harness({ state: 'ENABLED', rowVersion: 3 });
    const req = request({
      from: 'ENABLED',
      to: 'REVOKED',
      expected_row_version: 3,
    });
    const controller = controlOver(store, authorityFor(req));
    const outcome = await controller.transition(
      operatorRequest(),
      dtoFor(req, 'EMERGENCY_DISABLE'),
    );
    expect(outcome).toEqual({
      outcome: 'COMMITTED',
      state: 'REVOKED',
      generation: 2,
      effect_id: expect.any(String),
    });
  });

  it('the stop-only suspend act may not REVOKE', async () => {
    const { store, write } = harness({ state: 'ENABLED', rowVersion: 3 });
    const transition = jest.spyOn(store, 'transition');
    const req = request({
      from: 'ENABLED',
      to: 'REVOKED',
      expected_row_version: 3,
    });
    const controller = controlOver(store, authorityFor(req));
    await expect(
      refusalOf(() =>
        controller.transition(
          operatorRequest(),
          dtoFor(req, 'EMERGENCY_SUSPEND'),
        ),
      ),
    ).resolves.toEqual({ status: 403, code: CONTROL_OWNER_ACT_REFUSED });
    expect(transition).not.toHaveBeenCalled();
    expect(write).not.toHaveBeenCalled();
  });

  it('the same suspend act may SUSPEND, so the ceiling is per edge', async () => {
    const { store } = harness({ state: 'ENABLED', rowVersion: 3 });
    const req = request({
      from: 'ENABLED',
      to: 'SUSPENDED',
      expected_row_version: 3,
    });
    const controller = controlOver(store, authorityFor(req));
    const outcome = await controller.transition(
      operatorRequest(),
      dtoFor(req, 'EMERGENCY_SUSPEND'),
    );
    expect(outcome).toEqual({
      outcome: 'COMMITTED',
      state: 'SUSPENDED',
      generation: 2,
      effect_id: expect.any(String),
    });
  });

  it('a forbidden edge is refused by the real edge table before any write', async () => {
    const { store, write } = harness({ state: 'DISABLED', rowVersion: 1 });
    const req = request({ to: 'ENABLED' });
    const signedReq = { ...req, owner_receipt: signed(req) };
    const controller = controlOver(store, authorityFor(signedReq));
    await expect(
      refusalOf(() =>
        controller.transition(
          operatorRequest(),
          dtoFor(signedReq, 'OWNER_SESSION'),
        ),
      ),
    ).resolves.toEqual({
      status: 422,
      code: 'RELEASE_AUTHORITY_FORBIDDEN_EDGE',
    });
    expect(write).not.toHaveBeenCalled();
  });

  it('actor_ref must be the authenticated principal', async () => {
    const { store } = harness({ state: 'DISABLED', rowVersion: 1 });
    const req = request({ actor_ref: 'someone-else' });
    const controller = controlOver(store, authorityFor(req));
    await expect(
      refusalOf(() =>
        controller.transition(operatorRequest(), dtoFor(req, 'OWNER_SESSION')),
      ),
    ).resolves.toEqual({ status: 403, code: CONTROL_ACTOR_MISMATCH });
  });

  it('a request without a server-owned session reference is refused', async () => {
    const { store } = harness({ state: 'DISABLED', rowVersion: 1 });
    const req = request();
    const controller = controlOver(store, authorityFor(req));
    await expect(
      refusalOf(() =>
        controller.transition(
          operatorRequest('owner', null),
          dtoFor(req, 'OWNER_SESSION'),
        ),
      ),
    ).resolves.toEqual({ status: 403, code: CONTROL_SESSION_REQUIRED });
  });

  it('a session that does not match the binding, or is not an owner, is refused before the store', async () => {
    const { store } = harness({ state: 'DISABLED', rowVersion: 1 });
    const req = request();
    for (const override of [
      { evidence_digest: sha256Digest('other') },
      { idempotency_key: 'other' },
      { mfa_stepped_up: false },
      { platform_operator: false },
      { csrf_verified: false },
      { owner: false },
    ]) {
      const transition = jest.spyOn(store, 'transition');
      const controller = controlOver(store, authorityFor(req, override));
      await expect(
        refusalOf(() =>
          controller.transition(
            operatorRequest(),
            dtoFor(req, 'OWNER_SESSION'),
          ),
        ),
      ).resolves.toMatchObject({ status: 403 });
      expect(transition).not.toHaveBeenCalled();
      transition.mockRestore();
    }
  });

  it('admission delegates the exact document and intent behind the same session binding', async () => {
    const document = JSON.stringify({
      body: { kind: 'PROFILE' },
      signatures: [],
    });
    const intent = {
      intent_id: 'intent-2',
      request_id: 'request-2',
      actor_ref: 'owner',
    };
    const digest = sha256Digest(document);
    const bound = admissionIdempotencyKey('ADMIT', targetKey, digest, intent);
    const admissions = {
      admitArtifact: jest.fn(),
      admitProfile: jest.fn(async () => ({ outcome: 'ADMITTED' })),
    };
    const service = new ReleaseAuthorityControlService(
      admissions,
      { transition: jest.fn(), lookupIntent: jest.fn() },
      {
        session: async () => ({
          principal: 'owner',
          owner: true,
          platform_operator: true,
          mfa_stepped_up: true,
          channel: 'OPERATOR' as const,
          csrf_verified: false,
          rate_limit_allowed: true,
          evidence_digest: digest,
          idempotency_key: bound,
        }),
        context: async () => context,
        consume: async () => true,
      },
      { revokeKey: jest.fn(), changeCohort: jest.fn() },
    );
    const controller = new ReleaseAuthorityControlController(service);
    await expect(
      controller.admitProfile(operatorRequest(), { ...intent, document }),
    ).resolves.toEqual({ outcome: 'ADMITTED' });
    expect(admissions.admitProfile).toHaveBeenCalledWith(
      document,
      context,
      intent,
      expect.any(Function),
    );
  });

  it('a refusal never becomes a success response', async () => {
    const { store } = harness({ state: 'DISABLED', rowVersion: 1 });
    const req = request();
    const controller = controlOver(
      {
        ...store,
        transition: async () => ({ outcome: 'REFUSED' as const, code: '' }),
      },
      authorityFor(req),
    );
    await expect(
      refusalOf(() =>
        controller.transition(operatorRequest(), dtoFor(req, 'OWNER_SESSION')),
      ),
    ).resolves.toEqual({ status: 503, code: 'RELEASE_AUTHORITY_UNAVAILABLE' });
  });

  it('the shipped wiring installs no operator-session adapter and no boot context', async () => {
    const authority = uninstalledControlAuthority();
    await expect(authority.session('session-1')).resolves.toBeNull();
    await expect(authority.context()).resolves.toBeNull();
  });
});
