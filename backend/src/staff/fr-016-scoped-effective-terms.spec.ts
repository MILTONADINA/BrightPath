import { HttpException } from '@nestjs/common';
import { EmploymentRelationshipsTermsService } from './employment-relationships-terms.service';
import type { EmploymentRelationshipsVersionDto } from './dto/employment-relationships.dto';

/**
 * FR-016 (BP-EMPLOYMENT-TERMS-001 / BP-EMPLOYMENT-TERMS-AC-001, SC-005):
 * employment relationships retain scoped effective terms. This file proves the
 * terms-change path: every query is predicated on tenant AND leaf, a sibling
 * leaf or another tenant gets the uniform not-found with no write, a version
 * that would overlap another active employment is refused, and a stale or
 * lost compare-and-set is refused before this transaction writes anything,
 * leaving the prior hr_employments and hr_employment_versions rows
 * byte-identical.
 *
 * The in-memory store FAILS CLOSED on unknown where operators, so a query that
 * drops a predicate cannot silently match; `$transaction` restores its
 * snapshot when the callback throws (rollback emulation), and every refusal
 * additionally asserts that no write was attempted.
 */

type Row = Record<string, unknown>;
type Tables = Record<
  | 'staff'
  | 'hr_employments'
  | 'hr_employment_versions'
  | 'audit_logs'
  | 'user_roles',
  Row[]
>;

const TENANT_A = '00000000-0000-4000-8000-00000000000a';
const TENANT_B = '00000000-0000-4000-8000-00000000000b';
const S1 = '00000000-0000-4000-8000-0000000000a1';
const S2 = '00000000-0000-4000-8000-0000000000a2';
const SB = '00000000-0000-4000-8000-0000000000b1';
const STAFF = '00000000-0000-4000-8000-000000000101';
const ACTOR = '00000000-0000-4000-8000-000000000200';
const EMP_S1 = '00000000-0000-4000-8000-000000000301';
const EMP_S1_LATER = '00000000-0000-4000-8000-000000000302';
const EMP_S2 = '00000000-0000-4000-8000-000000000303';
const EMP_TB = '00000000-0000-4000-8000-000000000304';

function matches(row: Row, where: Row | undefined): boolean {
  for (const [key, expected] of Object.entries(where ?? {})) {
    if (key === 'NOT') {
      if (matches(row, expected as Row)) return false;
      continue;
    }
    if (key === 'AND') {
      if (!(expected as Row[]).every((w) => matches(row, w))) return false;
      continue;
    }
    const cell = row[key];
    if (
      expected !== null &&
      typeof expected === 'object' &&
      !(expected instanceof Date)
    ) {
      const op = expected as Row;
      if ('in' in op) {
        if (!(op.in as unknown[]).includes(cell)) return false;
        continue;
      }
      return false;
    }
    if (cell instanceof Date && expected instanceof Date) {
      if (cell.getTime() !== expected.getTime()) return false;
      continue;
    }
    if (cell !== expected) return false;
  }
  return true;
}

function makeStore(seed: Tables, onEmploymentLoad?: (tables: Tables) => void) {
  let tables: Tables = structuredClone(seed);
  const writes: string[] = [];
  let seq = 0;
  let loadHookFired = false;
  const table = (name: keyof Tables) => ({
    findFirst: jest.fn(async ({ where }: { where?: Row }) => {
      const hit = tables[name].find((r) => matches(r, where));
      const out = hit ? structuredClone(hit) : null;
      if (
        name === 'hr_employments' &&
        out &&
        onEmploymentLoad &&
        !loadHookFired
      ) {
        loadHookFired = true;
        onEmploymentLoad(tables);
      }
      return out;
    }),
    findMany: jest.fn(async ({ where, take }: { where?: Row; take?: number }) =>
      structuredClone(
        tables[name].filter((r) => matches(r, where)).slice(0, take ?? 1000),
      ),
    ),
    create: jest.fn(async ({ data }: { data: Row }) => {
      writes.push(`${name}.create`);
      seq += 1;
      const row = {
        id: `00000000-0000-4000-8000-${String(900000000000 + seq)}`,
        ...data,
      };
      tables[name].push(row);
      return structuredClone(row);
    }),
    updateMany: jest.fn(async ({ where, data }: { where?: Row; data: Row }) => {
      const hits = tables[name].filter((r) => matches(r, where));
      if (hits.length > 0) writes.push(`${name}.updateMany`);
      for (const r of hits) Object.assign(r, data);
      return { count: hits.length };
    }),
  });
  const tx = {
    staff: table('staff'),
    hr_employments: table('hr_employments'),
    hr_employment_versions: table('hr_employment_versions'),
    audit_logs: table('audit_logs'),
    user_roles: table('user_roles'),
  };
  const prisma = {
    $transaction: jest.fn(async (fn: (t: typeof tx) => Promise<unknown>) => {
      const snapshot = structuredClone(tables);
      const mark = writes.length;
      try {
        return await fn(tx);
      } catch (error) {
        // Undo only this transaction's own writes; a concurrent winner's
        // committed change (the race hook) is not ours to roll back.
        if (writes.length !== mark) tables = snapshot;
        throw error;
      }
    }),
  };
  return {
    service: new EmploymentRelationshipsTermsService(prisma as never),
    rows: () => structuredClone(tables),
    writes,
    tx,
  };
}

