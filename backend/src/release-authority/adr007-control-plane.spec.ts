import {
  ReleaseAuthorityControlService,
  type OperatorSession,
} from './release-authority-control.service';
import { sha256Digest } from './release-authority-canonical.helper';
import { deploymentTargetKey } from './release-authority.types';
import {
  transitionIdempotencyKey,
  transitionRequestDigest,
  type TransitionRequest,
} from './release-authority-transition.helper';
import {
  TEST_TARGET,
  TEST_CATALOGUE_DIGEST,
  TEST_CATALOGUE_IDS,
  testPolicy,
  testSigner,
} from './testing/release-authority.fixtures';
import { ownerReceipt } from './testing/release-authority.fixtures';
import {
  authorizeTransition,
  classifyCohortAuthority,
} from './release-authority-widening.helper';
import { PrismaService } from '../prisma/prisma.service';
import { ReleaseAuthorityStore } from './release-authority-store.service';
import { commitTransition } from './release-authority-store-transition.helper';
import type { AdmissionContext } from './manifest-admission.helper';
import { admissionIdempotencyKey } from './release-authority-admission-write.helper';

const signer = testSigner('disposable-control-owner');
const context = {
  policy: testPolicy([
    {
      signer,
      roles: [
        'OWNER_APPROVER',
        'RECOVERY_ROOT',
        'ARTIFACT_SIGNER',
        'PROFILE_SIGNER',
      ],
    },
  ]),
  policy_digest: sha256Digest('policy'),
  target: TEST_TARGET,
  catalogue_digest: TEST_CATALOGUE_DIGEST,
  catalogue_ids: TEST_CATALOGUE_IDS,
  now: new Date('2026-06-01T00:00:00Z'),
};
const request: TransitionRequest = {
  target_key: deploymentTargetKey(TEST_TARGET),
  manifest_digest: sha256Digest('profile'),
  from: 'ENABLED',
  to: 'SUSPENDED',
  expected_row_version: 1,
  actor_ref: 'owner',
  intent_id: 'intent',
  request_id: 'request',
};
function setup(overrides: Partial<OperatorSession> = {}) {
  const session: OperatorSession = {
    principal: 'owner',
    owner: true,
    platform_operator: true,
    mfa_stepped_up: true,
    channel: 'BFF',
    csrf_verified: true,
    rate_limit_allowed: true,
    evidence_digest: transitionRequestDigest(request),
    idempotency_key: transitionIdempotencyKey(request),
    ...overrides,
  };
  const admissions = {
    admitArtifact: jest.fn(async () => ({ outcome: 'UNAVAILABLE' as const })),
    admitProfile: jest.fn(async () => ({ outcome: 'UNAVAILABLE' as const })),
  };
  const store = {
    transition: jest.fn(async () => ({ outcome: 'UNAVAILABLE' as const })),
    lookupIntent: jest.fn(async () => ({ outcome: 'UNAVAILABLE' as const })),
  };
  const authority = {
    session: jest.fn(async (): Promise<OperatorSession | null> => session),
    context: jest.fn(async (): Promise<AdmissionContext | null> => context),
    // ADR-007 Amendment 4 ruling R1: the step-up spend (always granted here).
    consume: jest.fn(async () => true),
  };
  const effects = {
    revokeKey: jest.fn(async () => ({ outcome: 'UNAVAILABLE' as const })),
    changeCohort: jest.fn(async () => ({ outcome: 'UNAVAILABLE' as const })),
  };
  return {
    service: new ReleaseAuthorityControlService(
      admissions,
      store,
      authority,
      effects,
    ),
    admissions,
    store,
    authority,
    effects,
  };
}

