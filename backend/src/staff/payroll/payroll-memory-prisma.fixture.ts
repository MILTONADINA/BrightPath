import { Prisma } from '@prisma/client';
import { randomUUID } from 'crypto';

/**
 * Spec-only in-memory stand-in for the Prisma delegates the payroll store uses
 * (create, createMany, findFirst, findMany, updateMany, $transaction). It
 * enforces the migration's unique keys with P2002, the append-only triggers
 * (any update of a fact table raises) and the payroll_runs guard (revision +1,
 * frozen columns immutable), and rolls a failed transaction back. Production
 * wires the real PrismaService; this file is never imported by app code.
 */
type Row = Record<string, any>;

interface ModelSpec {
  uniques: Array<{ name: string; keys: string[] }>;
  generatedId?: boolean;
  seq?: boolean;
  defaults?: Row;
  mutable?: string[];
}

const PAYROLL_MODELS: Record<string, ModelSpec> = {
  payroll_provider_evidence: {
    uniques: [
      {
        name: 'payroll_provider_evidence_pkey',
        keys: ['tenant_id', 'school_id', 'run_id', 'evidence_id'],
      },
    ],
  },
  payroll_rule_sets: {
    generatedId: true,
    uniques: [
      {
        name: 'payroll_rule_sets_school_version_key',
        keys: ['tenant_id', 'organization_id', 'country_code', 'version'],
      },
    ],
  },
  payroll_pay_terms: {
    generatedId: true,
    uniques: [{ name: 'payroll_pay_terms_pkey', keys: ['id'] }],
  },
  payroll_runs: {
    seq: true,
    defaults: { revision: 0 },
    mutable: ['status', 'revision', 'initiation_intent_id', 'updated_at'],
    uniques: [
      { name: 'payroll_runs_pkey', keys: ['id'] },
      {
        name: 'payroll_runs_period_version_key',
        keys: [
          'tenant_id',
          'organization_id',
          'period_start',
          'period_end',
          'version',
        ],
      },
      {
        name: 'payroll_runs_one_successor_key',
        keys: ['tenant_id', 'organization_id', 'parent_run_id'],
      },
      {
        name: 'payroll_runs_initiation_intent_key',
        keys: ['tenant_id', 'initiation_intent_id'],
      },
    ],
  },
  payroll_payee_accounts: { generatedId: true, uniques: [] },
  staff: { uniques: [{ name: 'staff_pkey', keys: ['id'] }] },
  payroll_cohort_members: {
    uniques: [
      {
        name: 'payroll_cohort_members_pkey',
        keys: ['tenant_id', 'organization_id', 'run_id', 'employee_id'],
      },
    ],
  },
  payroll_cohort_inputs: {
    uniques: [
      {
        name: 'payroll_cohort_inputs_pkey',
        keys: [
          'tenant_id',
          'organization_id',
          'run_id',
          'employee_id',
          'ordinal',
        ],
      },
    ],
  },
  payroll_calculations: {
    generatedId: true,
    uniques: [
      {
        name: 'payroll_calculations_version_key',
        keys: ['tenant_id', 'organization_id', 'run_id', 'version'],
      },
      {
        name: 'payroll_calculations_digest_key',
        keys: ['tenant_id', 'organization_id', 'run_id', 'content_digest'],
      },
    ],
  },
  payroll_lines: {
    uniques: [
      {
        name: 'payroll_lines_pkey',
        keys: ['tenant_id', 'organization_id', 'calculation_id', 'ordinal'],
      },
    ],
  },
  payroll_approvals: {
    generatedId: true,
    uniques: [
      {
        name: 'payroll_approvals_binding_key',
        keys: ['tenant_id', 'run_id', 'calculation_digest', 'approver_id'],
      },
    ],
  },
  payroll_approval_invalidations: {
    uniques: [
      {
        name: 'payroll_approval_invalidations_pkey',
        keys: ['tenant_id', 'organization_id', 'approval_id'],
      },
    ],
  },
  payroll_exports: {
    uniques: [
      { name: 'payroll_exports_pkey', keys: ['id'] },
      { name: 'payroll_exports_intent_key', keys: ['tenant_id', 'intent_id'] },
    ],
  },
  payroll_payslips: {
    seq: true,
    uniques: [
      { name: 'payroll_payslips_pkey', keys: ['id'] },
      {
        name: 'payroll_payslips_issue_key',
        keys: ['tenant_id', 'run_id', 'employee_id', 'calculation_digest'],
      },
    ],
  },
  payroll_instructions: {
    uniques: [
      {
        name: 'payroll_instructions_pkey',
        keys: ['tenant_id', 'organization_id', 'id'],
      },
      {
        name: 'payroll_instructions_intent_key',
        keys: ['tenant_id', 'intent_id'],
      },
      {
        name: 'payroll_instructions_live_key',
        keys: ['tenant_id', 'run_id', 'employee_id', 'correction_version'],
      },
      {
        name: 'payroll_instructions_effect_key',
        keys: ['tenant_id', 'effect_id'],
      },
    ],
  },
  payroll_instruction_facts: {
    uniques: [
      {
        name: 'payroll_instruction_facts_pkey',
        keys: [
          'tenant_id',
          'organization_id',
          'instruction_id',
          'ledger_ordinal',
        ],
      },
      {
        name: 'payroll_instruction_facts_fact_key',
        keys: ['tenant_id', 'organization_id', 'instruction_id', 'fact_id'],
      },
    ],
  },
  payroll_settlements: {
    uniques: [
      {
        name: 'payroll_settlements_pkey',
        keys: ['tenant_id', 'organization_id', 'instruction_id', 'fact_id'],
      },
    ],
  },
  payroll_returns: {
    uniques: [
      {
        name: 'payroll_returns_pkey',
        keys: ['tenant_id', 'organization_id', 'instruction_id', 'fact_id'],
      },
    ],
  },
  payroll_reconciliations: {
    uniques: [
      {
        name: 'payroll_reconciliations_pkey',
        keys: ['tenant_id', 'organization_id', 'run_id', 'reconciliation_id'],
      },
    ],
  },
  payroll_corrections: {
    uniques: [
      {
        name: 'payroll_corrections_pkey',
        keys: ['tenant_id', 'organization_id', 'run_id', 'correction_id'],
      },
    ],
  },
  payroll_correction_approvals: {
    uniques: [
      {
        name: 'payroll_correction_approvals_pkey',
        keys: ['tenant_id', 'organization_id', 'run_id', 'correction_id'],
      },
    ],
  },
  audit_logs: { generatedId: true, uniques: [] },
};

