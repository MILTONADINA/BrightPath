/**
 * US-15.6: activate a release profile only through an audited state machine.
 * Covers BP-RELEASE-AC-003 (rejections, lost-response replay),
 * BP-RELEASE-AC-008 (forbidden edges, concurrent writers, atomic receipt),
 * BP-BLUEPRINT-0170-R01-AC-001 / 0089-R01 (no capability, no approval
 * fabricated) and BP-BLUEPRINT-0336-R01-AC-001 (rollback denied).
 */
const mockCapabilityGate = { allow: false };
jest.mock(
  '../common/capabilities/durable-process-release-comms.capabilities',
  () => {
    const actual = jest.requireActual(
      '../common/capabilities/durable-process-release-comms.capabilities',
    );
    return {
      ...actual,
      assertDurableProcessCapability: (capability: string, roles: string[]) => {
        if (!mockCapabilityGate.allow)
          actual.assertDurableProcessCapability(capability, roles);
      },
    };
  },
);

import { ReleaseActivationService } from './release-activation.service';
import {
  DenyAllReleaseAuthorityVerifier,
  DenyAllReleaseReadinessEvaluator,
  DenyAllReleaseRevalidationEvaluator,
  type ReleaseAuthorityVerifier,
  type ReleaseReadinessEvaluator,
  type ReleaseRevalidationEvaluator,
} from './release-activation-ports';
import { DURABLE_PROCESS_RELEASE_COMMS_GRANTS } from '../common/capabilities/durable-process-release-comms.capabilities';
import { ErrorCode } from '../common/errors/error-codes';

const PROFILE = 'FIRST_SCHOOL_PORTAL_V1';
const DIGEST = `sha256:${'b'.repeat(64)}`;
const ACTOR = {
  id: '00000000-0000-4000-8000-000000000001',
  roles: ['platform_admin'],
};

function makePrisma() {
  const prisma = {
    release_activations: {
      findUnique: jest.fn().mockResolvedValue(null),
      findFirst: jest.fn().mockResolvedValue(null),
      findMany: jest.fn().mockResolvedValue([]),
      updateMany: jest.fn().mockResolvedValue({ count: 1 }),
      create: jest.fn().mockResolvedValue({}),
    },
    release_receipts: {
      findFirst: jest.fn().mockResolvedValue(null),
      create: jest
        .fn()
        .mockImplementation(({ data }) =>
          Promise.resolve({
            ...data,
            receipt_id: 'receipt-1',
            committed_at: new Date(),
          }),
        ),
    },
    $transaction: jest.fn(),
  };
  prisma.$transaction.mockImplementation((fn: (tx: unknown) => unknown) =>
    fn(prisma),
  );
  return prisma;
}

const okVerifier = (
  overrides: Record<string, unknown> = {},
): ReleaseAuthorityVerifier => ({
  verify: jest.fn().mockResolvedValue({
    ok: true,
    signers: ['signer-a', 'signer-b'],
    manifestSequence: 7n,
    manifestExpiresAt: null,
    operations: ['attendance.mark'],
    rollbackAuthorized: false,
    ...overrides,
  }),
});

function service(
  prisma: ReturnType<typeof makePrisma>,
  verifier: ReleaseAuthorityVerifier = new DenyAllReleaseAuthorityVerifier(),
  readiness: ReleaseReadinessEvaluator = new DenyAllReleaseReadinessEvaluator(),
  revalidation: ReleaseRevalidationEvaluator = new DenyAllReleaseRevalidationEvaluator(),
) {
  return new ReleaseActivationService(
    prisma as never,
    verifier,
    readiness,
    revalidation,
  );
}

const dto = (
  to_state: string,
  intent = '00000000-0000-4000-8000-0000000000aa',
) =>
  ({
    to_state,
    manifest_digest: DIGEST,
    receipt_ref: 'envelope-1',
    intent_id: intent,
  }) as never;

const row = (state: string, extra: Record<string, unknown> = {}) => ({
  id: 'act-1',
  profile_id: PROFILE,
  manifest_digest: DIGEST,
  manifest_sequence: 7n,
  state,
  receipt_id: 'receipt-0',
  row_version: 3,
  updated_at: new Date(),
  ...extra,
});

