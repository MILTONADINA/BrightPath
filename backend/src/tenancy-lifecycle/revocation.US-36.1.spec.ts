/**
 * Feature 36 US-36.1 — revocation takes effect at the next protected boundary.
 * One case per Gherkin scenario under "### US-36.1" (BP-AUTHORITY-AC-001,
 * BP-BLUEPRINT-0091-R03, -0096-R01, -0097-R01, -0139-R01, -0155-R02, -0266-R01).
 */
import { ErrorCode } from '../common/errors/error-codes';
import {
  AUTHORITY_REVOCATION_REASONS,
  type AuthorityRevocationReason,
  TENANT_WIDE_REASONS,
} from './authority-generation.helper';
import {
  assertQueuedIntentAuthority,
  fenceGenerationInTransaction,
  stampQueuedIntent,
} from './revocation-replay.helper';
import {
  assertEffectTransition,
  authorizeRetainedPath,
  effectStateOnRevocation,
  type RetainedPath,
} from './revocation-effect.helper';
import { decideRevocationCustody } from './revocation-custody.policy';
import {
  ADMIN_A,
  LEAF_A1,
  leaf,
  makeTwoTenantDb,
  PRINCIPAL_A1,
  principal,
  TENANT_A,
} from './testing/two-tenant.fixture';

const NOW = new Date('2026-11-12T08:00:00Z');
const scope = leaf(TENANT_A, LEAF_A1);
const p = principal(PRINCIPAL_A1, TENANT_A);
const codeOf = (x: Promise<unknown>) =>
  x.then(
    () => 'ok',
    (e: any) => e?.code ?? e?.constructor?.name,
  );
const granted = async () => true;

const revoke = (
  db: ReturnType<typeof makeTwoTenantDb>,
  reason: AuthorityRevocationReason,
) =>
  db.prisma.$transaction((tx: any) =>
    db.generations().bump(tx, {
      tenantId: TENANT_A,
      principalId: TENANT_WIDE_REASONS.has(reason) ? null : PRINCIPAL_A1,
      reason,
      actorUserId: ADMIN_A,
    }),
  );

const retainedDeps = (path: RetainedPath) => ({
  policy: {
    activePolicy: async (_t: string, asked: RetainedPath) =>
      asked === path
        ? {
            policy_ref: `LB-08#${path}`,
            purpose: path,
            retain_until: new Date('2027-06-30'),
          }
        : null,
  },
  grants: { isGranted: async (actor: string) => actor === ADMIN_A },
});

