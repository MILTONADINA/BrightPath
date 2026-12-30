/**
 * FR-015 (BP-RELEASE-ACTIVATION-001): the exact activation edge table, terminal
 * states, fail-closed authority and the empty executable set under unaccepted
 * authority. Covers BP-RELEASE-AC-008 (edge table), BP-BLUEPRINT-0336-R01-AC-001
 * and BP-BLUEPRINT-0137-R02-AC-001 (no executable operation without verified
 * authority).
 */
import {
  RELEASE_ACTIVATION_STATES,
  RELEASE_ACTIVATION_INITIAL_STATE,
  allowedNextReleaseActivationStates,
  isAllowedReleaseActivationTransition,
  isReleaseActivationState,
  isTerminalReleaseActivationState,
  pickCurrentReleaseActivation,
  type ReleaseActivationState,
} from './release-activation-states';
import {
  DenyAllReleaseAuthorityVerifier,
  DenyAllReleaseReadinessEvaluator,
  DenyAllReleaseRevalidationEvaluator,
  missingRevalidationChecks,
  type VerifiedReleaseAuthority,
} from './release-activation-ports';
import { assertVerifiedAuthority } from './release-activation-checks.helper';
import { resolveExecutableReleaseOperations } from './release-activation-admission.helper';
import { ErrorCode } from '../common/errors/error-codes';

const EXPECTED: Record<ReleaseActivationState, ReleaseActivationState[]> = {
  DISABLED: ['STAGED', 'REVOKED', 'EXPIRED', 'SUPERSEDED'],
  STAGED: ['DISABLED', 'REVOKED', 'EXPIRED', 'SUPERSEDED', 'ENABLED'],
  ENABLED: ['SUSPENDED', 'REVOKED', 'EXPIRED', 'SUPERSEDED'],
  SUSPENDED: ['ENABLED', 'REVOKED', 'EXPIRED', 'SUPERSEDED'],
  REVOKED: [],
  EXPIRED: [],
  SUPERSEDED: [],
};

function verified(
  overrides: Partial<VerifiedReleaseAuthority> = {},
): VerifiedReleaseAuthority {
  return {
    ok: true,
    signers: ['signer-a', 'signer-b'],
    manifestSequence: 5n,
    manifestExpiresAt: null,
    operations: ['attendance.mark'],
    rollbackAuthorized: false,
    ...overrides,
  };
}

