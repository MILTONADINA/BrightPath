import { CallHandler, ConflictException } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { ExecutionContextHost } from '@nestjs/core/helpers/execution-context-host';
import { Subject, lastValueFrom, of } from 'rxjs';
import { IdempotencyInterceptor } from './idempotency.interceptor';
import { PrismaService } from '../../prisma/prisma.service';
import {
  API_REPLAY_RETENTION_ENV,
  API_REPLAY_WINDOW_ENV,
} from '../api-replay/api-replay-window.config';

/**
 * AZ-047 / IFE-62 attack tests (cloud task C15), guarding INV-CONC-008
 * (PLATFORM_INVARIANTS_SPEC: a replay identity binds every effect-defining
 * input, including principal and scope). One client-chosen
 * Idempotency-Key, guessable by design ("invoice-123"), is sent by a second
 * principal, a second school's admin of the same tenant, and a second tenant.
 * Secure outcome (features/feature-56-api-replay.md:131,160-161,189):
 *  - another tenant gets its own execution, never the first response;
 *  - another principal/school in the same tenant gets a typed conflict that
 *    carries no detail of the first payload, never the first response;
 *  - the same principal + same body replays; + different body is a 409.
 * The store below is an in-memory stand-in for the `idempotency_keys` table
 * (unique primary key on `key`, P2002 on collision).
 */

type Row = { response: unknown; expires_at: Date; tenant_id: string | null };

function inMemoryIdempotencyStore() {
  const rows = new Map<string, Row>();
  const P2002 = Object.assign(new Error('unique'), { code: 'P2002' });
  const same = (a: unknown, b: unknown) =>
    JSON.stringify(a) === JSON.stringify(b);
  const idempotency_keys = {
    create: ({ data }: { data: Row & { key: string } }) => {
      if (rows.has(data.key)) return Promise.reject(P2002);
      rows.set(data.key, {
        response: data.response,
        expires_at: data.expires_at,
        tenant_id: data.tenant_id,
      });
      return Promise.resolve({});
    },
    findFirst: ({ where }: { where: { key: string } }) =>
      Promise.resolve(rows.get(where.key) ?? null),
    update: ({
      where,
      data,
    }: {
      where: { key: string };
      data: Partial<Row>;
    }) => {
      const row = rows.get(where.key);
      if (!row) return Promise.reject(new Error('missing row'));
      rows.set(where.key, { ...row, ...data });
      return Promise.resolve({});
    },
    updateMany: ({
      where,
      data,
    }: {
      where: { key: string; response?: { equals: unknown } };
      data: Partial<Row>;
    }) => {
      const row = rows.get(where.key);
      if (
        !row ||
        (where.response && !same(row.response, where.response.equals))
      )
        return Promise.resolve({ count: 0 });
      rows.set(where.key, { ...row, ...data });
      return Promise.resolve({ count: 1 });
    },
    deleteMany: ({
      where,
    }: {
      where: { key: string; response?: { equals: unknown } };
    }) => {
      const row = rows.get(where.key);
      if (
        !row ||
        (where.response && !same(row.response, where.response.equals))
      )
        return Promise.resolve({ count: 0 });
      rows.delete(where.key);
      return Promise.resolve({ count: 1 });
    },
  };
  return { rows, prisma: { idempotency_keys } };
}

type Caller = {
  tenantId: string;
  sub: string;
  authorizedRoles?: string[];
  organizationIds?: string[];
  authorizedRoleRows?: Array<{ role: string; organization_id: string }>;
};

const TENANT_A = '00000000-0000-4000-8000-00000000000a';
const TENANT_B = '00000000-0000-4000-8000-00000000000b';
const KEY = 'invoice-123';
const PATH = '/api/v1/finance/invoices/inv-1/payments';
const BODY = { amount: '50.00', method: 'cash' };

const schoolAdmin = (
  tenantId: string,
  sub: string,
  school: string,
): Caller => ({
  tenantId,
  sub,
  authorizedRoles: ['school_admin'],
  organizationIds: [school],
  authorizedRoleRows: [{ role: 'school_admin', organization_id: school }],
});

function contextFor(caller: Caller, body: unknown = BODY) {
  const request = {
    method: 'POST',
    path: PATH,
    headers: { 'idempotency-key': KEY },
    user: {
      sub: caller.sub,
      tenant_id: caller.tenantId,
      email: `${caller.sub}@example.test`,
    },
    body,
    query: {},
    params: { id: 'inv-1' },
    authorizedRoles: caller.authorizedRoles,
    organizationScope: {
      tenantWide: false,
      organizationIds: caller.organizationIds ?? [],
    },
    authorizedRoleRows: caller.authorizedRoleRows,
  };
  return new ExecutionContextHost(
    [request, {}, () => undefined],
    class PaymentsController {},
    function recordPayment() {},
  );
}

function handlerReturning(response: unknown) {
  const handle = jest.fn(() => of(response));
  const handler: CallHandler = { handle };
  return { handler, handle };
}