const DECIMAL_COLUMNS = ['amount', 'approved_net', 'headroom_remaining'];

function same(a: unknown, b: unknown): boolean {
  if (a instanceof Date && b instanceof Date)
    return a.getTime() === b.getTime();
  if (Prisma.Decimal.isDecimal(a) || Prisma.Decimal.isDecimal(b)) {
    return String(a) === String(b);
  }
  return a === b;
}

function matches(row: Row, where: Row | undefined): boolean {
  if (!where) return true;
  return Object.entries(where).every(([key, cond]) => {
    if (cond === undefined) return true;
    if (key === 'OR') return (cond as Row[]).some((c) => matches(row, c));
    const value: unknown = row[key];
    if (cond === null) return value === null || value === undefined;
    if (
      typeof cond === 'object' &&
      !(cond instanceof Date) &&
      !Prisma.Decimal.isDecimal(cond)
    ) {
      const c = cond as Row;
      if ('in' in c) return (c.in as unknown[]).some((v) => same(v, value));
      if ('lte' in c) return value !== undefined && row[key] <= c.lte;
      if ('lt' in c) return value !== undefined && row[key] < c.lt;
      if ('gte' in c) return value !== undefined && row[key] >= c.gte;
      if ('not' in c) return !same(c.not, value);
      if ('gt' in c) return value !== undefined && row[key] > c.gt;
      if ('equals' in c) return same(c.equals, value);
    }
    return same(cond, value);
  });
}

/**
 * Prisma cursor: either flat columns (`{ id }`) or a compound-unique selector
 * (`{ a_b: { a, b } }`, the name being the columns joined with `_`).
 */
function cursorMatches(row: Row, cursor: Row): boolean {
  return Object.entries(cursor).every(([key, value]) => {
    if (
      value !== null &&
      typeof value === 'object' &&
      !(value instanceof Date) &&
      !Prisma.Decimal.isDecimal(value)
    ) {
      return cursorMatches(row, value as Row);
    }
    return same(row[key], value);
  });
}

function ordered(rows: Row[], orderBy: Row | Row[] | undefined): Row[] {
  if (!orderBy) return rows;
  const specs = ([] as Row[]).concat(orderBy);
  return [...rows].sort((a, b) => {
    for (const spec of specs) {
      for (const [key, dir] of Object.entries(spec)) {
        if (a[key] === b[key]) continue;
        const less = a[key] < b[key] ? -1 : 1;
        return dir === 'desc' ? -less : less;
      }
    }
    return 0;
  });
}