describe('FR-015 release activation state machine', () => {
  describe('every allowed edge and every forbidden edge', () => {
    for (const from of RELEASE_ACTIVATION_STATES) {
      for (const to of RELEASE_ACTIVATION_STATES) {
        const allowed = EXPECTED[from].includes(to);
        it(`${from} -> ${to} is ${allowed ? 'allowed' : 'forbidden'}`, () => {
          expect(isAllowedReleaseActivationTransition(from, to)).toBe(allowed);
        });
      }
    }
  });

  it('allowed next states match the specified table exactly', () => {
    expect(Array.from(RELEASE_ACTIVATION_STATES).length).toBeGreaterThan(0);
    for (const state of RELEASE_ACTIVATION_STATES) {
      expect([...allowedNextReleaseActivationStates(state)].sort()).toEqual(
        [...EXPECTED[state]].sort(),
      );
    }
  });

  it('REVOKED, EXPIRED and SUPERSEDED are terminal for the manifest version', () => {
    expect(
      RELEASE_ACTIVATION_STATES.filter(isTerminalReleaseActivationState).sort(),
    ).toEqual(['EXPIRED', 'REVOKED', 'SUPERSEDED']);
  });

  it('NOT_LISTED is not an activation state and has no edges', () => {
    expect(isReleaseActivationState('NOT_LISTED')).toBe(false);
    expect(isAllowedReleaseActivationTransition('NOT_LISTED', 'STAGED')).toBe(
      false,
    );
    expect(isAllowedReleaseActivationTransition('DISABLED', 'NOT_LISTED')).toBe(
      false,
    );
  });

  it('an admitted manifest without a row starts DISABLED and may be retired directly', () => {
    expect(RELEASE_ACTIVATION_INITIAL_STATE).toBe('DISABLED');
    for (const to of ['REVOKED', 'EXPIRED', 'SUPERSEDED'] as const) {
      expect(isAllowedReleaseActivationTransition('DISABLED', to)).toBe(true);
    }
    expect(isAllowedReleaseActivationTransition('DISABLED', 'ENABLED')).toBe(
      false,
    );
  });

  it('current activation prefers a serving row and never a terminal one', () => {
    const at = (s: string) => new Date(s);
    const rows = [
      { state: 'SUPERSEDED', updated_at: at('2026-11-12T10:00:00Z') },
      { state: 'STAGED', updated_at: at('2026-11-12T09:00:00Z') },
      { state: 'ENABLED', updated_at: at('2026-11-11T09:00:00Z') },
    ];
    expect(pickCurrentReleaseActivation(rows)?.state).toBe('ENABLED');
    expect(pickCurrentReleaseActivation([rows[0]])).toBeNull();
  });

  describe('authority fails closed', () => {
    it('the default verifier rejects every request', async () => {
      const verdict = await new DenyAllReleaseAuthorityVerifier().verify();
      expect(verdict.ok).toBe(false);
      expect(() =>
        assertVerifiedAuthority(verdict, 'STAGED', new Date()),
      ).toThrow(
        expect.objectContaining({
          code: ErrorCode.RELEASE_ACTIVATION_AUTHORITY_INVALID,
        }),
      );
    });

    it('the default readiness and revalidation evaluators never pass', async () => {
      expect(
        (await new DenyAllReleaseReadinessEvaluator().evaluate()).ready,
      ).toBe(false);
      const reval =
        await new DenyAllReleaseRevalidationEvaluator().revalidate();
      expect(missingRevalidationChecks(reval)).toHaveLength(5);
    });

    it('a partial fresh revalidation is still missing checks', () => {
      expect(
        missingRevalidationChecks({
          passed: ['DEPENDENCY', 'AUTHORITY', 'HEALTH'],
        }),
      ).toEqual(['CONFIGURATION', 'COMPATIBILITY']);
    });

    it('an expired manifest cannot be staged or enabled but can be retired', () => {
      const expired = verified({
        manifestExpiresAt: new Date('2026-01-01T00:00:00Z'),
      });
      const now = new Date('2026-11-12T00:00:00Z');
      for (const to of ['STAGED', 'ENABLED'] as const) {
        expect(() => assertVerifiedAuthority(expired, to, now)).toThrow(
          expect.objectContaining({
            code: ErrorCode.RELEASE_ACTIVATION_AUTHORITY_INVALID,
          }),
        );
      }
      expect(assertVerifiedAuthority(expired, 'EXPIRED', now)).toBe(expired);
    });

    it('authority without any signer identity is rejected', () => {
      expect(() =>
        assertVerifiedAuthority(
          verified({ signers: [] }),
          'STAGED',
          new Date(),
        ),
      ).toThrow(
        expect.objectContaining({
          code: ErrorCode.RELEASE_ACTIVATION_AUTHORITY_INVALID,
        }),
      );
    });
  });

  describe('executable operation set', () => {
    const prismaWith = (rows: unknown[]) =>
      ({
        release_activations: { findMany: jest.fn().mockResolvedValue(rows) },
      }) as never;
    const enabledRow = {
      manifest_digest: `sha256:${'a'.repeat(64)}`,
      receipt_id: 'r1',
    };

    it('missing or unaccepted authority exposes no executable operation', async () => {
      const ops = await resolveExecutableReleaseOperations(
        prismaWith([enabledRow]),
        new DenyAllReleaseAuthorityVerifier(),
        'FIRST_SCHOOL_PORTAL_V1',
      );
      expect(ops).toEqual([]);
    });

    it('no ENABLED row, or an ambiguous pair, exposes nothing', async () => {
      const verifier = { verify: jest.fn().mockResolvedValue(verified()) };
      expect(
        await resolveExecutableReleaseOperations(
          prismaWith([]),
          verifier,
          'P_ONE',
        ),
      ).toEqual([]);
      expect(
        await resolveExecutableReleaseOperations(
          prismaWith([enabledRow, enabledRow]),
          verifier,
          'P_ONE',
        ),
      ).toEqual([]);
    });

    it('an expired signed manifest exposes nothing even while ENABLED', async () => {
      const verifier = {
        verify: jest
          .fn()
          .mockResolvedValue(
            verified({ manifestExpiresAt: new Date('2020-01-01T00:00:00Z') }),
          ),
      };
      expect(
        await resolveExecutableReleaseOperations(
          prismaWith([enabledRow]),
          verifier,
          'P_ONE',
        ),
      ).toEqual([]);
    });

    it('a read failure yields the empty set, never a partial one', async () => {
      const prisma = {
        release_activations: {
          findMany: jest.fn().mockRejectedValue(new Error('db down')),
        },
      } as never;
      const verifier = { verify: jest.fn().mockResolvedValue(verified()) };
      expect(
        await resolveExecutableReleaseOperations(prisma, verifier, 'P_ONE'),
      ).toEqual([]);
    });

    it('only a currently verified ENABLED manifest exposes its exact operations', async () => {
      const verifier = {
        verify: jest
          .fn()
          .mockResolvedValue(
            verified({ operations: ['b.op', 'a.op', 'a.op'] }),
          ),
      };
      expect(
        await resolveExecutableReleaseOperations(
          prismaWith([enabledRow]),
          verifier,
          'P_ONE',
        ),
      ).toEqual(['a.op', 'b.op']);
    });
  });
});