function employment(
  id: string,
  tenant: string,
  org: string,
  from: string,
  to: string | null,
  version = 1,
): Row {
  return {
    id,
    tenant_id: tenant,
    organization_id: org,
    staff_id: STAFF,
    status: 'active',
    effective_from: new Date(`${from}T00:00:00.000Z`),
    effective_to: to ? new Date(`${to}T00:00:00.000Z`) : null,
    current_version: version,
    current_version_id: `${id.slice(0, -3)}9${id.slice(-2)}`,
    intent_id: `${id.slice(0, -3)}8${id.slice(-2)}`,
    created_by: ACTOR,
  };
}

function versionRow(emp: Row): Row {
  return {
    id: emp.current_version_id,
    tenant_id: emp.tenant_id,
    organization_id: emp.organization_id,
    employment_id: emp.id,
    version: emp.current_version,
    effective_from: emp.effective_from,
    effective_to: emp.effective_to,
    terms_ref: null,
    proof_class: 'paper_held_by_school',
    proof_issuer: 'School office',
    proof_date: new Date('2025-12-01T00:00:00.000Z'),
    reason: null,
    actor_id: ACTOR,
    prior_version_id: null,
    intent_id: emp.intent_id,
  };
}

function seed(): Tables {
  const emps = [
    employment(EMP_S1, TENANT_A, S1, '2026-01-01', '2026-12-31'),
    employment(EMP_S1_LATER, TENANT_A, S1, '2027-01-01', null),
    employment(EMP_S2, TENANT_A, S2, '2026-01-01', null),
    employment(EMP_TB, TENANT_B, SB, '2026-01-01', null),
  ];
  return {
    staff: [],
    hr_employments: emps,
    hr_employment_versions: emps.map(versionRow),
    audit_logs: [],
    user_roles: [],
  };
}

const scopeS1 = { tenantWide: false, organizationIds: [S1] };

const versionDto = (
  over: Partial<EmploymentRelationshipsVersionDto> = {},
): EmploymentRelationshipsVersionDto => ({
  intent_id: '00000000-0000-4000-8000-000000000701',
  expected_version: 1,
  effective_from: '2026-03-01',
  effective_to: '2026-12-31',
  reason: 'Terms revised',
  proof_class: 'paper_held_by_school',
  proof_issuer: 'School office',
  proof_date: '2026-02-01',
  ...over,
});

async function refusal(
  promise: Promise<unknown>,
): Promise<{ status: number; code: unknown; body: unknown }> {
  try {
    await promise;
  } catch (error) {
    expect(error).toBeInstanceOf(HttpException);
    const http = error as HttpException;
    const body = http.getResponse() as { code?: unknown };
    return { status: http.getStatus(), code: body.code, body };
  }
  throw new Error('expected a refusal');
}

