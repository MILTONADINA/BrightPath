import { randomUUID } from 'node:crypto';
import { CallHandler, ExecutionContext } from '@nestjs/common';
import { from, lastValueFrom, Observable } from 'rxjs';
import { IdempotencyInterceptor } from '../common/interceptors/idempotency.interceptor';
import type { PrismaService } from '../prisma/prisma.service';
import { securityRecordNotFound } from './security-operations.helper';
import { SecurityRoundObservationsService } from './security-round-observations.service';
import {
  actorOf,
  SCHOOL_A,
  SecurityOpsFakeDb,
  TENANT,
} from './security-ops-fake-db.spec-helper';

/**
 * Feature 33 "Effect contract: round observation refusals before any write". The real global
 * IdempotencyInterceptor and the real observation service run here, against an in-memory
 * idempotency_keys table with the same compare-and-set semantics.
 */

const OFFICER = '33333333-3333-4333-8333-333333333333';
const OTHER_OFFICER = '66666666-6666-4666-8666-666666666666';
const ROUND = '77777777-7777-4777-8777-777777777777';
const OBSERVATION = '00000000-0000-4000-8000-000000000001';
const KEY = randomUUID();
const PATH = `/api/v1/security-ops/rounds/${ROUND}/observations`;
const STORAGE_KEY = `${TENANT}:POST:${PATH}:${KEY}`;

const NOW = new Date('2026-05-01T21:05:00Z');
const CAPTURED = '2026-05-01T21:00:00.000Z';
const AHEAD = '2026-05-01T21:30:00.000Z';

type Stored = { response: unknown };

function idempotencyTable() {
  const store = new Map<string, Stored>();
  const same = (row: Stored | undefined, want: unknown) =>
    !!row && JSON.stringify(row.response) === JSON.stringify(want);
  type Cas = { where: { key: string; response: { equals: unknown } } };
  const prisma = {
    idempotency_keys: {
      create: async ({ data }: { data: Stored & { key: string } }) => {
        if (store.has(data.key)) {
          throw Object.assign(new Error('unique'), { code: 'P2002' });
        }
        store.set(data.key, { ...data });
        return {};
      },
      findFirst: async ({ where }: { where: { key: string } }) =>
        store.get(where.key) ?? null,
      update: async ({
        where,
        data,
      }: {
        where: { key: string };
        data: Stored;
      }) => {
        store.set(where.key, { ...store.get(where.key), ...data });
        return {};
      },
      updateMany: async ({ where, data }: Cas & { data: Stored }) => {
        const row = store.get(where.key);
        if (!same(row, where.response.equals)) return { count: 0 };
        store.set(where.key, { ...row, ...data });
        return { count: 1 };
      },
      deleteMany: async ({ where }: Cas) => {
        if (!same(store.get(where.key), where.response.equals)) {
          return { count: 0 };
        }
        store.delete(where.key);
        return { count: 1 };
      },
    },
  };
  return { prisma, store };
}

function assignment(officerId: string) {
  return {
    id: `assignment-${officerId}`,
    tenant_id: TENANT,
    organization_id: SCHOOL_A,
    round_id: ROUND,
    officer_id: officerId,
    window_start: new Date('2026-05-01T20:00:00Z'),
    window_end: new Date('2026-05-01T22:00:00Z'),
    required_checkpoints: ['Gate A'],
    completion_rule: {},
  };
}

/** A stored observation of another officer under the same client id. */
function otherOfficersObservation() {
  return {
    id: OBSERVATION,
    tenant_id: TENANT,
    organization_id: SCHOOL_A,
    round_id: ROUND,
    officer_id: OTHER_OFFICER,
    request_digest: 'their-digest',
  };
}

const body = (capturedAt = CAPTURED) => ({
  id: OBSERVATION,
  checkpoint: 'Gate A',
  captured_at: capturedAt,
  location_present: true,
});

function setup() {
  const db = new SecurityOpsFakeDb();
  const service = new SecurityRoundObservationsService(
    db as unknown as PrismaService,
  );
  const table = idempotencyTable();
  const interceptor = new IdempotencyInterceptor(table.prisma as never);
  /** Counts the requests that got past the interceptor into the handler. */
  const handled = jest.fn();

  function send(capturedAt = CAPTURED, serverNow = NOW): Promise<unknown> {
    const dto = body(capturedAt);
    const context = {
      switchToHttp: () => ({
        getRequest: () => ({
          method: 'POST',
          headers: { 'idempotency-key': KEY },
          path: PATH,
          url: PATH,
          user: { sub: OFFICER, tenant_id: TENANT },
          body: dto,
          query: {},
          params: { roundId: ROUND },
        }),
      }),
      getHandler: () => function record() {},
      getClass: () => class Controller {},
    } as unknown as ExecutionContext;
    const next: CallHandler = {
      handle: (): Observable<unknown> => {
        handled();
        return from(service.record(actorOf(OFFICER), ROUND, dto, serverNow));
      },
    };
    return lastValueFrom(interceptor.intercept(context, next));
  }

  return { db, send, handled, store: table.store };
}

