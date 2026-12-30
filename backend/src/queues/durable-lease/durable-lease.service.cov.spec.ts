jest.mock('../../audit/integrity/audit-preattempt.helper', () => ({
  runExternalEffectOnce: jest.fn(),
}));
jest.mock('./durable-lease.helper', () => ({
  blockLease: jest.fn(),
  claimExpiredGeneration: jest.fn(),
  completeLease: jest.fn(),
  extendLease: jest.fn(),
  releaseLease: jest.fn(),
  revalidateLeaseAuthority: jest.fn(),
}));

import { runExternalEffectOnce } from '../../audit/integrity/audit-preattempt.helper';
import {
  DEFAULT_LEASE_MS,
  INDETERMINATE_RETRY_MS,
} from './durable-lease.types';
import * as h from './durable-lease.helper';
import { DurableLeaseService } from './durable-lease.service';

const prisma = {} as never;
const svc = new DurableLeaseService(prisma);
const lease = (over: Record<string, unknown> = {}) =>
  ({
    queue: 'email',
    tenantId: 't1',
    organizationId: 'o1',
    effectId: 'e1',
    attempts: 1,
    maxAttempts: 3,
    ...over,
  }) as never;
const effect = {
  operation: 'op',
  intentId: 'i1',
  principalType: 'user',
  principalId: 'u1',
  dispatch: jest.fn(),
  probe: jest.fn(),
} as never;

beforeEach(() => {
  jest.clearAllMocks();
  (h.revalidateLeaseAuthority as jest.Mock).mockResolvedValue('OK');
});

describe('DurableLeaseService delegation', () => {
  it('claims the expired generation with the default lease length, and extends and completes by lease', async () => {
    (h.claimExpiredGeneration as jest.Mock).mockResolvedValue('claimed');
    expect(await svc.claim('email', 'w1')).toBe('claimed');
    expect(h.claimExpiredGeneration).toHaveBeenCalledWith(
      prisma,
      'email',
      'w1',
      DEFAULT_LEASE_MS,
    );
    await svc.extend(lease(), 5000);
    expect(h.extendLease).toHaveBeenCalledWith(prisma, expect.anything(), 5000);
    await svc.complete(lease(), 'failed');
    expect(h.completeLease).toHaveBeenCalledWith(
      prisma,
      expect.anything(),
      'failed',
      null,
    );
    await svc.complete(lease(), 'failed', 'boom');
    expect(h.completeLease).toHaveBeenLastCalledWith(
      prisma,
      expect.anything(),
      'failed',
      'boom',
    );
  });
});

describe('DurableLeaseService.runLeasedEffect', () => {
  it('blocks without running the effect when authority changed between generations', async () => {
    (h.revalidateLeaseAuthority as jest.Mock).mockResolvedValue(
      'ACTOR_REVOKED',
    );
    expect(await svc.runLeasedEffect(lease(), effect)).toBe('blocked');
    expect(h.blockLease).toHaveBeenCalledWith(
      prisma,
      expect.anything(),
      'authority_revoked:ACTOR_REVOKED',
    );
    expect(runExternalEffectOnce).not.toHaveBeenCalled();
  });

  it('blocks a lease without a tenant even if the verdict was OK', async () => {
    expect(await svc.runLeasedEffect(lease({ tenantId: null }), effect)).toBe(
      'blocked',
    );
    expect(runExternalEffectOnce).not.toHaveBeenCalled();
  });

  it('completes on success and fails the job on a failed effect with a generic error', async () => {
    (runExternalEffectOnce as jest.Mock).mockResolvedValueOnce({
      state: 'SUCCEEDED',
    });
    expect(await svc.runLeasedEffect(lease(), effect)).toBe('completed');
    expect(h.completeLease).toHaveBeenCalledWith(
      prisma,
      expect.anything(),
      'completed',
    );
    (runExternalEffectOnce as jest.Mock).mockResolvedValueOnce({
      state: 'FAILED',
    });
    expect(await svc.runLeasedEffect(lease(), effect)).toBe('failed');
    expect(h.completeLease).toHaveBeenLastCalledWith(
      prisma,
      expect.anything(),
      'failed',
      'effect_failed',
    );
    expect(runExternalEffectOnce).toHaveBeenCalledWith(
      prisma,
      expect.objectContaining({
        tenantId: 't1',
        organizationId: 'o1',
        effectId: 'e1',
        intentId: 'i1',
      }),
      effect.dispatch,
      effect.probe,
    );
  });

  it('retries an indeterminate effect while attempts remain, then parks it for manual reconciliation', async () => {
    (runExternalEffectOnce as jest.Mock).mockResolvedValue({
      state: 'INDETERMINATE',
    });
    expect(await svc.runLeasedEffect(lease({ attempts: 1 }), effect)).toBe(
      'released',
    );
    expect(h.releaseLease).toHaveBeenCalledWith(
      prisma,
      expect.anything(),
      INDETERMINATE_RETRY_MS,
      'effect_indeterminate',
    );
    expect(await svc.runLeasedEffect(lease({ attempts: 3 }), effect)).toBe(
      'blocked',
    );
    expect(h.blockLease).toHaveBeenCalledWith(
      prisma,
      expect.anything(),
      'effect_indeterminate_reconcile_manually',
    );
  });
});
