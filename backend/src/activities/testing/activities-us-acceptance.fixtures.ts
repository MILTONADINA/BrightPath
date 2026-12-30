import { Test, TestingModule } from '@nestjs/testing';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { ACTIVITY_FACTS_PORT } from '../activities-facts.port';
import type {
  ConsentFact,
  ConsentPurpose,
  CustodyFact,
  LeafScope,
} from '../activities-facts.port';
import type {
  ConsentState,
  ScanState,
} from '../graph-activities-policy-helper';
import { ActivitiesRecordsService } from '../activities-records.service';
import { ActivitiesEventsService } from '../activities-events.service';
import { ActivitiesResultsService } from '../activities-results.service';
import { ActivitiesResultCorrectionService } from '../activities-result-correction.service';
import { ActivitiesRecognitionService } from '../activities-recognition.service';
import { ActivitiesMediaService } from '../activities-media.service';
import { DomainException } from '../../common/errors/domain.exception';
import {
  ACTIVITY_ID,
  CONSENT_REF,
  GRANTED_AUDIENCE,
  SCOPE,
} from './activities-behaviour.fixtures';

/**
 * US-03.1..US-03.6 acceptance fixtures. A small in-memory store stands in for
 * Prisma so each acceptance spec drives the real FR services end to end and then
 * inspects every row that exists, instead of asserting on individual mock calls.
 * Synthetic ids only; no I/O. Unique keys mirror backend/prisma/schema.prisma.
 */

export type Row = Record<string, unknown>;
type Where = Record<string, unknown>;

/** Unique keys from schema.prisma for the BP-ACTIVITY record models. */
const UNIQUE_KEYS: Record<string, string[][]> = {
  activity_event_versions: [
    ['event_id', 'version'],
    ['tenant_id', 'intent_id'],
  ],
  activity_participation_records: [
    ['tenant_id', 'organization_id', 'activity_id', 'learner_id', 'period_id'],
    ['tenant_id', 'intent_id'],
    ['tenant_id', 'withdraw_intent_id'],
  ],
  activity_result_versions: [
    ['result_id', 'version'],
    ['tenant_id', 'intent_id'],
  ],
  activity_recognitions: [
    ['tenant_id', 'intent_id'],
    ['tenant_id', 'withdraw_intent_id'],
  ],
  activity_media_publications: [
    ['tenant_id', 'intent_id'],
    ['tenant_id', 'withdraw_intent_id'],
  ],
};

/** Models a BP-ACTIVITY schedule, result or publication operation may never write. */
export const FOREIGN_AUTHORITY_MODELS = [
  'parental_consents',
  'student_guardians',
  'students',
  'notifications',
  'notification_deliveries',
  'messages',
  'transport_assignments',
  'transport_routes',
  'student_transport',
  'files',
  'media_objects',
] as const;

const NOT_MODELS = new Set(['then', 'constructor', 'inspect', 'prototype']);

function same(a: unknown, b: unknown): boolean {
  if (a instanceof Date && b instanceof Date)
    return a.getTime() === b.getTime();
  return a === b;
}

function matches(row: Row, where: Where | undefined): boolean {
  if (!where) return true;
  return Object.entries(where).every(([key, expected]) => {
    if (
      expected !== null &&
      typeof expected === 'object' &&
      !(expected instanceof Date)
    ) {
      const op = expected as { not?: unknown; in?: unknown[] };
      if ('not' in op) return !same(row[key], op.not);
      if (Array.isArray(op.in)) return op.in.some((v) => same(row[key], v));
      throw new Error(`in-memory store: unsupported filter on ${key}`);
    }
    return same(row[key] ?? null, expected);
  });
}

function pick(row: Row, select: Record<string, boolean> | undefined): Row {
  if (!select) return { ...row };
  const out: Row = {};
  for (const [key, on] of Object.entries(select)) if (on) out[key] = row[key];
  return out;
}

function uniqueViolation(): Prisma.PrismaClientKnownRequestError {
  return new Prisma.PrismaClientKnownRequestError('Unique constraint failed', {
    code: 'P2002',
    clientVersion: 'test',
  });
}