describe('US-15.6 release activation transitions', () => {
  beforeEach(() => {
    mockCapabilityGate.allow = true;
  });

  it('no role holds the release-authority capability (deny by default)', async () => {
    mockCapabilityGate.allow = false;
    expect(
      Object.values(DURABLE_PROCESS_RELEASE_COMMS_GRANTS).every(
        (g) => g.length === 0,
      ),
    ).toBe(true);
    const prisma = makePrisma();
    await expect(
      service(prisma).transition(PROFILE, dto('STAGED'), ACTOR),
    ).rejects.toMatchObject({
      code: ErrorCode.OPERATION_NOT_PERMITTED,
    });
    expect(prisma.release_receipts.findFirst).not.toHaveBeenCalled();
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it('with the default verifier ENABLED is unreachable and nothing commits', async () => {
    const prisma = makePrisma();
    prisma.release_activations.findUnique.mockResolvedValue(row('STAGED'));
    await expect(
      service(prisma).transition(PROFILE, dto('ENABLED'), ACTOR),
    ).rejects.toMatchObject({
      code: ErrorCode.RELEASE_ACTIVATION_AUTHORITY_INVALID,
    });
    expect(prisma.$transaction).not.toHaveBeenCalled();
    expect(prisma.release_receipts.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        outcome: 'REJECTED',
        from_state: 'STAGED',
        failure_code: ErrorCode.RELEASE_ACTIVATION_AUTHORITY_INVALID,
      }),
    });
  });

  it('a forbidden edge keeps the committed state and records a typed failure', async () => {
    const prisma = makePrisma();
    prisma.release_activations.findUnique.mockResolvedValue(row('REVOKED'));
    await expect(
      service(prisma, okVerifier()).transition(PROFILE, dto('STAGED'), ACTOR),
    ).rejects.toMatchObject({
      code: ErrorCode.RELEASE_ACTIVATION_FORBIDDEN_EDGE,
    });
    expect(prisma.release_activations.updateMany).not.toHaveBeenCalled();
    expect(prisma.release_receipts.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        outcome: 'REJECTED',
        from_state: 'REVOKED',
      }),
    });
  });

  it('DISABLED -> ENABLED is forbidden even with verified authority', async () => {
    const prisma = makePrisma();
    await expect(
      service(prisma, okVerifier()).transition(PROFILE, dto('ENABLED'), ACTOR),
    ).rejects.toMatchObject({
      code: ErrorCode.RELEASE_ACTIVATION_FORBIDDEN_EDGE,
    });
  });

  it('staging commits the receipt and the activation in one transaction', async () => {
    const prisma = makePrisma();
    const result = await service(prisma, okVerifier()).transition(
      PROFILE,
      dto('STAGED'),
      ACTOR,
    );
    expect(prisma.$transaction).toHaveBeenCalledTimes(1);
    expect(prisma.release_receipts.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        outcome: 'COMMITTED',
        from_state: 'DISABLED',
        to_state: 'STAGED',
      }),
    });
    expect(prisma.release_activations.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        state: 'STAGED',
        receipt_id: 'receipt-1',
        row_version: 1,
      }),
    });
    expect(result).toMatchObject({ state: 'STAGED', replayed: false });
  });

  it('an admitted-but-DISABLED manifest can be revoked directly, never staged afterwards', async () => {
    const prisma = makePrisma();
    await service(prisma, okVerifier()).transition(
      PROFILE,
      dto('REVOKED'),
      ACTOR,
    );
    expect(prisma.release_activations.create).toHaveBeenCalledWith({
      data: expect.objectContaining({ state: 'REVOKED' }),
    });
    prisma.release_activations.findUnique.mockResolvedValue(row('REVOKED'));
    await expect(
      service(prisma, okVerifier()).transition(
        PROFILE,
        dto('STAGED', '00000000-0000-4000-8000-0000000000bb'),
        ACTOR,
      ),
    ).rejects.toMatchObject({
      code: ErrorCode.RELEASE_ACTIVATION_FORBIDDEN_EDGE,
    });
  });

  it('a concurrent writer loses the compare-and-set and nothing partially changes', async () => {
    const prisma = makePrisma();
    prisma.release_activations.findUnique.mockResolvedValue(row('ENABLED'));
    prisma.release_activations.updateMany.mockResolvedValue({ count: 0 });
    await expect(
      service(prisma, okVerifier()).transition(
        PROFILE,
        dto('SUSPENDED'),
        ACTOR,
      ),
    ).rejects.toMatchObject({
      code: ErrorCode.RELEASE_ACTIVATION_STATE_CONFLICT,
    });
    expect(prisma.release_activations.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ state: 'ENABLED', row_version: 3 }),
      }),
    );
  });

  it('ENABLED is refused unless every requirement and the artifact are RELEASE-READY', async () => {
    const prisma = makePrisma();
    prisma.release_activations.findUnique.mockResolvedValue(row('STAGED'));
    await expect(
      service(prisma, okVerifier()).transition(PROFILE, dto('ENABLED'), ACTOR),
    ).rejects.toMatchObject({ code: ErrorCode.RELEASE_ACTIVATION_NOT_READY });
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it('SUSPENDED -> ENABLED needs all five fresh validations', async () => {
    const prisma = makePrisma();
    prisma.release_activations.findUnique.mockResolvedValue(row('SUSPENDED'));
    const ready = {
      evaluate: jest.fn().mockResolvedValue({ ready: true, notReady: [] }),
    };
    const partial = {
      revalidate: jest
        .fn()
        .mockResolvedValue({
          passed: ['DEPENDENCY', 'AUTHORITY', 'CONFIGURATION'],
        }),
    };
    await expect(
      service(prisma, okVerifier(), ready, partial).transition(
        PROFILE,
        dto('ENABLED'),
        ACTOR,
      ),
    ).rejects.toMatchObject({
      code: ErrorCode.RELEASE_ACTIVATION_REVALIDATION_FAILED,
    });

    const full = {
      revalidate: jest.fn().mockResolvedValue({
        passed: [
          'DEPENDENCY',
          'AUTHORITY',
          'CONFIGURATION',
          'COMPATIBILITY',
          'HEALTH',
        ],
      }),
    };
    const result = await service(prisma, okVerifier(), ready, full).transition(
      PROFILE,
      dto('ENABLED', '00000000-0000-4000-8000-0000000000cc'),
      ACTOR,
    );
    expect(result.state).toBe('ENABLED');
  });

  it('another serving version blocks ENABLED (one serving manifest per profile)', async () => {
    const prisma = makePrisma();
    prisma.release_activations.findUnique.mockResolvedValue(row('STAGED'));
    prisma.release_activations.findFirst.mockResolvedValue({ id: 'other' });
    await expect(
      service(prisma, okVerifier()).transition(PROFILE, dto('ENABLED'), ACTOR),
    ).rejects.toMatchObject({
      code: ErrorCode.RELEASE_ACTIVATION_STATE_CONFLICT,
    });
  });

  it('staging an older sequence without signed anti-rollback authorization is denied', async () => {
    const prisma = makePrisma();
    prisma.release_activations.findFirst.mockResolvedValue({
      manifest_sequence: 9n,
    });
    await expect(
      service(prisma, okVerifier({ manifestSequence: 7n })).transition(
        PROFILE,
        dto('STAGED'),
        ACTOR,
      ),
    ).rejects.toMatchObject({
      code: ErrorCode.RELEASE_ACTIVATION_ROLLBACK_DENIED,
    });

    const authorized = await service(
      prisma,
      okVerifier({ manifestSequence: 7n, rollbackAuthorized: true }),
    ).transition(
      PROFILE,
      dto('STAGED', '00000000-0000-4000-8000-0000000000dd'),
      ACTOR,
    );
    expect(authorized.state).toBe('STAGED');
  });

  it('a lost response replays the committed transition without reapplying it', async () => {
    const prisma = makePrisma();
    prisma.release_receipts.findFirst.mockResolvedValue({
      receipt_id: 'receipt-9',
      profile_id: PROFILE,
      manifest_digest: DIGEST,
      from_state: 'DISABLED',
      to_state: 'STAGED',
      outcome: 'COMMITTED',
      failure_code: null,
      signers: ['signer-a'],
      receipt_ref: 'envelope-1',
      committed_at: new Date(),
    });
    prisma.release_activations.findUnique.mockResolvedValue({
      state: 'STAGED',
    });
    const result = await service(prisma, okVerifier()).transition(
      PROFILE,
      dto('STAGED'),
      ACTOR,
    );
    expect(result).toMatchObject({ replayed: true, state: 'STAGED' });
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it('the same intent for a different transition is a conflict, not a second effect', async () => {
    const prisma = makePrisma();
    prisma.release_receipts.findFirst.mockResolvedValue({
      manifest_digest: DIGEST,
      to_state: 'STAGED',
      outcome: 'COMMITTED',
    });
    await expect(
      service(prisma, okVerifier()).transition(PROFILE, dto('REVOKED'), ACTOR),
    ).rejects.toMatchObject({
      code: ErrorCode.RELEASE_ACTIVATION_INTENT_CONFLICT,
    });
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it('the profile read exposes no operation under the default verifier', async () => {
    const prisma = makePrisma();
    prisma.release_activations.findMany.mockResolvedValue([row('ENABLED')]);
    const view = await service(prisma).getProfile(PROFILE, ACTOR);
    expect(view.state).toBe('ENABLED');
    expect(view.operations).toEqual([]);
    expect(view.allowed_next_states.sort()).toEqual([
      'EXPIRED',
      'REVOKED',
      'SUPERSEDED',
      'SUSPENDED',
    ]);
  });
});