const NOT_ASSIGNED = { code: 'SECURITY.ROUND.NOT_ASSIGNED' };
const TIME_AHEAD = { code: 'SYNC.ROUND_TIME_AHEAD' };
const INDETERMINATE = {
  response: { code: 'IDEMPOTENCY_OUTCOME_INDETERMINATE' },
};

describe('Feature 33: round observation refusals before any write release the idempotency key', () => {
  it('AC1: ROUND_NOT_ASSIGNED releases the key; a re-send with the same key reaches the handler', async () => {
    const { db, send, handled, store } = setup();
    db.seed('security_round_assignments', assignment(OTHER_OFFICER));

    await expect(send()).rejects.toMatchObject(NOT_ASSIGNED);
    expect(store.has(STORAGE_KEY)).toBe(false);
    expect(db.writtenTables()).toEqual([]);

    db.seed('security_round_assignments', assignment(OFFICER));
    await expect(send()).resolves.toMatchObject({ outcome: 'recorded' });
    expect(handled).toHaveBeenCalledTimes(2);
  });

  it('AC2: ROUND_TIME_AHEAD releases the key; the same request reaches the handler once the time is no longer ahead', async () => {
    const { db, send, handled, store } = setup();
    db.seed('security_round_assignments', assignment(OFFICER));

    await expect(send(AHEAD)).rejects.toMatchObject(TIME_AHEAD);
    expect(store.has(STORAGE_KEY)).toBe(false);
    expect(db.writtenTables()).toEqual([]);

    await expect(send(AHEAD, new Date(AHEAD))).resolves.toMatchObject({
      outcome: 'recorded',
    });
    expect(handled).toHaveBeenCalledTimes(2);
  });

  it('AC2: after ROUND_TIME_AHEAD the same key carries the corrected time to the handler', async () => {
    const { db, send, handled } = setup();
    db.seed('security_round_assignments', assignment(OFFICER));

    await expect(send(AHEAD)).rejects.toMatchObject(TIME_AHEAD);
    await expect(send()).resolves.toMatchObject({ outcome: 'recorded' });
    expect(handled).toHaveBeenCalledTimes(2);
  });

  it('AC3: ROUND_NOT_ASSIGNED for a stored observation of another officer releases the key', async () => {
    const { db, send, handled, store } = setup();
    db.seed('security_round_observations', otherOfficersObservation());

    await expect(send()).rejects.toMatchObject(NOT_ASSIGNED);
    expect(store.has(STORAGE_KEY)).toBe(false);
    await expect(send()).rejects.toMatchObject(NOT_ASSIGNED);
    expect(handled).toHaveBeenCalledTimes(2);
    expect(db.writtenTables()).toEqual([]);
  });

  it('AC3: ROUND_NOT_ASSIGNED after the write rolled back on a unique violation releases the key', async () => {
    const { db, send, handled, store } = setup();
    db.seed('security_round_assignments', assignment(OFFICER));
    // Another officer commits the same client id between the replay lookup and the insert.
    const transaction = db.$transaction.bind(db);
    db.$transaction = <T>(fn: (tx: unknown) => Promise<T>) => {
      db.seed('security_round_observations', otherOfficersObservation());
      db.$transaction = transaction;
      return transaction(fn);
    };

    await expect(send()).rejects.toMatchObject(NOT_ASSIGNED);
    expect(store.has(STORAGE_KEY)).toBe(false);
    expect(db.rows('security_round_observations')).toHaveLength(1);
    await expect(send()).rejects.toMatchObject(NOT_ASSIGNED);
    expect(handled).toHaveBeenCalledTimes(2);
  });

  it.each([
    ['an unknown failure', new Error('audit write interrupted')],
    ['an unmarked refusal', securityRecordNotFound()],
  ])(
    'AC4: %s after the observation write keeps the key claimed',
    async (_label, failure) => {
      const { db, send, handled, store } = setup();
      db.seed('security_round_assignments', assignment(OFFICER));
      const transaction = db.$transaction.bind(db);
      db.$transaction = <T>(fn: (tx: unknown) => Promise<T>) =>
        transaction(async (tx) => {
          await fn(tx);
          throw failure;
        });

      await expect(send()).rejects.toBe(failure);
      expect(db.rows('security_round_observations')).toHaveLength(1);
      expect(store.get(STORAGE_KEY)?.response).toMatchObject({
        __idempotencyIndeterminate: true,
      });
      await expect(send()).rejects.toMatchObject(INDETERMINATE);
      expect(handled).toHaveBeenCalledTimes(1);
    },
  );
});