export interface WriteEntry {
  model: string;
  op: 'create' | 'update' | 'updateMany' | 'delete' | 'deleteMany' | 'upsert';
}

/**
 * In-memory Prisma stand-in. Transactions are serialized and roll back their own
 * writes on throw. Every model the services touch (read or write) is recorded so
 * a spec can prove an operation never reached another feature's authority.
 */
export function inMemoryActivityStore(seed: Record<string, Row[]> = {}) {
  const tables = new Map<string, Row[]>();
  const accessed = new Set<string>();
  const writes: WriteEntry[] = [];
  let sequence = 0;
  let chain: Promise<unknown> = Promise.resolve();

  const table = (model: string): Row[] => {
    let rows = tables.get(model);
    if (!rows) {
      rows = [];
      tables.set(model, rows);
    }
    return rows;
  };
  for (const [model, rows] of Object.entries(seed)) {
    table(model).push(...rows.map((row) => ({ ...row })));
  }

  type Undo = Array<() => void> | null;

  const log = (undo: Undo, model: string, op: WriteEntry['op']) => {
    const entry: WriteEntry = { model, op };
    writes.push(entry);
    undo?.push(() => {
      const at = writes.indexOf(entry);
      if (at >= 0) writes.splice(at, 1);
    });
  };

  const assertUnique = (model: string, candidate: Row, self?: Row) => {
    for (const keys of UNIQUE_KEYS[model] ?? []) {
      if (keys.some((k) => candidate[k] === null || candidate[k] === undefined))
        continue;
      const clash = table(model).some(
        (row) => row !== self && keys.every((k) => same(row[k], candidate[k])),
      );
      if (clash) throw uniqueViolation();
    }
  };

  const ordered = (model: string, args: { where?: Where; orderBy?: Row }) => {
    const rows = table(model).filter((row) => matches(row, args.where));
    const order = args.orderBy ? Object.entries(args.orderBy)[0] : undefined;
    if (order) {
      const [key, dir] = order;
      rows.sort((a, b) => {
        const av = a[key] as number;
        const bv = b[key] as number;
        return dir === 'desc' ? bv - av : av - bv;
      });
    }
    return rows;
  };

  const delegateFor = (model: string, undo: Undo) => ({
    findFirst: jest.fn(
      (
        args: {
          where?: Where;
          orderBy?: Row;
          select?: Record<string, boolean>;
        } = {},
      ) => {
        const row = ordered(model, args)[0];
        return Promise.resolve(row ? pick(row, args.select) : null);
      },
    ),
    findMany: jest.fn(
      (
        args: {
          where?: Where;
          orderBy?: Row;
          select?: Record<string, boolean>;
          take?: number;
        } = {},
      ) => {
        const rows = ordered(model, args).slice(0, args.take ?? 100);
        return Promise.resolve(rows.map((row) => pick(row, args.select)));
      },
    ),
    count: jest.fn((args: { where?: Where } = {}) =>
      Promise.resolve(ordered(model, args).length),
    ),
    create: jest.fn((args: { data: Row }) => {
      sequence += 1;
      const now = new Date();
      const row: Row = {
        id: `${model}-${sequence}`,
        created_at: now,
        updated_at: now,
        ...args.data,
      };
      // A uniqueness refusal inside the executor rejects the returned promise.
      return new Promise<Row>((resolve) => {
        assertUnique(model, row);
        table(model).push(row);
        undo?.push(() => {
          const rows = table(model);
          rows.splice(rows.indexOf(row), 1);
        });
        log(undo, model, 'create');
        resolve({ ...row });
      });
    }),
    updateMany: jest.fn(
      (args: { where?: Where; data: Row }) =>
        new Promise<{ count: number }>((resolve) => {
          const hits = table(model).filter((row) => matches(row, args.where));
          for (const row of hits) {
            const before = { ...row };
            Object.assign(row, args.data);
            try {
              assertUnique(model, row, row);
            } catch (error) {
              Object.assign(row, before);
              throw error;
            }
            undo?.push(() => {
              for (const key of Object.keys(row)) delete row[key];
              Object.assign(row, before);
            });
          }
          if (hits.length > 0) log(undo, model, 'updateMany');
          resolve({ count: hits.length });
        }),
    ),
    update: jest.fn(() =>
      Promise.reject(
        new Error(
          `in-memory store: ${model}.update not used by BP-ACTIVITY services`,
        ),
      ),
    ),
    upsert: jest.fn(() =>
      Promise.reject(
        new Error(
          `in-memory store: ${model}.upsert not used by BP-ACTIVITY services`,
        ),
      ),
    ),
    delete: jest.fn(() =>
      Promise.reject(
        new Error(
          `in-memory store: ${model}.delete is forbidden for activity records`,
        ),
      ),
    ),
    deleteMany: jest.fn(() =>
      Promise.reject(
        new Error(
          `in-memory store: ${model}.deleteMany is forbidden for activity records`,
        ),
      ),
    ),
  });

  /** A client view; a transaction view carries its own undo list. */
  const makeClient = (undo: Undo): Record<string, unknown> => {
    const delegates = new Map<string, ReturnType<typeof delegateFor>>();
    return new Proxy(
      {},
      {
        get(_target, property) {
          if (typeof property !== 'string') return undefined;
          if (property === '$transaction') return transaction;
          // Prisma model delegates are snake_case; anything else (then,
          // constructor, Nest lifecycle hooks, jest matchers) is not a model.
          if (!/^[a-z][a-z0-9_]*$/.test(property) || NOT_MODELS.has(property))
            return undefined;
          accessed.add(property);
          let delegate = delegates.get(property);
          if (!delegate) {
            delegate = delegateFor(property, undo);
            delegates.set(property, delegate);
          }
          return delegate;
        },
      },
    );
  };

  /** Serialized transactions; a throw rolls back only this transaction's writes. */
  function transaction(fn: (tx: unknown) => Promise<unknown>) {
    const run = chain.then(async () => {
      const undo: Array<() => void> = [];
      try {
        return await fn(makeClient(undo));
      } catch (error) {
        for (const step of undo.reverse()) step();
        throw error;
      }
    });
    chain = run.catch(() => undefined);
    return run;
  }

  const root = makeClient(null);

  return {
    /** Pass as the PrismaService provider value. */
    prisma: root,
    /** Copies of every row of one model, in insertion order. */
    rows: (model: string): Row[] => table(model).map((row) => ({ ...row })),
    /** Models any service read or wrote. */
    accessed,
    /** Committed writes (rolled-back writes are removed). */
    writes,
    /** Distinct models that received a committed write. */
    writtenModels: () => [...new Set(writes.map((w) => w.model))].sort(),
    /** Deep-enough snapshot for "unchanged" assertions. */
    snapshot: (model: string) =>
      JSON.parse(JSON.stringify(table(model))) as Row[],
  };
}

