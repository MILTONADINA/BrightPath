import type { SupabaseClient } from '@supabase/supabase-js';
import type { PrismaService } from '../prisma/prisma.service';
import {
  nextSeatCheckDelayMs,
  reconcileHeldSeatUnits,
  SEAT_UNIT_CHECK_LIMIT,
} from './seat-reconciliation.helper';

const TENANT_ID = '2f0f422a-4ebc-49d3-8f12-c6ed5319df5b';
const INTENT_ID = '5b1c2d3e-0000-4000-8000-000000000001';
const RESERVATION_ID = '7a7a7a7a-0000-4000-8000-000000000002';
const AUTH_USER_ID = '9c9c9c9c-0000-4000-8000-000000000003';
const NOW = new Date('2026-11-10T13:00:00.000Z');

describe('BP-QUOTA-RESERVATION-001 held-seat reconciliation', () => {
  const findMany = jest.fn();
  const findFirst = jest.fn();
  const tx = {
    quota_reservations: { updateMany: jest.fn() },
    security_audit_events: { create: jest.fn() },
  };
  const prisma = {
    quota_reservations: { findMany },
    security_audit_events: { findFirst },
    $transaction: jest.fn((cb: (client: typeof tx) => unknown) => cb(tx)),
  };
  const listUsers = jest.fn();
  const client = { auth: { admin: { listUsers } } };
  const supabase = { getClient: () => client as unknown as SupabaseClient };

  function heldUnit(attempts = 0) {
    return {
      id: RESERVATION_ID,
      tenant_id: TENANT_ID,
      intent_id: INTENT_ID,
      counter_key: 'max_staff',
      reconcile_attempts: attempts,
      created_at: new Date(0),
    };
  }

  function attempt(stage: string, authUserId: string | null = null) {
    return {
      metadata: {
        schema_version: 1,
        normalized_email: 'new.staff@example.test',
        role: 'teacher',
        frontend_url: 'https://portal.example.test',
        expected_resources: ['profile', 'staff'],
        effect_fingerprint: 'effect-a',
        owner_token: 'owner-a',
        stage,
        auth_user_id: authUserId,
        updated_at: new Date(0).toISOString(),
      },
    };
  }

  function ownAuthUser(id = AUTH_USER_ID) {
    return {
      id,
      email: 'new.staff@example.test',
      user_metadata: { provisioning_attempt_id: INTENT_ID },
    };
  }

  beforeEach(() => {
    jest.clearAllMocks();
    tx.quota_reservations.updateMany.mockResolvedValue({ count: 1 });
    tx.security_audit_events.create.mockResolvedValue({});
    listUsers.mockResolvedValue({
      data: { users: [], nextPage: null },
      error: null,
    });
  });

  it('BP-QUOTA-RESERVATION-001 commits a held unit whose completed invite is proven effected', async () => {
    findMany.mockResolvedValueOnce([heldUnit()]);
    findFirst.mockResolvedValueOnce(attempt('completed', AUTH_USER_ID));
    listUsers.mockResolvedValueOnce({
      data: { users: [ownAuthUser()], nextPage: null },
      error: null,
    });

    const result = await reconcileHeldSeatUnits(
      prisma as unknown as PrismaService,
      supabase,
      NOW,
      10,
    );

    expect(result).toMatchObject({ committed: 1, released: 0, failed: 0 });
    expect(tx.quota_reservations.updateMany).toHaveBeenCalledWith({
      where: { id: RESERVATION_ID, tenant_id: TENANT_ID, state: 'HELD' },
      data: { state: 'COMMITTED', outcome_ref: AUTH_USER_ID },
    });
    expect(tx.security_audit_events.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          tenant_id: TENANT_ID,
          event_type: 'seat_reservation_committed',
        }),
      }),
    );
  });

  it('BP-QUOTA-RESERVATION-001 releases with the NOT_EFFECTED proof when a failed invite is proven absent', async () => {
    findMany.mockResolvedValueOnce([heldUnit()]);
    findFirst.mockResolvedValueOnce(attempt('failed'));
    listUsers.mockResolvedValueOnce({
      data: { users: [], nextPage: null },
      error: null,
    });

    const result = await reconcileHeldSeatUnits(
      prisma as unknown as PrismaService,
      supabase,
      NOW,
      10,
    );

    expect(result).toMatchObject({ released: 1, committed: 0, failed: 0 });
    expect(tx.quota_reservations.updateMany).toHaveBeenCalledWith({
      where: { id: RESERVATION_ID, tenant_id: TENANT_ID, state: 'HELD' },
      data: { state: 'RELEASED', release_proof: 'NOT_EFFECTED' },
    });
    expect(tx.security_audit_events.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          event_type: 'seat_reservation_released',
        }),
      }),
    );
  });

  it('BP-QUOTA-RESERVATION-001 keeps a held unit HELD and records the next check when the outcome is indeterminate', async () => {
    findMany.mockResolvedValueOnce([heldUnit(0)]);
    findFirst.mockResolvedValueOnce(attempt('completed', AUTH_USER_ID));
    listUsers.mockRejectedValueOnce(new Error('auth directory unavailable'));

    const result = await reconcileHeldSeatUnits(
      prisma as unknown as PrismaService,
      supabase,
      NOW,
      10,
    );

    expect(result).toMatchObject({
      indeterminate: 1,
      committed: 0,
      released: 0,
    });
    expect(tx.quota_reservations.updateMany).toHaveBeenCalledTimes(1);
    expect(tx.quota_reservations.updateMany).toHaveBeenCalledWith({
      where: {
        id: RESERVATION_ID,
        tenant_id: TENANT_ID,
        state: 'HELD',
        reconcile_indeterminate_at: null,
      },
      data: {
        reconcile_attempts: 1,
        next_check_at: new Date(NOW.getTime() + nextSeatCheckDelayMs(1)),
        reconcile_indeterminate_at: null,
      },
    });
    expect(tx.security_audit_events.create).not.toHaveBeenCalled();
  });

  it('BP-QUOTA-RESERVATION-001 surfaces an exhausted indeterminate unit to the operator and keeps it HELD', async () => {
    findMany.mockResolvedValueOnce([heldUnit(SEAT_UNIT_CHECK_LIMIT - 1)]);
    findFirst.mockResolvedValueOnce(attempt('failed'));
    listUsers.mockResolvedValueOnce({
      data: { users: [ownAuthUser()], nextPage: null },
      error: null,
    });

    const result = await reconcileHeldSeatUnits(
      prisma as unknown as PrismaService,
      supabase,
      NOW,
      10,
    );

    expect(result).toMatchObject({ indeterminate: 1, released: 0 });
    expect(tx.quota_reservations.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        data: {
          reconcile_attempts: SEAT_UNIT_CHECK_LIMIT,
          next_check_at: null,
          reconcile_indeterminate_at: NOW,
        },
      }),
    );
    expect(tx.security_audit_events.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          tenant_id: TENANT_ID,
          event_type: 'seat_reservation_indeterminate',
        }),
      }),
    );
  });

  it('BP-QUOTA-RESERVATION-001 replays to no second commit or release', async () => {
    findMany.mockResolvedValueOnce([heldUnit()]);
    findFirst.mockResolvedValueOnce(attempt('completed', AUTH_USER_ID));
    listUsers.mockResolvedValueOnce({
      data: { users: [ownAuthUser()], nextPage: null },
      error: null,
    });
    await reconcileHeldSeatUnits(
      prisma as unknown as PrismaService,
      supabase,
      NOW,
      10,
    );

    // The unit is no longer HELD, so the replayed sweep selects nothing.
    findMany.mockResolvedValueOnce([]);
    const replay = await reconcileHeldSeatUnits(
      prisma as unknown as PrismaService,
      supabase,
      NOW,
      10,
    );

    expect(replay).toMatchObject({ committed: 0, released: 0, failed: 0 });
    expect(tx.quota_reservations.updateMany).toHaveBeenCalledTimes(1);
  });

  it('BP-QUOTA-RESERVATION-001 skips a unit a concurrent sweep already decided', async () => {
    findMany.mockResolvedValueOnce([heldUnit()]);
    findFirst.mockResolvedValueOnce(attempt('failed'));
    listUsers.mockResolvedValueOnce({
      data: { users: [], nextPage: null },
      error: null,
    });
    tx.quota_reservations.updateMany.mockResolvedValueOnce({ count: 0 });

    const result = await reconcileHeldSeatUnits(
      prisma as unknown as PrismaService,
      supabase,
      NOW,
      10,
    );

    expect(result).toMatchObject({ skipped: 1, released: 0, failed: 0 });
    expect(tx.security_audit_events.create).not.toHaveBeenCalled();
  });

  it('BP-QUOTA-RESERVATION-001 leaves a unit whose saga is still live untouched', async () => {
    findMany.mockResolvedValueOnce([heldUnit()]);
    findFirst.mockResolvedValueOnce(attempt('auth_created', AUTH_USER_ID));

    const result = await reconcileHeldSeatUnits(
      prisma as unknown as PrismaService,
      supabase,
      NOW,
      10,
    );

    expect(result).toMatchObject({ pending: 1, committed: 0, released: 0 });
    expect(tx.quota_reservations.updateMany).not.toHaveBeenCalled();
  });
});