describe('FR-016 BP-EMPLOYMENT-TERMS-001 scoped effective terms', () => {
  it('predicates every read and write on tenant and leaf', async () => {
    const store = makeStore(seed());
    await store.service.addVersion(
      TENANT_A,
      scopeS1,
      EMP_S1,
      versionDto(),
      ACTOR,
    );
    const reads = [
      ...store.tx.hr_employments.findFirst.mock.calls,
      ...store.tx.hr_employments.findMany.mock.calls,
      ...store.tx.hr_employment_versions.findFirst.mock.calls,
    ].map(([arg]) => (arg as { where: Row }).where);
    expect(reads.length).toBeGreaterThan(0);
    for (const where of reads) {
      expect(where.tenant_id).toBe(TENANT_A);
      expect(
        where.organization_id === S1 ||
          JSON.stringify(where.organization_id) ===
            JSON.stringify({ in: [S1] }),
      ).toBe(true);
    }
    for (const [arg] of store.tx.hr_employments.updateMany.mock.calls) {
      expect((arg as { where: Row }).where).toMatchObject({
        id: EMP_S1,
        tenant_id: TENANT_A,
        organization_id: S1,
      });
    }
  });

  it.each([
    ['a sibling-leaf employment', TENANT_A, EMP_S2],
    ['another tenant employment under the actor tenant', TENANT_A, EMP_TB],
    ['another tenant employment under its own tenant id', TENANT_B, EMP_TB],
    ['an unknown employment', TENANT_A, '00000000-0000-4000-8000-000000000399'],
  ])(
    'refuses %s with the uniform not-found and no write',
    async (_label, tenant, id) => {
      const store = makeStore(seed());
      const before = store.rows();
      const out = await refusal(
        store.service.addVersion(tenant, scopeS1, id, versionDto(), ACTOR),
      );
      expect(out.status).toBe(404);
      expect(out.body).toEqual({
        code: 'EMPLOYMENT.NOT_FOUND',
        message: 'Employment record not found',
        details: null,
      });
      expect(store.writes).toEqual([]);
      expect(JSON.stringify(store.rows())).toBe(JSON.stringify(before));
    },
  );

  it('refuses a version that would overlap another active employment at the same leaf', async () => {
    const store = makeStore(seed());
    const before = store.rows();
    const out = await refusal(
      store.service.addVersion(
        TENANT_A,
        scopeS1,
        EMP_S1,
        versionDto({ effective_to: '2027-06-30' }),
        ACTOR,
      ),
    );
    expect(out).toMatchObject({
      status: 409,
      code: 'EMPLOYMENT.VERSION.OVERLAP',
    });
    expect(store.writes).toEqual([]);
    expect(store.rows()).toStrictEqual(before);
  });

  it('refuses an inverted period with no write', async () => {
    const store = makeStore(seed());
    const before = store.rows();
    const out = await refusal(
      store.service.addVersion(
        TENANT_A,
        scopeS1,
        EMP_S1,
        versionDto({
          effective_from: '2026-12-31',
          effective_to: '2026-03-01',
        }),
        ACTOR,
      ),
    );
    expect(out).toMatchObject({
      status: 400,
      code: 'EMPLOYMENT.PERIOD.INVALID',
    });
    expect(store.writes).toEqual([]);
    expect(store.rows()).toStrictEqual(before);
  });

  it('refuses missing contract proof on a terms change with no write', async () => {
    const store = makeStore(seed());
    const before = store.rows();
    const out = await refusal(
      store.service.addVersion(
        TENANT_A,
        scopeS1,
        EMP_S1,
        versionDto({ proof_issuer: '' }),
        ACTOR,
      ),
    );
    expect(out).toMatchObject({
      status: 422,
      code: 'EMPLOYMENT.PROOF.REQUIRED',
    });
    expect(store.writes).toEqual([]);
    expect(store.rows()).toStrictEqual(before);
  });

  it('refuses a stale expected version before any write', async () => {
    const store = makeStore(seed());
    const before = store.rows();
    const out = await refusal(
      store.service.addVersion(
        TENANT_A,
        scopeS1,
        EMP_S1,
        versionDto({ expected_version: 7 }),
        ACTOR,
      ),
    );
    expect(out).toMatchObject({
      status: 409,
      code: 'EMPLOYMENT.VERSION.CONFLICT',
    });
    expect(store.writes).toEqual([]);
    expect(JSON.stringify(store.rows())).toBe(JSON.stringify(before));
  });

  it('a lost compare-and-set race is refused before this transaction writes, and the winner state is untouched', async () => {
    // Another administrator commits version 2 between our read and our write.
    const store = makeStore(seed(), (tables) => {
      const head = tables.hr_employments.find((r) => r.id === EMP_S1)!;
      head.current_version = 2;
      head.current_version_id = '00000000-0000-4000-8000-000000000999';
    });
    const out = await refusal(
      store.service.addVersion(TENANT_A, scopeS1, EMP_S1, versionDto(), ACTOR),
    );
    expect(out).toMatchObject({
      status: 409,
      code: 'EMPLOYMENT.VERSION.CONFLICT',
    });
    expect(store.writes).toEqual([]);
    expect(store.tx.hr_employment_versions.create).not.toHaveBeenCalled();
    const after = store.rows();
    expect(after.hr_employment_versions).toStrictEqual(
      seed().hr_employment_versions,
    );
    expect(after.hr_employments.find((r) => r.id === EMP_S1)).toMatchObject({
      current_version: 2,
      current_version_id: '00000000-0000-4000-8000-000000000999',
    });
  });

  it('a successful change appends version n+1 and never updates an earlier version row', async () => {
    const store = makeStore(seed());
    const before = store.rows();
    const created = (await store.service.addVersion(
      TENANT_A,
      scopeS1,
      EMP_S1,
      versionDto(),
      ACTOR,
    )) as unknown as Row;
    expect(created).toMatchObject({
      version: 2,
      employment_id: EMP_S1,
      tenant_id: TENANT_A,
      organization_id: S1,
    });
    expect(store.tx.hr_employment_versions.updateMany).not.toHaveBeenCalled();
    const after = store.rows();
    for (const prior of before.hr_employment_versions) {
      expect(
        after.hr_employment_versions.find((r) => r.id === prior.id),
      ).toStrictEqual(prior);
    }
    expect(after.audit_logs).toHaveLength(1);
    expect(after.user_roles).toHaveLength(0);
  });

  it('replays the same intent without a second write', async () => {
    const store = makeStore(seed());
    const first = (await store.service.addVersion(
      TENANT_A,
      scopeS1,
      EMP_S1,
      versionDto(),
      ACTOR,
    )) as unknown as Row;
    const writesAfterFirst = store.writes.length;
    const again = (await store.service.addVersion(
      TENANT_A,
      scopeS1,
      EMP_S1,
      versionDto(),
      ACTOR,
    )) as unknown as Row;
    expect(again.id).toBe(first.id);
    expect(store.writes.length).toBe(writesAfterFirst);
  });
});