export type ActivityStore = ReturnType<typeof inMemoryActivityStore>;

/** Store seeded with one activity in SCOPE's leaf and one in a sibling leaf. */
export function seededStore() {
  return inMemoryActivityStore({
    extra_curricular_activities: [
      {
        id: ACTIVITY_ID,
        tenant_id: SCOPE.tenantId,
        organization_id: SCOPE.organizationId,
      },
    ],
  });
}

/**
 * Programmable consent, custody, eligibility, scan and corrector facts. Each read
 * answers the value current at the moment of the call (nothing is cached), so a
 * spec can revoke consent between a review and a publication.
 */
export function programmableFacts() {
  const consent = new Map<string, ConsentState>();
  const audience = new Map<string, string | null>();
  const custody = new Map<string, 'RESOLVED' | 'UNRESOLVED'>();
  const eligible = new Map<string, boolean>();
  const scan = new Map<string, ScanState>();
  let corrector: string | null = null;
  const key = (learnerId: string, purpose: ConsentPurpose) =>
    `${learnerId}:${purpose}`;
  const checkedAt = new Date('2026-11-10T08:00:00Z');

  const port = {
    learnerExistsInLeaf: jest.fn((scope: LeafScope) =>
      Promise.resolve(
        scope.tenantId === SCOPE.tenantId &&
          scope.organizationId === SCOPE.organizationId,
      ),
    ),
    learnerEligibleInLeaf: jest.fn((_scope: LeafScope, learnerId: string) =>
      Promise.resolve(eligible.get(learnerId) ?? true),
    ),
    readConsent: jest.fn(
      (
        _scope: LeafScope,
        learnerId: string,
        purpose: ConsentPurpose,
      ): Promise<ConsentFact> => {
        const state = consent.get(key(learnerId, purpose)) ?? 'GRANTED';
        const granted = audience.has(key(learnerId, purpose))
          ? (audience.get(key(learnerId, purpose)) ?? null)
          : GRANTED_AUDIENCE;
        return Promise.resolve({
          state,
          consentRef: state === 'MISSING' ? null : `${CONSENT_REF}:${purpose}`,
          checkedAt,
          grantedAudience: state === 'MISSING' ? null : granted,
        });
      },
    ),
    readCustody: jest.fn(
      (_scope: LeafScope, learnerId: string): Promise<CustodyFact> => {
        const state = custody.get(learnerId) ?? 'RESOLVED';
        return Promise.resolve({
          state,
          custodyRef: state === 'RESOLVED' ? 'custody-ref-1' : null,
          checkedAt,
        });
      },
    ),
    readMediaScan: jest.fn((_scope: LeafScope, mediaObjectId: string) =>
      Promise.resolve(scan.get(mediaObjectId) ?? 'USABLE'),
    ),
    readConfiguredCorrector: jest.fn(() => Promise.resolve(corrector)),
  };

  return {
    port,
    setConsent(
      learnerId: string,
      purpose: ConsentPurpose,
      state: ConsentState,
      grantedAudience?: string | null,
    ) {
      consent.set(key(learnerId, purpose), state);
      if (grantedAudience !== undefined)
        audience.set(key(learnerId, purpose), grantedAudience);
    },
    setCustody(learnerId: string, state: 'RESOLVED' | 'UNRESOLVED') {
      custody.set(learnerId, state);
    },
    setEligible(learnerId: string, value: boolean) {
      eligible.set(learnerId, value);
    },
    setScan(mediaObjectId: string, state: ScanState) {
      scan.set(mediaObjectId, state);
    },
    setCorrector(actorUserId: string | null) {
      corrector = actorUserId;
    },
  };
}