describe('AZ-047 / IFE-62: idempotency key isolation', () => {
  let interceptor: IdempotencyInterceptor;
  let rows: Map<string, Row>;
  const saved = {
    window: process.env[API_REPLAY_WINDOW_ENV],
    retention: process.env[API_REPLAY_RETENTION_ENV],
  };

  beforeEach(async () => {
    process.env[API_REPLAY_WINDOW_ENV] = String(24 * 60 * 60 * 1000);
    process.env[API_REPLAY_RETENTION_ENV] = String(48 * 60 * 60 * 1000);
    const store = inMemoryIdempotencyStore();
    rows = store.rows;
    const moduleRef = await Test.createTestingModule({
      providers: [
        IdempotencyInterceptor,
        { provide: PrismaService, useValue: store.prisma },
      ],
    }).compile();
    interceptor = moduleRef.get(IdempotencyInterceptor);
  });

  afterEach(() => {
    for (const [name, value] of [
      [API_REPLAY_WINDOW_ENV, saved.window],
      [API_REPLAY_RETENTION_ENV, saved.retention],
    ] as const) {
      if (value === undefined) delete process.env[name];
      else process.env[name] = value;
    }
  });

  const run = (caller: Caller, response: unknown, body: unknown = BODY) => {
    const { handler, handle } = handlerReturning(response);
    const result = lastValueFrom(
      interceptor.intercept(contextFor(caller, body), handler),
    );
    return { result, handle };
  };

  const VICTIM = schoolAdmin(TENANT_A, 'victim-admin', 'school-a');
  const VICTIM_RESPONSE = { receiptId: 'rcpt-victim', payer: 'Pupil A' };

  async function victimPays() {
    const first = run(VICTIM, VICTIM_RESPONSE);
    await expect(first.result).resolves.toEqual(VICTIM_RESPONSE);
    expect(first.handle).toHaveBeenCalledTimes(1);
  }

  /** The refusal is typed and carries none of the first caller's payload. */
  async function expectOpaqueConflict(result: Promise<unknown>) {
    const error: unknown = await result.then(
      () => undefined,
      (e: unknown) => e,
    );
    expect(error).toBeInstanceOf(ConflictException);
    const body = error instanceof ConflictException ? error.getResponse() : {};
    expect(body).toMatchObject({
      code: 'IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST',
    });
    expect(JSON.stringify(body)).not.toContain('rcpt-victim');
    expect(JSON.stringify(body)).not.toContain('Pupil A');
  }

  it('AZ-047: another principal of the same tenant never receives the stored response', async () => {
    await victimPays();
    const attacker = run(schoolAdmin(TENANT_A, 'attacker-admin', 'school-a'), {
      receiptId: 'rcpt-attacker',
    });
    await expectOpaqueConflict(attacker.result);
    expect(attacker.handle).not.toHaveBeenCalled();
  });

  it('AZ-047: a school-B admin of the same tenant cannot replay the school-A response', async () => {
    await victimPays();
    const schoolB = run(schoolAdmin(TENANT_A, 'school-b-admin', 'school-b'), {
      receiptId: 'rcpt-school-b',
    });
    await expectOpaqueConflict(schoolB.result);
    expect(schoolB.handle).not.toHaveBeenCalled();
  });

  it('AZ-047: the same subject re-scoped to another school cannot replay the school-A response', async () => {
    await victimPays();
    const rescoped = run(schoolAdmin(TENANT_A, 'victim-admin', 'school-b'), {
      receiptId: 'rcpt-rescoped',
    });
    await expectOpaqueConflict(rescoped.result);
    expect(rescoped.handle).not.toHaveBeenCalled();
  });

  it('AZ-047: another principal cannot take over a key while the first call is still in flight', async () => {
    const victimOutcome = new Subject<unknown>();
    const pendingVictim = lastValueFrom(
      interceptor.intercept(contextFor(VICTIM), {
        handle: () => victimOutcome.asObservable(),
      }),
    );
    // Let the victim's reservation land before the attacker arrives.
    await new Promise((resolve) => setImmediate(resolve));
    expect(rows.size).toBe(1);
    const attacker = run(schoolAdmin(TENANT_A, 'attacker-admin', 'school-a'), {
      receiptId: 'rcpt-attacker',
    });
    await expectOpaqueConflict(attacker.result);
    expect(attacker.handle).not.toHaveBeenCalled();
    victimOutcome.next(VICTIM_RESPONSE);
    victimOutcome.complete();
    await expect(pendingVictim).resolves.toEqual(VICTIM_RESPONSE);
  });

  it('AZ-047: another tenant with an identical principal shape gets its own execution', async () => {
    await victimPays();
    const otherTenant = run(schoolAdmin(TENANT_B, 'victim-admin', 'school-a'), {
      receiptId: 'rcpt-tenant-b',
    });
    await expect(otherTenant.result).resolves.toEqual({
      receiptId: 'rcpt-tenant-b',
    });
    expect(otherTenant.handle).toHaveBeenCalledTimes(1);
    const tenants = [...rows.values()].map((row) => row.tenant_id).sort();
    expect(tenants).toEqual([TENANT_A, TENANT_B]);
  });

  it('AZ-047: the same principal and body replays without re-executing', async () => {
    await victimPays();
    const retry = run(VICTIM, { receiptId: 'rcpt-duplicate' }, { ...BODY });
    await expect(retry.result).resolves.toEqual(VICTIM_RESPONSE);
    expect(retry.handle).not.toHaveBeenCalled();
  });

  it('AZ-047: the same principal with a different body is a 409 conflict', async () => {
    await victimPays();
    const changed = run(
      VICTIM,
      { receiptId: 'rcpt-changed' },
      { ...BODY, amount: '5000.00' },
    );
    await expectOpaqueConflict(changed.result);
    expect(changed.handle).not.toHaveBeenCalled();
  });
});