describe('US-36.1 revocation at the next protected boundary', () => {
  it.each(AUTHORITY_REVOCATION_REASONS)(
    'BP-AUTHORITY-AC-001: %s changed before the request, between reservation and effect, after the effect began',
    async (reason) => {
      // before the request: a decision cached earlier is stale at the boundary
      const before = makeTwoTenantDb();
      const cached = await before
        .generations()
        .assertCurrentAuthority(p, scope);
      await revoke(before, reason);
      await expect(
        codeOf(before.generations().assertCurrentAuthority(p, scope, cached)),
      ).resolves.toBe(ErrorCode.AUTHORITY_GENERATION_STALE);

      // between reservation and effect: the effect-time fence refuses
      const between = makeTwoTenantDb();
      const reserved = await between
        .generations()
        .assertCurrentAuthority(p, scope);
      await revoke(between, reason);
      await expect(
        codeOf(
          between.prisma.$transaction((tx: any) =>
            fenceGenerationInTransaction(tx, reserved),
          ),
        ),
      ).resolves.toBe(ErrorCode.AUTHORITY_INTENT_REVOKED);

      // after the external effect began: it stays visibly indeterminate
      expect(effectStateOnRevocation('initiated')).toBe('indeterminate');
      expect(() =>
        assertEffectTransition('indeterminate', 'initiated', 'x'),
      ).toThrow();
    },
  );

  it('BP-BLUEPRINT-0091-R03: suspension stops new effects; dispute, export, safety, reconciliation stay', async () => {
    const db = makeTwoTenantDb();
    db.tenantStatus[TENANT_A] = { status: 'suspended', is_active: true };
    // 499c70952: a suspended tenant authenticates (so retained paths are
    // reachable) but the effect-time authority check refuses new work, typed.
    await expect(
      db.generations().assertCurrentAuthority(p, scope),
    ).rejects.toMatchObject({
      code: ErrorCode.TENANT_SUSPENDED,
    });
    const target = {
      id: 'effect-1',
      tenantId: TENANT_A,
      organizationId: LEAF_A1,
      state: 'indeterminate' as const,
    };
    const cases: Array<[RetainedPath, string]> = [
      ['DISPUTE_CORRECTION', 'open_dispute'],
      ['LEGAL_RIGHTS', 'read_rights_export'],
      ['SAFETY', 'read_safety_record'],
      ['RECONCILIATION', 'record_outcome_proof'],
    ];
    for (const [path, action] of cases) {
      await expect(
        authorizeRetainedPath(
          retainedDeps(path),
          {
            path,
            action,
            actor: { userId: ADMIN_A, tenantId: TENANT_A },
            target,
            revokedPrincipalIds: [],
          },
          NOW,
        ),
      ).resolves.toMatchObject({ path });
    }
  });

  it('BP-BLUEPRINT-0096-R01: revoke on instance A; instance B with a positive cache denies', async () => {
    const db = makeTwoTenantDb();
    const instanceB = db.generations();
    const warm = await instanceB.assertCurrentAuthority(p, scope);
    await revoke(db, 'ROLE');
    await expect(
      codeOf(instanceB.assertCurrentAuthority(p, scope, warm)),
    ).resolves.toBe(ErrorCode.AUTHORITY_GENERATION_STALE);
  });

  it('BP-BLUEPRINT-0097-R01: a capability issued before revocation cannot be renewed; reconciliation is retained', async () => {
    const db = makeTwoTenantDb();
    const issuedUnder = await db.generations().assertCurrentAuthority(p, scope);
    await revoke(db, 'PROFILE_PERMISSION');
    await expect(
      codeOf(db.generations().assertCurrentAuthority(p, scope, issuedUnder)),
    ).resolves.toBe(ErrorCode.AUTHORITY_GENERATION_STALE);
    await expect(
      authorizeRetainedPath(
        retainedDeps('RECONCILIATION'),
        {
          path: 'RECONCILIATION',
          action: 'record_outcome_proof',
          actor: { userId: ADMIN_A, tenantId: TENANT_A },
          target: {
            id: 'cap-1',
            tenantId: TENANT_A,
            organizationId: LEAF_A1,
            state: 'initiated',
          },
          revokedPrincipalIds: [PRINCIPAL_A1],
        },
        NOW,
      ),
    ).resolves.toMatchObject({ path: 'RECONCILIATION' });
  });

  it('BP-BLUEPRINT-0139-R01: queued-not-initiated is denied before effect; initiated goes to reconciliation only', async () => {
    const db = makeTwoTenantDb();
    const service = db.generations();
    const stamp = await stampQueuedIntent(service, p, scope);
    await revoke(db, 'ASSIGNMENT');
    const execute = jest.fn();
    await expect(
      codeOf(
        assertQueuedIntentAuthority(
          service,
          {
            principalId: PRINCIPAL_A1,
            scope,
            generationStamp: stamp,
            state: 'queued',
          },
          granted,
        ).then(execute),
      ),
    ).resolves.toBe(ErrorCode.AUTHORITY_INTENT_REVOKED);
    expect(execute).not.toHaveBeenCalled();
    await expect(
      assertQueuedIntentAuthority(
        service,
        {
          principalId: PRINCIPAL_A1,
          scope,
          generationStamp: stamp,
          state: 'initiated',
        },
        granted,
      ),
    ).resolves.toEqual({ kind: 'reconcile_only' });
  });

  it('BP-BLUEPRINT-0155-R02: stale instance, expired/forged stamp, offline replay and narrowing deny; recovery identity survives', async () => {
    const db = makeTwoTenantDb();
    const service = db.generations();
    const stamp = await stampQueuedIntent(service, p, scope);
    const intent = (generationStamp: string | null) => ({
      principalId: PRINCIPAL_A1,
      scope,
      generationStamp,
      state: 'queued' as const,
    });

    // unrevoked offline replay with a still-granted principal executes
    await expect(
      assertQueuedIntentAuthority(service, intent(stamp), granted),
    ).resolves.toMatchObject({ kind: 'execute' });
    // grant withdrawn without a bump (cache can never stand in) denies
    await expect(
      codeOf(
        assertQueuedIntentAuthority(service, intent(stamp), async () => false),
      ),
    ).resolves.toBe(ErrorCode.AUTHORITY_INTENT_REVOKED);
    // missing or forged stamps deny
    for (const bad of [null, 'garbage', '99.99']) {
      await expect(
        codeOf(assertQueuedIntentAuthority(service, intent(bad), granted)),
      ).resolves.toBe(ErrorCode.AUTHORITY_INTENT_REVOKED);
    }
    // relationship narrowing after queueing denies the replay
    await revoke(db, 'LEARNER_RELATIONSHIP');
    await expect(
      codeOf(assertQueuedIntentAuthority(service, intent(stamp), granted)),
    ).resolves.toBe(ErrorCode.AUTHORITY_INTENT_REVOKED);
    // the revoked principal's records are locked, not purged: recovery identity survives
    expect(
      decideRevocationCustody(
        {
          tenantId: TENANT_A,
          revokedPrincipalId: PRINCIPAL_A1,
          dataClass: 'profile',
          hasUnsyncedIntent: true,
        },
        null,
        NOW,
      ),
    ).toEqual({
      cachedData: 'lock',
      unsyncedIntent: 'quarantine',
      policyRef: null,
    });
  });

  it('BP-BLUEPRINT-0266-R01: after profile, subscription and role revocation new payments are denied; a minimal service reconciles', async () => {
    const db = makeTwoTenantDb();
    const service = db.generations();
    const paymentQueued = await stampQueuedIntent(service, p, scope);
    for (const reason of [
      'PROFILE_PERMISSION',
      'SUBSCRIPTION',
      'ROLE',
    ] as const)
      await revoke(db, reason);
    await expect(
      codeOf(
        assertQueuedIntentAuthority(
          service,
          {
            principalId: PRINCIPAL_A1,
            scope,
            generationStamp: paymentQueued,
            state: 'queued',
          },
          granted,
        ),
      ),
    ).resolves.toBe(ErrorCode.AUTHORITY_INTENT_REVOKED);
    const payment = {
      id: 'pay-1',
      tenantId: TENANT_A,
      organizationId: LEAF_A1,
      state: 'initiated' as const,
    };
    await expect(
      authorizeRetainedPath(
        retainedDeps('RECONCILIATION'),
        {
          path: 'RECONCILIATION',
          action: 'record_outcome_proof',
          actor: { userId: ADMIN_A, tenantId: TENANT_A },
          target: payment,
          revokedPrincipalIds: [PRINCIPAL_A1],
        },
        NOW,
      ),
    ).resolves.toMatchObject({ path: 'RECONCILIATION' });
    await expect(
      codeOf(
        authorizeRetainedPath(
          retainedDeps('RECONCILIATION'),
          {
            path: 'RECONCILIATION',
            action: 'initiate_payment',
            actor: { userId: ADMIN_A, tenantId: TENANT_A },
            target: payment,
            revokedPrincipalIds: [PRINCIPAL_A1],
          },
          NOW,
        ),
      ),
    ).resolves.toBe(ErrorCode.REVOCATION_RETAINED_PATH_REFUSED);
  });
});