export type ProgrammableFacts = ReturnType<typeof programmableFacts>;

/** Every BP-ACTIVITY FR service wired to one store and one facts source. */
export async function buildActivityServices(
  store: ActivityStore,
  facts: ProgrammableFacts,
) {
  const module: TestingModule = await Test.createTestingModule({
    providers: [
      ActivitiesRecordsService,
      ActivitiesEventsService,
      ActivitiesResultsService,
      ActivitiesResultCorrectionService,
      ActivitiesRecognitionService,
      ActivitiesMediaService,
      { provide: PrismaService, useValue: store.prisma },
      { provide: ACTIVITY_FACTS_PORT, useValue: facts.port },
    ],
  }).compile();
  return {
    records: module.get(ActivitiesRecordsService),
    events: module.get(ActivitiesEventsService),
    results: module.get(ActivitiesResultsService),
    corrections: module.get(ActivitiesResultCorrectionService),
    recognition: module.get(ActivitiesRecognitionService),
    media: module.get(ActivitiesMediaService),
  };
}

/** The typed code of a rejected DomainException; fails the test on success. */
export async function domainCodeOf(promise: Promise<unknown>): Promise<string> {
  try {
    await promise;
  } catch (error) {
    if (error instanceof DomainException) return error.code;
    throw error;
  }
  throw new Error('expected a DomainException rejection');
}

/** Keys that would be a merit, ability or conduct label on any activity row. */
export const JUDGMENT_KEY =
  /merit|ability|conduct|engagement|behaviou?r|rating|rank|label/i;

/** Learner identity or image material that a public projection must never carry. */
export const IDENTITY_KEY = /learner|student|name|photo|image|avatar/i;
