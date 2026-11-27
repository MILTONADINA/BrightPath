/**
 * Feature 36 FR-004 (BP-REVOCATION-001; BP-AUTHORITY-AC-001,
 * BP-BLUEPRINT-0091-R03-AC-001, BP-BLUEPRINT-0097-R01-AC-001): revocation
 * never relabels, cancels, repeats or hides an initiated external effect; only
 * a closed catalogue of separately authorized, policy-backed retained paths
 * stays open, and none of them can start unrelated work.
 */
import { ErrorCode } from '../common/errors/error-codes';
import {
  assertEffectTransition,
  authorizeRetainedPath,
  DenyAllRetainedPathGrants,
  effectStateOnRevocation,
  effectStatusLabel,
  type ExternalEffectRef,
  NoRetainedPathPolicy,
  RETAINED_PATH_CATALOGUE,
  type RetainedPath,
} from './revocation-effect.helper';
import {
  ADMIN_A,
  LEAF_A1,
  PRINCIPAL_A1,
  TENANT_A,
  TENANT_B,
} from './testing/two-tenant.fixture';

const NOW = new Date('2026-11-12T08:00:00Z');
const effect = (over: Partial<ExternalEffectRef> = {}): ExternalEffectRef => ({
  id: 'effect-1',
  tenantId: TENANT_A,
  organizationId: LEAF_A1,
  state: 'initiated',
  ...over,
});

const code = (fn: () => unknown) => {
  try {
    fn();
    return 'ok';
  } catch (e: any) {
    return e.code;
  }
};
const codeOf = (p: Promise<unknown>) =>
  p.then(
    () => 'ok',
    (e: any) => e.code,
  );

const policyFor = (
  path: RetainedPath,
  retainUntil = new Date('2027-06-30T00:00:00Z'),
) => ({
  activePolicy: jest.fn(async (_t: string, asked: RetainedPath) =>
    asked === path
      ? {
          policy_ref: `LB-08#${path}`,
          purpose: path,
          retain_until: retainUntil,
        }
      : null,
  ),
});
const grantAll = { isGranted: jest.fn(async () => true) };

describe('FR-004 initiated effects survive revocation unchanged in identity', () => {
  it('an initiated effect becomes visibly indeterminate; settled effects are unchanged', () => {
    expect(effectStateOnRevocation('initiated')).toBe('indeterminate');
    expect(effectStateOnRevocation('indeterminate')).toBe('indeterminate');
    expect(effectStateOnRevocation('succeeded')).toBe('succeeded');
    expect(effectStateOnRevocation('failed')).toBe('failed');
    expect(effectStatusLabel('indeterminate')).toBe(
      'Outcome unknown, reconciling',
    );
  });

  it('only outcome proof settles an open effect; no relabel, repeat or cancel', () => {
    expect(
      code(() =>
        assertEffectTransition(
          'indeterminate',
          'succeeded',
          'provider-receipt-1',
        ),
      ),
    ).toBe('ok');
    expect(
      code(() =>
        assertEffectTransition('initiated', 'failed', 'provider-receipt-2'),
      ),
    ).toBe('ok');
    expect(
      code(() => assertEffectTransition('indeterminate', 'succeeded', null)),
    ).toBe(ErrorCode.REVOCATION_EFFECT_IMMUTABLE);
    expect(
      code(() => assertEffectTransition('indeterminate', 'succeeded', '   ')),
    ).toBe(ErrorCode.REVOCATION_EFFECT_IMMUTABLE);
    expect(
      code(() => assertEffectTransition('indeterminate', 'initiated', 'p')),
    ).toBe(ErrorCode.REVOCATION_EFFECT_IMMUTABLE);
    expect(code(() => assertEffectTransition('succeeded', 'failed', 'p'))).toBe(
      ErrorCode.REVOCATION_EFFECT_IMMUTABLE,
    );
    expect(code(() => assertEffectTransition('failed', 'succeeded', 'p'))).toBe(
      ErrorCode.REVOCATION_EFFECT_IMMUTABLE,
    );
    expect(
      code(() =>
        assertEffectTransition('indeterminate', 'cancelled' as any, 'p'),
      ),
    ).toBe(ErrorCode.REVOCATION_EFFECT_IMMUTABLE);
  });
});

