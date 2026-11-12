/**
 * FR-013 (BP-GLOBAL-AC-005, BP-BLUEPRINT-0319): an offline draft cannot
 * initiate a charge or display settled/failed provider status; a lost
 * response stays indeterminate ("reconciliation pending") and never invites
 * another charge.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { act, renderHook } from '@testing-library/react';
import { derivePaymentDisplay } from './provider-status';

const online = { value: true };
vi.mock('@/hooks/useOnlineStatus', () => ({ useOnlineStatus: () => online.value }));

import { useCollectionAction } from './use-collection-action';

beforeEach(() => {
  online.value = true;
});

describe('FR-013 provider status is server-only', () => {
  it('never shows settled or failed for a client draft, whatever the claimed state', () => {
    for (const serverState of ['settled', 'failed', 'reserved', 'indeterminate'] as const) {
      const d = derivePaymentDisplay({ serverState, ledgerSettlementId: 'L1', fromClientDraft: true });
      expect(d.kind).toBe('reconciliation_pending');
    }
  });

  it('shows reconciliation pending for offline, timeout and lost response', () => {
    for (const transport of ['offline', 'timeout', 'lost_response'] as const) {
      const d = derivePaymentDisplay({ serverState: 'settled', ledgerSettlementId: 'L1', transport });
      expect(d.label).toBe('Reconciliation pending');
      expect(d.guidance).toContain('Do not pay again');
    }
  });

  it('never offers a charge action in any state', () => {
    for (const serverState of ['settled', 'failed', 'reserved', 'indeterminate', null] as const) {
      expect(derivePaymentDisplay({ serverState }).offersChargeAction).toBe(false);
    }
  });
});

describe('FR-013 offline actions are refused before sending', () => {
  it('does not call the server while offline and queues nothing', async () => {
    online.value = false;
    const send = vi.fn().mockResolvedValue('ok');
    const { result } = renderHook(() => useCollectionAction(send));
    await act(async () => {
      await result.current.execute();
    });
    expect(send).not.toHaveBeenCalled();
    expect(result.current.failure?.kind).toBe('offline');
    online.value = true;
    // Reconnecting replays nothing: the call only happens on a new user action.
    expect(send).not.toHaveBeenCalled();
  });

  it('keeps the same intent after a lost response and only a user retry resends it', async () => {
    const send = vi
      .fn()
      .mockRejectedValueOnce(new Error('network'))
      .mockResolvedValueOnce('ok');
    const { result } = renderHook(() => useCollectionAction(send));
    await act(async () => {
      await result.current.execute();
    });
    expect(result.current.failure?.kind).toBe('indeterminate');
    expect(send).toHaveBeenCalledTimes(1);
    await act(async () => {
      await result.current.execute();
    });
    expect(send).toHaveBeenCalledTimes(2);
    expect(send.mock.calls[1][0]).toBe(send.mock.calls[0][0]);
  });

  it('starts a new intent after a conclusive outcome', async () => {
    const send = vi.fn().mockResolvedValue('ok');
    const { result } = renderHook(() => useCollectionAction(send));
    await act(async () => {
      await result.current.execute();
    });
    await act(async () => {
      await result.current.execute();
    });
    expect(send.mock.calls[1][0]).not.toBe(send.mock.calls[0][0]);
  });
});
