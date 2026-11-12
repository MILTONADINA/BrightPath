/**
 * Test-only wiring for the BPB-API-REPLAY sync anchors (feature 56): a
 * PostgreSQL stand-in for the intent primitive and the security_rounds table
 * (committed rows, a per-key insert lock that makes a racing insert wait for
 * the holder as a unique index does, all-or-nothing commit, process death or a
 * timeout after commit), and the real SyncController + SyncUpsertService driven
 * through the real ApiReplayDispatchInterceptor. Each "instance" is a separate
 * controller/interceptor pair sharing only the database, as two serverless
 * instances do.
 */
import type { CallHandler, ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { Prisma } from '@prisma/client';
import { defer, from, lastValueFrom } from 'rxjs';
import { ApiReplayDispatchInterceptor } from '../common/api-replay/api-replay-dispatch.interceptor';
import type { ApiReplayRequest } from '../common/api-replay/api-replay-dispatch.helper';
import { apiReplayStorageKey } from '../common/api-replay/api-replay-intent-transaction.helper';
import { SyncController } from './sync.controller';
import { SyncUpsertService } from './sync-upsert.service';

export const TENANT = '11111111-1111-4111-8111-111111111111';
export const ACTOR = '55555555-5555-4555-8555-555555555555';
export const INTENT = '33333333-3333-4333-8333-333333333333';
export const ROUND_ID = '44444444-4444-4444-8444-444444444444';
export const KEY = 'sync-key-0001';
export const admittedWindow = {
  maxReplayWindowMs: 86_400_000,
  retentionMs: 172_800_000,
};

type KeyRow = Record<string, unknown> & { key: string; tenant_id: string };
type Round = Record<string, unknown> & {
  id: string;
  tenant_id: string;
  updated_at: Date;
};

function uniqueViolation(target: string[]) {
  return new Prisma.PrismaClientKnownRequestError('unique', {
    code: 'P2002',
    clientVersion: 'test',
    meta: { target },
  });
}

export class SyncReplayFakeDb {
  readonly keys = new Map<string, KeyRow>();
  readonly rounds = new Map<string, Round>();
  /** Committed security_rounds inserts (the business effect count). */
  roundCreates = 0;
  /** Process death after commit and before the response. */
  killAfterCommit = false;
  /** A timeout after commit: the effect exists, the caller never saw it. */
  timeoutAfterCommit = false;
  private readonly inflight = new Map<string, Promise<void>>();
  private clock = Date.parse('2026-11-01T08:00:00.000Z');

  readonly idempotency_keys = {
    findFirst: async (args: { where: { key: string; tenant_id: string } }) => {
      const r = this.keys.get(args.where.key);
      return r && r.tenant_id === args.where.tenant_id ? r : null;
    },
  };

  /** Permitted cleanup (FR-008): the identity is reaped, the business row stays. */
  reapIdentity(tenantId: string, key: string): void {
    this.keys.delete(apiReplayStorageKey(tenantId, key));
  }

  async $transaction<T>(fn: (tx: never) => Promise<T>): Promise<T> {
    const stagedKeys = new Map<string, KeyRow>();
    const stagedRounds = new Map<string, Round>();
    const held: Array<() => void> = [];
    const read = (id: string, tenantId: string): Round | null => {
      const r = stagedRounds.get(id) ?? this.rounds.get(id);
      return r && r.tenant_id === tenantId ? r : null;
    };
    const tx = {
      idempotency_keys: {
        create: async ({ data }: { data: KeyRow }) => {
          const prior = this.inflight.get(data.key);
          if (prior) await prior;
          if (this.keys.has(data.key)) throw uniqueViolation(['key']);
          let release!: () => void;
          this.inflight.set(data.key, new Promise<void>((r) => (release = r)));
          held.push(() => {
            this.inflight.delete(data.key);
            release();
          });
          stagedKeys.set(data.key, { ...data, response: null });
        },
        update: async (args: { where: { key: string }; data: KeyRow }) => {
          const prior = stagedKeys.get(args.where.key) as KeyRow;
          stagedKeys.set(args.where.key, { ...prior, ...args.data });
        },
      },
      security_rounds: {
        findFirst: async (args: { where: { id: string; tenant_id: string } }) =>
          read(args.where.id, args.where.tenant_id),
        create: async ({ data }: { data: Round }) => {
          if (stagedRounds.has(data.id) || this.rounds.has(data.id)) {
            throw uniqueViolation(['id']);
          }
          this.clock += 1000;
          const row: Round = { ...data, updated_at: new Date(this.clock) };
          stagedRounds.set(row.id, row);
          return row;
        },
        updateManyAndReturn: async () => [],
      },
    };
    try {
      const out = await fn(tx as never);
      stagedKeys.forEach((v, k) => this.keys.set(k, v));
      stagedRounds.forEach((v, k) => {
        this.rounds.set(k, v);
        this.roundCreates += 1;
      });
      if (this.killAfterCommit) {
        this.killAfterCommit = false;
        throw new Error('process killed after commit');
      }
      if (this.timeoutAfterCommit) {
        this.timeoutAfterCommit = false;
        throw Object.assign(new Error('socket hang up'), {
          name: 'TimeoutError',
        });
      }
      return out;
    } finally {
      held.forEach((r) => r());
    }
  }
}

export interface SyncPushOverrides {
  table?: string;
  key?: string;
  intentId?: string;
  body?: Record<string, unknown>;
  roles?: string[];
}

/** A security-round push as the generated client sends it. */
export function syncPushRequest(o: SyncPushOverrides = {}): ApiReplayRequest {
  const table = o.table ?? 'security_rounds';
  return {
    method: 'POST',
    path: `/api/v1/sync/${table}`,
    headers: { 'idempotency-key': o.key ?? KEY },
    body: {
      intent_id: o.intentId ?? INTENT,
      id: ROUND_ID,
      checkpoint: 'Main gate',
      status: 'clear',
      ...(o.body ?? {}),
    },
    query: {},
    params: { table },
    user: { sub: ACTOR, tenant_id: TENANT },
    tenantId: TENANT,
    userRoles: o.roles ?? ['security'],
    organizationScope: { tenantWide: true, organizationIds: [] },
  } as unknown as ApiReplayRequest;
}

export interface SyncInstance {
  readonly controller: SyncController;
  readonly interceptor: ApiReplayDispatchInterceptor;
  readonly audit: { log: jest.Mock };
  readonly handlerCalls: { count: number };
}

/** One serverless instance: its own controller and dispatch, the shared DB. */
export function syncInstance(
  db: SyncReplayFakeDb,
  config: object = admittedWindow,
): SyncInstance {
  const audit = { log: jest.fn() };
  const controller = new SyncController(
    new SyncUpsertService(db as never, audit as never),
  );
  const interceptor = new ApiReplayDispatchInterceptor(
    db as never,
    new Reflector(),
    config as never,
  );
  return { controller, interceptor, audit, handlerCalls: { count: 0 } };
}

function syncContext(req: ApiReplayRequest) {
  const response = { setHeader: jest.fn() };
  const context = {
    getType: () => 'http',
    getHandler: () => SyncController.prototype.syncTable,
    getClass: () => SyncController,
    switchToHttp: () => ({
      getRequest: () => req,
      getResponse: () => response,
    }),
  } as unknown as ExecutionContext;
  return { context, response };
}

/** POST /sync/:table through the dispatch interceptor of one instance. */
export async function pushThrough(
  instance: SyncInstance,
  req: ApiReplayRequest,
): Promise<{ body: unknown; replayHeader: boolean }> {
  const { context, response } = syncContext(req);
  const next: CallHandler = {
    handle: () =>
      defer(() => {
        instance.handlerCalls.count += 1;
        const params = req.params as Record<string, string>;
        return from(
          instance.controller.syncTable(
            req as never,
            params.table,
            req.body as never,
          ),
        );
      }),
  };
  const body = await lastValueFrom(
    instance.interceptor.intercept(context, next),
  );
  const replayHeader = response.setHeader.mock.calls.some(
    ([name, value]: unknown[]) =>
      name === 'Idempotent-Replay' && value === 'true',
  );
  return { body, replayHeader };
}

/** The DomainException code of a rejected push (or the resolved marker). */
export async function codeOf(p: Promise<unknown>): Promise<string> {
  return p.then(
    () => 'RESOLVED',
    (e: unknown) => (e as { code?: string }).code ?? String(e),
  );
}