function uniqueViolation(target: string): Prisma.PrismaClientKnownRequestError {
  return new Prisma.PrismaClientKnownRequestError('Unique constraint failed', {
    code: 'P2002',
    clientVersion: 'test',
    meta: { target },
  });
}

export function memoryPayrollPrisma() {
  const tables: Record<string, Row[]> = Object.fromEntries(
    Object.keys(PAYROLL_MODELS).map((name) => [name, []]),
  );
  let seq = 0;

  function delegate(name: string) {
    const spec = PAYROLL_MODELS[name];
    const insert = (data: Row): Row => {
      const row: Row = { ...spec.defaults, ...data };
      if (spec.generatedId && row.id === undefined) row.id = randomUUID();
      if (spec.seq) row.seq = BigInt(++seq);
      row.created_at ??= new Date();
      if (name === 'payroll_payslips') row.issued_at ??= new Date();
      if (name === 'payroll_instruction_facts') row.recorded_at ??= new Date();
      for (const col of DECIMAL_COLUMNS) {
        if (row[col] !== undefined && row[col] !== null) {
          row[col] = new Prisma.Decimal(String(row[col]));
        }
      }
      for (const unique of spec.uniques) {
        if (unique.keys.some((k) => row[k] === null || row[k] === undefined)) {
          continue;
        }
        if (
          tables[name].some((r) => unique.keys.every((k) => same(r[k], row[k])))
        ) {
          throw uniqueViolation(unique.name);
        }
      }
      tables[name].push(row);
      return { ...row };
    };
    return {
      // A unique violation thrown inside an executor rejects the promise.
      create: ({ data }: { data: Row }) =>
        new Promise<Row>((resolve) => resolve(insert(data))),
      createMany: ({ data }: { data: Row[] }) =>
        new Promise<{ count: number }>((resolve) => {
          data.forEach(insert);
          resolve({ count: data.length });
        }),
      findFirst: (args: { where?: Row; orderBy?: Row | Row[] } = {}) => {
        const found = ordered(
          tables[name].filter((r) => matches(r, args.where)),
          args.orderBy,
        )[0];
        return Promise.resolve(found ? { ...found } : null);
      },
      findMany: (
        args: {
          where?: Row;
          orderBy?: Row | Row[];
          take?: number;
          skip?: number;
          cursor?: Row;
        } = {},
      ) => {
        const rows = ordered(
          tables[name].filter((r) => matches(r, args.where)),
          args.orderBy,
        );
        let start = 0;
        if (args.cursor) {
          const at = rows.findIndex((r) => cursorMatches(r, args.cursor!));
          // Prisma returns nothing when the cursor row is not in the set.
          if (at < 0) return Promise.resolve([]);
          start = at;
        }
        start += args.skip ?? 0;
        const window = rows.slice(start);
        const taken =
          args.take === undefined ? window : window.slice(0, args.take);
        return Promise.resolve(taken.map((r) => ({ ...r })));
      },
      updateMany: ({ where, data }: { where: Row; data: Row }) => {
        const targets = tables[name].filter((r) => matches(r, where));
        for (const row of targets) {
          const illegal = Object.keys(data).filter(
            (k) => !(spec.mutable ?? []).includes(k) && !same(row[k], data[k]),
          );
          if (illegal.length > 0 || !spec.mutable) {
            return Promise.reject(
              new Error(`${name} rows are append-only (trigger)`),
            );
          }
          if (
            data.revision !== undefined &&
            data.revision !== row.revision + 1
          ) {
            return Promise.reject(new Error('revision must advance by one'));
          }
          Object.assign(row, data);
        }
        return Promise.resolve({ count: targets.length });
      },
    };
  }

  const client: Row = {
    __tables: tables,
    // The advisory lock of a new run; a spec that needs it to wait replaces it.
    $executeRaw: () => Promise.resolve(1),
    async $transaction<T>(fn: (tx: Row) => Promise<T>): Promise<T> {
      const snapshot = Object.fromEntries(
        Object.entries(tables).map(([k, rows]) => [
          k,
          rows.map((r) => ({ ...r })),
        ]),
      );
      try {
        return await fn(client);
      } catch (error) {
        for (const [k, rows] of Object.entries(snapshot)) tables[k] = rows;
        throw error;
      }
    },
  };
  for (const name of Object.keys(PAYROLL_MODELS)) client[name] = delegate(name);
  return client as Row & {
    __tables: Record<string, Row[]>;
    payroll_provider_evidence: ReturnType<typeof delegate>;
  };
}