describe('ADR007 authenticated control application service', () => {
  it('cohort removal exposing a wider baseline is widening; unknown selection denies classification', () => {
    const narrow = new Map([['principal', new Set(['read'])]]);
    const baseline = new Map([['principal', new Set(['read', 'write'])]]);
    expect(classifyCohortAuthority(narrow, baseline)).toBe('WIDENING');
    expect(classifyCohortAuthority(baseline, narrow)).toBe(
      'NARROWING_OR_EQUAL',
    );
    expect(classifyCohortAuthority(narrow, narrow)).toBe('NARROWING_OR_EQUAL');
    expect(classifyCohortAuthority(new Map(), narrow)).toBe('WIDENING');
    expect(
      classifyCohortAuthority(narrow, new Map([['principal', null]])),
    ).toBe('INDETERMINATE');
    expect(
      classifyCohortAuthority(new Map([['principal', null]]), narrow),
    ).toBe('INDETERMINATE');
  });
  it.each([
    ['principal', { principal: '' }],
    ['operator', { platform_operator: false }],
    ['MFA', { mfa_stepped_up: false }],
    ['CSRF', { csrf_verified: false }],
    ['rate limit', { rate_limit_allowed: false }],
    ['idempotency', { idempotency_key: 'other' }],
    ['digest', { evidence_digest: sha256Digest('other') }],
    ['actor', { principal: 'other' }],
  ] satisfies [string, Partial<OperatorSession>][])(
    'refuses missing %s before store access',
    async (_name, override) => {
      const { service, store } = setup(override);
      expect(await service.transition('session', request)).toEqual({
        outcome: 'REFUSED',
        code: 'OPERATOR_SESSION_REQUIRED',
      });
      expect(store.transition).not.toHaveBeenCalled();
    },
  );

  it('refuses unknown or indeterminate session authority', async () => {
    const { service, authority, store } = setup();
    authority.session
      .mockResolvedValueOnce(null)
      .mockRejectedValueOnce(new Error('auth unavailable'));
    expect((await service.transition('unknown', request)).outcome).toBe(
      'REFUSED',
    );
    expect((await service.transition('unknown', request)).outcome).toBe(
      'REFUSED',
    );
    expect(store.transition).not.toHaveBeenCalled();
  });

  it('allows authenticated owner narrowing without creating signature authority', async () => {
    const { service, store } = setup();
    expect(await service.transition('session', request)).toEqual({
      outcome: 'UNAVAILABLE',
    });
    expect(store.transition).toHaveBeenCalledWith(
      request,
      context.policy,
      context.profile_contract,
      expect.any(Function),
    );
  });

  it('missing verified boot context denies without store access', async () => {
    const { service, store, authority } = setup();
    authority.context.mockResolvedValue(null);
    expect((await service.transition('session', request)).outcome).toBe(
      'REFUSED',
    );
    expect(store.transition).not.toHaveBeenCalled();
  });

  it('refuses non-owner narrowing', async () => {
    const { service, store } = setup({ owner: false });
    expect(await service.transition('session', request)).toEqual({
      outcome: 'REFUSED',
      code: 'OWNER_REQUIRED',
    });
    expect(store.transition).not.toHaveBeenCalled();
  });

  it.each(['EXPIRED', 'SUPERSEDED'] as const)(
    'refuses caller-initiated %s',
    async (to) => {
      const r = { ...request, to };
      const { service, store } = setup({
        evidence_digest: transitionRequestDigest(r),
        idempotency_key: transitionIdempotencyKey(r),
      });
      expect(await service.transition('session', r)).toEqual({
        outcome: 'REFUSED',
        code: 'SERVER_INITIATOR_REQUIRED',
      });
      expect(store.transition).not.toHaveBeenCalled();
    },
  );

  it('refuses a target outside verified boot context', async () => {
    const r = { ...request, target_key: 'other' };
    const { service, store } = setup({
      evidence_digest: transitionRequestDigest(r),
      idempotency_key: transitionIdempotencyKey(r),
    });
    expect(await service.transition('session', r)).toEqual({
      outcome: 'REFUSED',
      code: 'TARGET_NOT_BOUND',
    });
    expect(store.transition).not.toHaveBeenCalled();
  });

  it.each(['admitArtifact', 'admitProfile'] as const)(
    '%s requires both session and signed evidence admission',
    async (operation) => {
      const intent = {
        intent_id: 'intent',
        request_id: 'request',
        actor_ref: 'owner',
      };
      const action = operation === 'admitArtifact' ? 'ADMIT_ARTIFACT' : 'ADMIT';
      const key = admissionIdempotencyKey(
        action,
        deploymentTargetKey(TEST_TARGET),
        sha256Digest('unsigned'),
        intent,
      );
      const { service, admissions } = setup({
        evidence_digest: sha256Digest('unsigned'),
        idempotency_key: key,
      });
      expect(await service[operation]('session', 'unsigned', intent)).toEqual({
        outcome: 'UNAVAILABLE',
      });
      expect(admissions[operation]).toHaveBeenCalledWith(
        'unsigned',
        context,
        intent,
        expect.any(Function),
      );
      expect(
        (
          await service[operation]('session', 'unsigned', {
            ...intent,
            actor_ref: 'other',
          })
        ).outcome,
      ).toBe('REFUSED');
    },
  );

  it.each(['admitArtifact', 'admitProfile'] as const)(
    '%s refuses an intent naming a principal other than the session',
    async (operation) => {
      const foreign = {
        intent_id: 'intent',
        request_id: 'request',
        actor_ref: 'other',
      };
      const action = operation === 'admitArtifact' ? 'ADMIT_ARTIFACT' : 'ADMIT';
      const key = admissionIdempotencyKey(
        action,
        deploymentTargetKey(TEST_TARGET),
        sha256Digest('unsigned'),
        foreign,
      );
      const { service, admissions } = setup({
        evidence_digest: sha256Digest('unsigned'),
        idempotency_key: key,
      });
      expect(await service[operation]('session', 'unsigned', foreign)).toEqual({
        outcome: 'REFUSED',
        code: 'OPERATOR_SESSION_REQUIRED',
      });
      expect(admissions[operation]).not.toHaveBeenCalled();
    },
  );

  it.each(['admitArtifact', 'admitProfile'] as const)(
    '%s: an unspent bound step-up is the registered session refusal (ruling R1)',
    async (operation) => {
      const intent = {
        intent_id: 'intent',
        request_id: 'request',
        actor_ref: 'owner',
      };
      const action = operation === 'admitArtifact' ? 'ADMIT_ARTIFACT' : 'ADMIT';
      const { service, admissions } = setup({
        evidence_digest: sha256Digest('unsigned'),
        idempotency_key: admissionIdempotencyKey(
          action,
          deploymentTargetKey(TEST_TARGET),
          sha256Digest('unsigned'),
          intent,
        ),
      });
      (admissions[operation] as jest.Mock).mockResolvedValueOnce({
        outcome: 'REFUSED',
        findings: ['OPERATOR_SESSION_REQUIRED'],
      });
      expect(await service[operation]('session', 'unsigned', intent)).toEqual({
        outcome: 'REFUSED',
        code: 'OPERATOR_SESSION_REQUIRED',
      });
      // INV-SEC-263: any other admission refusal is the one typed control
      // refusal; its findings go to the server log as closed tokens and never
      // into the response (exact match: no findings key).
      (admissions[operation] as jest.Mock).mockResolvedValueOnce({
        outcome: 'REFUSED',
        findings: ['KEY_REVOKED'],
      });
      expect(await service[operation]('session', 'unsigned', intent)).toEqual({
        outcome: 'REFUSED',
        code: 'ADMISSION_REFUSED',
      });
    },
  );

  it('lookup of an intent id that is not a digest needs a step-up bound to its digest', async () => {
    const id = '44444444-4444-4444-8444-444444444444';
    const bound = setup({
      evidence_digest: sha256Digest(id),
      idempotency_key: sha256Digest(id),
    });
    await bound.service.lookup('session', id);
    expect(bound.store.lookupIntent).toHaveBeenCalledWith(
      deploymentTargetKey(TEST_TARGET),
      id,
      'owner',
    );
    const raw = setup({
      evidence_digest: sha256Digest(id),
      idempotency_key: id,
    });
    expect(await raw.service.lookup('session', id)).toEqual({
      outcome: 'REFUSED',
      code: 'OPERATOR_SESSION_REQUIRED',
    });
    expect(raw.store.lookupIntent).not.toHaveBeenCalled();
  });

  it('lookup of a digest intent id binds the id itself, and only that id', async () => {
    const id = sha256Digest('readable');
    const own = setup({
      evidence_digest: sha256Digest(id),
      idempotency_key: id,
    });
    await own.service.lookup('session', id);
    expect(own.store.lookupIntent).toHaveBeenCalledTimes(1);
    const derived = setup({
      evidence_digest: sha256Digest(id),
      idempotency_key: sha256Digest(id),
    });
    await derived.service.lookup('session', id);
    expect(derived.store.lookupIntent).not.toHaveBeenCalled();
  });

  it('lookup passes only the authenticated principal and verified target', async () => {
    const { service, store } = setup({
      evidence_digest: sha256Digest('intent'),
      idempotency_key: sha256Digest('intent'),
    });
    await service.lookup('session', 'intent');
    expect(store.lookupIntent).toHaveBeenCalledWith(
      deploymentTargetKey(TEST_TARGET),
      'intent',
      'owner',
    );
  });

  it('a transition-bound session never authorizes cohort, revocation or recovery effects', async () => {
    const { service, store, effects } = setup();
    // D-CP-7/D-CP-8 replaced the old blanket refusals: an unsigned body is
    // not a control document, so the session binding cannot match it.
    expect(
      await service.changeCohort(
        'session',
        transitionRequestDigest(request),
        '[]',
      ),
    ).toEqual({ outcome: 'REFUSED', code: 'OPERATOR_SESSION_REQUIRED' });
    expect(
      await service.revokeKey('session', transitionRequestDigest(request)),
    ).toEqual({ outcome: 'REFUSED', code: 'OPERATOR_SESSION_REQUIRED' });
    expect(await service.recover('session', request)).toEqual({
      outcome: 'REFUSED',
      code: 'OPERATOR_SESSION_REQUIRED',
    });
    expect(store.transition).not.toHaveBeenCalled();
    expect(effects.revokeKey).not.toHaveBeenCalled();
    expect(effects.changeCohort).not.toHaveBeenCalled();
  });

  it('recovery has a separate evidence digest and operation namespace', async () => {
    const r: TransitionRequest = {
      ...request,
      from: 'DISABLED',
      to: 'STAGED',
      recovery: true,
    };
    const { service, store } = setup({
      evidence_digest: transitionRequestDigest(r),
      idempotency_key: transitionIdempotencyKey(r),
    });
    await service.recover('session', r);
    expect(store.transition).toHaveBeenCalledWith(
      r,
      context.policy,
      context.profile_contract,
      expect.any(Function),
    );
    expect(transitionRequestDigest(r)).not.toBe(
      transitionRequestDigest({ ...r, recovery: false }),
    );
    expect(transitionIdempotencyKey(r)).not.toBe(
      transitionIdempotencyKey({ ...r, recovery: false }),
    );
  });

  it('recovery requires root widening AND root anti-rollback approval even above the floor', () => {
    const r: TransitionRequest = {
      ...request,
      from: 'DISABLED',
      to: 'STAGED',
      recovery: true,
    };
    const bound = {
      target_key: r.target_key,
      manifest_digest: r.manifest_digest,
      from: r.from,
      to: r.to,
      intent_id: r.intent_id,
    };
    const signed = { ...r, owner_receipt: ownerReceipt(signer, bound) };
    const durable = {
      now: context.now,
      manifest_sequence: 10n,
      max_enabled_sequence: 1n,
    };
    expect(() => authorizeTransition(signed, context.policy, durable)).toThrow(
      'SEQUENCE_ROLLBACK',
    );
    const approved = {
      ...signed,
      anti_rollback_receipt: ownerReceipt(signer, {
        ...bound,
        action: 'ANTI_ROLLBACK',
      }),
    };
    expect(
      authorizeTransition(approved, context.policy, durable)
        .anti_rollback_approved,
    ).toBe(true);
    const online = testPolicy([{ signer, roles: ['OWNER_APPROVER'] }]);
    expect(() => authorizeTransition(approved, online, durable)).toThrow(
      'OWNER_RECEIPT_REQUIRED',
    );
    expect(() =>
      authorizeTransition(
        { ...approved, from: 'SUSPENDED', to: 'ENABLED' },
        context.policy,
        durable,
      ),
    ).toThrow('FORBIDDEN_EDGE');
  });

  it('lookup never reveals a different principal or target intent', async () => {
    const prisma = new PrismaService();
    const row = {
      id: 'audit',
      target_key: request.target_key,
      manifest_digest: request.manifest_digest,
      action: 'TRANSITION',
      from_state: 'ENABLED',
      to_state: 'SUSPENDED',
      intent_id: 'intent',
      idempotency_key: 'key',
      request_id: 'request',
      effect_id: 'effect',
      generation: 2n,
      actor_ref: 'owner',
      request_digest: 'digest',
      owner_receipt_digest: null,
      anti_rollback_approved: false,
      committed_at: context.now,
    };
    jest
      .spyOn(prisma.release_authority_audit, 'findUnique')
      .mockResolvedValue(row);
    const store = new ReleaseAuthorityStore(prisma);
    expect(
      (await store.lookupIntent(request.target_key, 'intent', 'other')).outcome,
    ).toBe('REFUSED');
    expect((await store.lookupIntent('other', 'intent', 'owner')).outcome).toBe(
      'REFUSED',
    );
    expect(
      await store.lookupIntent(request.target_key, 'intent', 'owner'),
    ).toEqual({
      outcome: 'REPLAYED',
      state: 'SUSPENDED',
      generation: 2n,
      effect_id: 'effect',
    });
    jest
      .spyOn(prisma.release_authority_audit, 'findUnique')
      .mockRejectedValueOnce(new Error('unavailable'));
    expect(
      await store.lookupIntent(request.target_key, 'intent', 'owner'),
    ).toEqual({ outcome: 'UNAVAILABLE' });
  });

  it('recovery checks the admitted predecessor in the transaction before writing', async () => {
    const prisma = new PrismaService();
    const r: TransitionRequest = {
      ...request,
      from: 'DISABLED',
      to: 'STAGED',
      recovery: true,
    };
    jest
      .spyOn(prisma.release_authority_activations, 'findUnique')
      .mockResolvedValue({
        manifest_digest: r.manifest_digest,
        target_key: r.target_key,
        cohort_id: null,
        state: 'DISABLED',
        row_version: 1,
        last_audit_id: 'audit',
        updated_at: context.now,
      });
    jest
      .spyOn(prisma.release_authority_fences, 'findUnique')
      .mockResolvedValue({
        target_key: r.target_key,
        generation: 1n,
        last_transition_at: context.now,
        max_enabled_sequence: 0n,
        last_xact: null,
      });
    jest.spyOn(prisma, '$queryRaw').mockResolvedValue([{ now: context.now }]);
    const manifest = {
      manifest_digest: r.manifest_digest,
      kind: 'PROFILE',
      target_key: r.target_key,
      artifact_manifest_digest: sha256Digest('artifact'),
      sequence: 2n,
      cohort_id: null,
      cohort_revision: null,
      effective_from: context.now,
      effective_to: new Date('2027-01-01Z'),
      enabled_operations: [],
      manifest_bytes: JSON.stringify({ body: { predecessor_digest: 'prior' } }),
      receipt: {},
      receipt_digest: sha256Digest('receipt'),
      policy_digest: context.policy_digest,
      admitted_at: context.now,
    };
    const find = jest.spyOn(prisma.release_authority_manifests, 'findUnique');
    // All writes are trapped, including when running guard-removal mutations.
    jest
      .spyOn(prisma.release_authority_audit, 'create')
      .mockRejectedValue(new Error('WRITE_TRAP'));
    const cases = [
      null,
      { ...manifest, kind: 'ARTIFACT' },
      { ...manifest, target_key: 'other' },
      { ...manifest, sequence: 2n },
      { ...manifest, sequence: null },
    ];
    for (const predecessor of cases) {
      find.mockResolvedValueOnce(manifest).mockResolvedValueOnce(predecessor);
      await expect(
        commitTransition(prisma, r, transitionRequestDigest(r), context.policy),
      ).rejects.toThrow('NOT_ADMITTED');
    }
    expect(prisma.release_authority_audit.create).not.toHaveBeenCalled();
  });
});
