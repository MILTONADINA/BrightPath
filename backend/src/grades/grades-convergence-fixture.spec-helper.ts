/**
 * Shared predicate-faithful fixture for the grades convergence specs.
 *
 * The fake Prisma client applies the caller's real `where` (AND, OR, in, not,
 * null, nested relation objects), so a missing tenant_id or school predicate
 * changes which rows match. A test that cannot evaluate its fixture throws
 * instead of passing, so a fixture gap cannot read as a green result.
 */
import { HttpException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';

export type Row = Record<string, unknown>;
export type Where = Record<string, unknown>;
export type Seed = Record<string, Row[]>;
export type Hooks = { afterFindFirst?: (table: string, row: Row) => void };
export type Outcome<T> = { ok: T } | { err: unknown };

export const T1 = 't1';
export const T2 = 't2';

// ─── predicate-faithful fake ───────────────────────────────────────────────

const isObj = (v: unknown): v is Row =>
  typeof v === 'object' &&
  v !== null &&
  !(v instanceof Date) &&
  !Array.isArray(v);

function operatorMatches(value: unknown, cond: Row): boolean {
  if ('in' in cond) {
    if (!Array.isArray(cond.in) || !cond.in.includes(value)) return false;
  }
  if ('not' in cond) {
    if (cond.not === null ? value == null : value === cond.not) return false;
  }
  return true;
}

export function matches(row: Row | null, where: Where | undefined): boolean {
  if (where === undefined) return true;
  if (row === null) return false;
  for (const [key, cond] of Object.entries(where)) {
    if (cond === undefined) continue;
    if (key === 'AND') {
      if (!(cond as Where[]).every((w) => matches(row, w))) return false;
      continue;
    }
    if (key === 'OR') {
      if (!(cond as Where[]).some((w) => matches(row, w))) return false;
      continue;
    }
    if (key === 'NOT') throw new Error('fixture: unsupported NOT');
    const value = row[key];
    if (cond === null) {
      if (value !== null && value !== undefined) return false;
      continue;
    }
    if (isObj(cond)) {
      const keys = Object.keys(cond);
      if (keys.length === 0) continue;
      if (keys.every((k) => k === 'in' || k === 'not')) {
        if (!operatorMatches(value, cond)) return false;
        continue;
      }
      if (value === undefined) {
        throw new Error(`fixture row lacks relation "${key}"`);
      }
      if (!matches(isObj(value) ? value : null, cond)) return false;
      continue;
    }
    if (value !== cond) return false;
  }
  return true;
}

const avgOf = (rows: Row[]): number | null => {
  const xs = rows.map((r) => Number(r.percentage)).filter(Number.isFinite);
  return xs.length ? xs.reduce((s, x) => s + x, 0) / xs.length : null;
};

// Settles like an async Prisma call: a thrown fixture error becomes a rejection.
const settled = <T>(fn: () => T): Promise<T> =>
  new Promise<T>((resolve) => resolve(fn()));

export function makeDb(seed: Seed, hooks: Hooks = {}) {
  const tables: Record<string, Row[]> = { ...seed };
  let seq = 0;
  const rowsOf = (name: string): Row[] => (tables[name] ??= []);
  const pick = (name: string, where?: Where): Row[] =>
    rowsOf(name).filter((r) => matches(r, where));
  const applyData = (row: Row, data: Row): void => {
    for (const [k, v] of Object.entries(data)) if (v !== undefined) row[k] = v;
  };

  const model = (name: string) => ({
    findFirst: (args: { where?: Where } = {}) =>
      settled(() => {
        const hit = pick(name, args.where)[0] ?? null;
        if (hit) hooks.afterFindFirst?.(name, hit);
        return hit;
      }),
    findUnique: (args: { where: Where }) =>
      settled(() => rowsOf(name).find((r) => matches(r, args.where)) ?? null),
    findMany: (args: { where?: Where; take?: number } = {}) =>
      settled(() => {
        const hits = pick(name, args.where);
        return args.take === undefined ? hits : hits.slice(0, args.take);
      }),
    count: (args: { where?: Where } = {}) =>
      settled(() => pick(name, args.where).length),
    updateMany: (args: { where?: Where; data: Row }) =>
      settled(() => {
        const hits = pick(name, args.where);
        hits.forEach((r) => applyData(r, args.data));
        return { count: hits.length };
      }),
    update: (args: { where: Where; data: Row }) =>
      settled(() => {
        const hit = pick(name, args.where)[0];
        if (!hit) {
          throw new Error(
            `fixture: no ${name} row matches ${JSON.stringify(args.where)}`,
          );
        }
        applyData(hit, args.data);
        return hit;
      }),
    create: (args: { data: Row }) =>
      settled(() => {
        const row: Row = { id: `${name}-${++seq}`, ...args.data };
        rowsOf(name).push(row);
        return row;
      }),
    // Prisma compound-unique upsert: matches on the unique key fields only.
    upsert: (args: { where: Record<string, Row>; create: Row; update: Row }) =>
      settled(() => {
        const key = Object.values(args.where)[0];
        const hit = rowsOf(name).find((r) =>
          Object.entries(key).every(([k, v]) => r[k] === v),
        );
        if (hit) {
          applyData(hit, args.update);
          return hit;
        }
        const row: Row = { id: `${name}-${++seq}`, ...args.create };
        rowsOf(name).push(row);
        return row;
      }),
    groupBy: (args: { by: string[]; where?: Where }) =>
      settled(() => {
        const groups = new Map<string, Row[]>();
        for (const r of pick(name, args.where)) {
          const k = JSON.stringify(args.by.map((f) => r[f]));
          groups.set(k, [...(groups.get(k) ?? []), r]);
        }
        return [...groups.values()].map((rs) => ({
          ...Object.fromEntries(args.by.map((f) => [f, rs[0][f]])),
          _count: { _all: rs.length },
          _avg: { percentage: avgOf(rs) },
        }));
      }),
    aggregate: (args: { where?: Where }) =>
      settled(() => ({
        _avg: { percentage: avgOf(pick(name, args.where)) },
      })),
  });

  const transaction = async (arg: unknown): Promise<unknown> =>
    typeof arg === 'function'
      ? (arg as (c: unknown) => Promise<unknown>)(client)
      : Promise.all(arg as Promise<unknown>[]);

  const client: unknown = new Proxy(
    {},
    {
      get: (_t, prop) => {
        if (typeof prop !== 'string' || prop === 'then') return undefined;
        if (prop === '$transaction') return transaction;
        return model(prop);
      },
    },
  );

  return {
    prisma: client as PrismaService,
    tx: client as Prisma.TransactionClient,
    tables,
  };
}

export const settle = <T>(p: Promise<T>): Promise<Outcome<T>> =>
  p.then(
    (ok) => ({ ok }),
    (err: unknown) => ({ err }),
  );

export function expectRefused(outcome: Outcome<unknown>): void {
  if (!('err' in outcome)) {
    throw new Error(
      `expected a refusal, got resolved value ${JSON.stringify(outcome.ok)}`,
    );
  }
  expect(outcome.err).toBeInstanceOf(HttpException);
}

export function expectNoCrossSchoolData(
  outcome: Outcome<unknown>,
  empty: unknown,
): void {
  if ('err' in outcome) {
    expect(outcome.err).toBeInstanceOf(HttpException);
    return;
  }
  expect(outcome.ok).toEqual(empty);
}

export const grade = (over: Row = {}): Row => ({
  id: 'g1',
  tenant_id: T1,
  student_id: 's1',
  subject_id: 'subj-a',
  assessment_id: 'as1',
  term_id: 'term1',
  class_section_id: 'c1',
  marks_obtained: 40,
  max_marks: 100,
  percentage: 40,
  letter_grade: 'D',
  points: 1,
  verified_at: null,
  verified_by: null,
  deleted_at: null,
  withdrawn_at: null,
  entered_by: 'u0',
  assessments: { deleted_at: null, weight: 1, name: 'Test', type: 'test' },
  students: {
    deleted_at: null,
    organization_id: 'o-a',
    first_name: 'A',
    last_name: 'B',
  },
  ...over,
});

// ─── cross-school seed ─────────────────────────────────────────────────────

export const schoolSeed = (callerOrg: string, studentOrg: string): Seed => ({
  profiles: [{ id: 'u1', tenant_id: T1 }],
  user_roles: [
    {
      user_id: 'u1',
      tenant_id: T1,
      role: 'teacher',
      organization_id: callerOrg,
    },
  ],
  students: [
    { id: 's1', tenant_id: T1, organization_id: studentOrg, deleted_at: null },
  ],
  grades: [
    grade({
      id: 'g-s1',
      student_id: 's1',
      subject_id: 'math',
      percentage: 80,
      marks_obtained: 80,
      students: { deleted_at: null, organization_id: studentOrg },
    }),
  ],
});
