import { NotFoundException } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { PrismaService } from '../prisma/prisma.service';
import { SupabaseService } from '../supabase/supabase.service';
import { ReconcileQuotaReservationDto } from './dto/reconcile-quota-reservation.dto';
import { PlatformQuotaReservationsService } from './platform-quota-reservations.service';

const TENANT_ID = '2f0f422a-4ebc-49d3-8f12-c6ed5319df5b';
const OTHER_TENANT_ID = '3a1f533b-5fcd-4ea4-9a23-d7e6420ef06c';
const RESERVATION_ID = '7a7a7a7a-0000-4000-8000-000000000002';
const SAGA_INTENT_ID = '5b1c2d3e-0000-4000-8000-000000000001';
const OPERATOR_INTENT_ID = '6c2d3e4f-0000-4000-8000-000000000009';
const AUTH_USER_ID = '9c9c9c9c-0000-4000-8000-000000000003';

/**
 * feature-36 FR-002 (BP-QUOTA-RESERVATION-001): operator decision on a HELD
 * seat unit. Wires seat-reconciliation.helper exports (SEAT_UNIT_CHECK_LIMIT,
 * nextSeatCheckDelayMs, decideHeldSeatUnit, applyHeldSeatDecision) into the
 * platform route.
 */
describe('BP-QUOTA-RESERVATION-001 operator decision on a held seat unit', () => {
  const reservationFindFirst = jest.fn();
  const sagaFindFirst = jest.fn();
  const tx = {
    quota_reservations: { updateMany: jest.fn() },
    security_audit_events: { create: jest.fn() },
  };
  const prisma = {
    quota_reservations: { findFirst: reservationFindFirst },
    security_audit_events: { findFirst: sagaFindFirst },
    $transaction: jest.fn((cb: (client: typeof tx) => unknown) => cb(tx)),
  };
  const listUsers = jest.fn();
  const supabase = { getClient: () => ({ auth: { admin: { listUsers } } }) };

  let service: PlatformQuotaReservationsService;

  function heldReservation(state = 'HELD') {
    return {
      id: RESERVATION_ID,
      tenant_id: TENANT_ID,
      intent_id: SAGA_INTENT_ID,
      counter_key: 'max_staff',
      reconcile_attempts: 5,
      state,
    };
  }

  function saga(stage: string, authUserId: string | null = null) {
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

  function dto(): ReconcileQuotaReservationDto {
    return plainToInstance(ReconcileQuotaReservationDto, {
      intent_id: OPERATOR_INTENT_ID,
      reason: 'Invite provably delivered; operator confirms commit',
    });
  }

  beforeEach(async () => {
    jest.clearAllMocks();
    tx.quota_reservations.updateMany.mockResolvedValue({ count: 1 });
    tx.security_audit_events.create.mockResolvedValue({});
    listUsers.mockResolvedValue({
      data: { users: [], nextPage: null },
      error: null,
    });
    const moduleRef = await Test.createTestingModule({
      providers: [
        PlatformQuotaReservationsService,
        { provide: PrismaService, useValue: prisma },
        { provide: SupabaseService, useValue: supabase },
      ],
    }).compile();
    service = moduleRef.get(PlatformQuotaReservationsService);
  });

  it('BP-QUOTA-RESERVATION-001 commits a held unit whose completed invite is proven own, with the operator intent in the audit fact', async () => {
    reservationFindFirst.mockResolvedValueOnce(heldReservation());
    sagaFindFirst.mockResolvedValueOnce(saga('completed', AUTH_USER_ID));
    listUsers.mockResolvedValueOnce({
      data: {
        users: [
          {
            id: AUTH_USER_ID,
            email: 'new.staff@example.test',
            user_metadata: { provisioning_attempt_id: SAGA_INTENT_ID },
          },
        ],
        nextPage: null,
      },
      error: null,
    });

    const result = await service.reconcile(TENANT_ID, RESERVATION_ID, dto());

    expect(result).toEqual({
      reservation_id: RESERVATION_ID,
      outcome: 'COMMITTED',
      state: 'COMMITTED',
      replayed: false,
    });
    expect(tx.quota_reservations.updateMany).toHaveBeenCalledWith({
      where: { id: RESERVATION_ID, tenant_id: TENANT_ID, state: 'HELD' },
      data: { state: 'COMMITTED', outcome_ref: AUTH_USER_ID },
    });
    expect(tx.security_audit_events.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        tenant_id: TENANT_ID,
        event_type: 'seat_reservation_committed',
        metadata: expect.objectContaining({
          reservation_id: RESERVATION_ID,
          operator_intent_id: OPERATOR_INTENT_ID,
          operator_reason: expect.stringContaining('confirms commit'),
        }),
      }),
    });
  });

  it('BP-QUOTA-RESERVATION-001 releases with the NOT_EFFECTED proof when the failed invite is proven absent', async () => {
    reservationFindFirst.mockResolvedValueOnce(heldReservation());
    sagaFindFirst.mockResolvedValueOnce(saga('failed'));
    listUsers.mockResolvedValueOnce({
      data: { users: [], nextPage: null },
      error: null,
    });

    const result = await service.reconcile(TENANT_ID, RESERVATION_ID, dto());

    expect(result.outcome).toBe('RELEASED');
    expect(tx.quota_reservations.updateMany).toHaveBeenCalledWith({
      where: { id: RESERVATION_ID, tenant_id: TENANT_ID, state: 'HELD' },
      data: { state: 'RELEASED', release_proof: 'NOT_EFFECTED' },
    });
    expect(tx.security_audit_events.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        event_type: 'seat_reservation_released',
        metadata: expect.objectContaining({
          operator_intent_id: OPERATOR_INTENT_ID,
        }),
      }),
    });
  });

  it('BP-QUOTA-RESERVATION-001 writes nothing and reports INDETERMINATE when the auth directory cannot prove the outcome', async () => {
    reservationFindFirst.mockResolvedValueOnce(heldReservation());
    sagaFindFirst.mockResolvedValueOnce(saga('failed'));
    listUsers.mockResolvedValueOnce({
      data: null,
      error: new Error('auth unavailable'),
    });

    const result = await service.reconcile(TENANT_ID, RESERVATION_ID, dto());

    expect(result).toMatchObject({ outcome: 'INDETERMINATE', state: 'HELD' });
    expect(prisma.$transaction).not.toHaveBeenCalled();
    expect(tx.quota_reservations.updateMany).not.toHaveBeenCalled();
  });

  it('BP-QUOTA-RESERVATION-001 refuses to decide while the provisioning saga is still live', async () => {
    reservationFindFirst.mockResolvedValueOnce(heldReservation());
    sagaFindFirst.mockResolvedValueOnce(saga('auth_dispatching'));

    const failure = await service
      .reconcile(TENANT_ID, RESERVATION_ID, dto())
      .catch((error: unknown) => error);

    expect(failure).toBeInstanceOf(DomainException);
    expect((failure as DomainException).code).toBe(
      ErrorCode.QUOTA_RESERVATION_OUTCOME_REQUIRED,
    );
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it('BP-QUOTA-RESERVATION-001 replays a decided unit with no second write and no auth lookup', async () => {
    reservationFindFirst.mockResolvedValueOnce(heldReservation('COMMITTED'));

    const result = await service.reconcile(TENANT_ID, RESERVATION_ID, dto());

    expect(result).toEqual({
      reservation_id: RESERVATION_ID,
      outcome: 'ALREADY_DECIDED',
      state: 'COMMITTED',
      replayed: true,
    });
    expect(sagaFindFirst).not.toHaveBeenCalled();
    expect(listUsers).not.toHaveBeenCalled();
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it('BP-QUOTA-RESERVATION-001 returns the winner state when a concurrent decision takes the compare-and-set', async () => {
    reservationFindFirst
      .mockResolvedValueOnce(heldReservation())
      .mockResolvedValueOnce({ state: 'COMMITTED' });
    sagaFindFirst.mockResolvedValueOnce(saga('completed', AUTH_USER_ID));
    listUsers.mockResolvedValueOnce({
      data: {
        users: [
          {
            id: AUTH_USER_ID,
            email: 'new.staff@example.test',
            user_metadata: { provisioning_attempt_id: SAGA_INTENT_ID },
          },
        ],
        nextPage: null,
      },
      error: null,
    });
    tx.quota_reservations.updateMany.mockResolvedValueOnce({ count: 0 });

    const result = await service.reconcile(TENANT_ID, RESERVATION_ID, dto());

    expect(result).toEqual({
      reservation_id: RESERVATION_ID,
      outcome: 'ALREADY_DECIDED',
      state: 'COMMITTED',
      replayed: true,
    });
    expect(tx.security_audit_events.create).not.toHaveBeenCalled();
  });

  it('BP-QUOTA-RESERVATION-001 answers a foreign-tenant reservation with 404 and no decision', async () => {
    reservationFindFirst.mockResolvedValueOnce(null);

    await expect(
      service.reconcile(OTHER_TENANT_ID, RESERVATION_ID, dto()),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(reservationFindFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: RESERVATION_ID, tenant_id: OTHER_TENANT_ID },
      }),
    );
    expect(sagaFindFirst).not.toHaveBeenCalled();
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it('BP-QUOTA-RESERVATION-001 validates the operator intent and reason in the DTO', async () => {
    const invalid = plainToInstance(ReconcileQuotaReservationDto, {
      intent_id: 'not-a-uuid',
      reason: '   ',
    });

    const errors = await validate(invalid);

    expect(errors.map((error) => error.property).sort()).toEqual([
      'intent_id',
      'reason',
    ]);
  });
});