describe('FR-004 retained paths are a closed, deny-by-default catalogue', () => {
  it('names exactly the six purposes and no path can initiate new work', () => {
    expect(Object.keys(RETAINED_PATH_CATALOGUE).sort()).toEqual([
      'CONTAINMENT',
      'DISPUTE_CORRECTION',
      'LEGAL_RIGHTS',
      'RECONCILIATION',
      'RECOVERY',
      'SAFETY',
    ]);
    for (const entry of Object.values(RETAINED_PATH_CATALOGUE)) {
      for (const action of entry.actions)
        expect(action).not.toMatch(/initiate|create|start|renew|pay/);
    }
  });

  it('with the shipped defaults (no policy, no grant) every retained path is refused', async () => {
    const deps = {
      policy: new NoRetainedPathPolicy(),
      grants: new DenyAllRetainedPathGrants(),
    };
    expect(Object.keys(RETAINED_PATH_CATALOGUE).length).toBeGreaterThan(0);
    for (const path of Object.keys(RETAINED_PATH_CATALOGUE) as RetainedPath[]) {
      await expect(
        codeOf(
          authorizeRetainedPath(
            deps,
            {
              path,
              action: RETAINED_PATH_CATALOGUE[path].actions[0],
              actor: { userId: ADMIN_A, tenantId: TENANT_A },
              target: effect(),
              revokedPrincipalIds: [PRINCIPAL_A1],
            },
            NOW,
          ),
        ),
      ).resolves.toBe(ErrorCode.REVOCATION_RETAINED_PATH_REFUSED);
    }
  });

  it('BP-BLUEPRINT-0091-R03 / 0097-R01: approved policy plus a separate grant keeps reconciliation open', async () => {
    const result = await authorizeRetainedPath(
      { policy: policyFor('RECONCILIATION'), grants: grantAll },
      {
        path: 'RECONCILIATION',
        action: 'record_outcome_proof',
        actor: { userId: ADMIN_A, tenantId: TENANT_A },
        target: effect({ state: 'indeterminate' }),
        revokedPrincipalIds: [PRINCIPAL_A1],
      },
      NOW,
    );
    expect(result).toEqual({
      path: 'RECONCILIATION',
      policyRef: 'LB-08#RECONCILIATION',
    });
  });

  it.each([
    ['unknown path', { path: 'NEW_PAYMENT' }],
    [
      'action outside the path (unrelated work)',
      { action: 'initiate_payment' },
    ],
    [
      'reconciliation of a settled effect',
      { target: effect({ state: 'succeeded' }) },
    ],
    [
      'the revoked principal itself',
      { actor: { userId: PRINCIPAL_A1, tenantId: TENANT_A } },
    ],
  ])('refuses %s', async (_label, over) => {
    const request: any = {
      path: 'RECONCILIATION',
      action: 'record_outcome_proof',
      actor: { userId: ADMIN_A, tenantId: TENANT_A },
      target: effect(),
      revokedPrincipalIds: [PRINCIPAL_A1],
      ...over,
    };
    await expect(
      codeOf(
        authorizeRetainedPath(
          { policy: policyFor('RECONCILIATION'), grants: grantAll },
          request,
          NOW,
        ),
      ),
    ).resolves.toBe(ErrorCode.REVOCATION_RETAINED_PATH_REFUSED);
  });

  it('refuses once the retention authority has expired, and without the separate grant', async () => {
    const base: any = {
      path: 'DISPUTE_CORRECTION',
      action: 'open_dispute',
      actor: { userId: ADMIN_A, tenantId: TENANT_A },
      target: effect({ state: 'succeeded' }),
      revokedPrincipalIds: [],
    };
    const expired = policyFor(
      'DISPUTE_CORRECTION',
      new Date('2026-11-01T00:00:00Z'),
    );
    await expect(
      codeOf(
        authorizeRetainedPath({ policy: expired, grants: grantAll }, base, NOW),
      ),
    ).resolves.toBe(ErrorCode.REVOCATION_RETAINED_PATH_REFUSED);
    await expect(
      codeOf(
        authorizeRetainedPath(
          {
            policy: policyFor('DISPUTE_CORRECTION'),
            grants: new DenyAllRetainedPathGrants(),
          },
          base,
          NOW,
        ),
      ),
    ).resolves.toBe(ErrorCode.REVOCATION_RETAINED_PATH_REFUSED);
  });

  it('a foreign-tenant effect is 404 and reveals nothing', async () => {
    await expect(
      codeOf(
        authorizeRetainedPath(
          { policy: policyFor('RECONCILIATION'), grants: grantAll },
          {
            path: 'RECONCILIATION',
            action: 'read_effect_status',
            actor: { userId: ADMIN_A, tenantId: TENANT_A },
            target: effect({ tenantId: TENANT_B }),
            revokedPrincipalIds: [],
          },
          NOW,
        ),
      ),
    ).resolves.toBe(ErrorCode.RESOURCE_NOT_FOUND);
  });
});

describe('BP-REVOCATION-001 FR-004 revocation never rewrites an initiated effect', () => {
  it('BP-REVOCATION-001 FR-004: an initiated effect turns indeterminate, only outcome proof settles it, and a retained path opens only with policy plus grant', async () => {
    expect(effectStateOnRevocation('initiated')).toBe('indeterminate');
    expect(effectStateOnRevocation('succeeded')).toBe('succeeded');
    expect(
      code(() => assertEffectTransition('indeterminate', 'initiated', 'p')),
    ).toBe(ErrorCode.REVOCATION_EFFECT_IMMUTABLE);
    expect(
      code(() => assertEffectTransition('indeterminate', 'succeeded', null)),
    ).toBe(ErrorCode.REVOCATION_EFFECT_IMMUTABLE);
    expect(
      code(() =>
        assertEffectTransition('indeterminate', 'succeeded', 'receipt-1'),
      ),
    ).toBe('ok');
    const request = {
      path: 'RECONCILIATION' as RetainedPath,
      action: RETAINED_PATH_CATALOGUE.RECONCILIATION.actions[0],
      actor: { userId: ADMIN_A, tenantId: TENANT_A },
      target: effect({ state: 'indeterminate' }),
      revokedPrincipalIds: [PRINCIPAL_A1],
    };
    await expect(
      codeOf(
        authorizeRetainedPath(
          {
            policy: new NoRetainedPathPolicy(),
            grants: new DenyAllRetainedPathGrants(),
          },
          request,
          NOW,
        ),
      ),
    ).resolves.toBe(ErrorCode.REVOCATION_RETAINED_PATH_REFUSED);
    await expect(
      codeOf(
        authorizeRetainedPath(
          { policy: policyFor('RECONCILIATION'), grants: grantAll },
          request,
          NOW,
        ),
      ),
    ).resolves.toBe('ok');
    await expect(
      codeOf(
        authorizeRetainedPath(
          { policy: policyFor('RECONCILIATION'), grants: grantAll },
          { ...request, actor: { userId: PRINCIPAL_A1, tenantId: TENANT_A } },
          NOW,
        ),
      ),
    ).resolves.not.toBe('ok');
  });
});
