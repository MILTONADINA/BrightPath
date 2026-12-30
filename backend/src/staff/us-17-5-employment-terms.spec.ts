import { HttpException } from '@nestjs/common';
import { EmploymentRelationshipsTermsService } from './employment-relationships-terms.service';
import type {
  EmploymentRelationshipsCreateDto,
  EmploymentRelationshipsVersionDto,
} from './dto/employment-relationships.dto';

/**
 * US-17.5 (BP-EMPLOYMENT-TERMS-AC-001, SC-005, Test Coverage Map case 5):
 * create an employment with exact tenant/leaf, effective dates and minimum
 * contract proof; a wrong-school or cross-tenant reference and an overlapping
 * active version are refused with no write, and the prior hr_employments and
 * hr_employment_versions rows are byte-identical afterwards.
 *
 * The store below is an in-memory stand-in for the transaction client: it
 * applies Prisma-style where predicates (equality, `in`, `NOT`, `AND`, `is`)
 * and FAILS CLOSED on any operator it does not know, so an unscoped or
 * mis-scoped query cannot match by accident. `$transaction` restores the
 * snapshot when the callback throws, like a database rollback; each refusal
 * test ALSO asserts that no write was even attempted, so the proof does not
 * rest on the rollback emulation.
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
const STAFF_S1 = '00000000-0000-4000-8000-000000000101';
const STAFF_S2 = '00000000-0000-4000-8000-000000000102';
const STAFF_TB = '00000000-0000-4000-8000-000000000103';
const ACTOR = '00000000-0000-4000-8000-000000000200';
const EMP_1 = '00000000-0000-4000-8000-000000000301';
const VER_1 = '00000000-0000-4000-8000-000000000401';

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
    // staffTenantRelationWhere adds an OR over the optional profile relation.
    if (key === 'OR') {
      if (!(expected as Row[]).some((w) => matches(row, w))) return false;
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
      if ('is' in op) {
        if (!cell || !matches(cell as Row, op.is as Row)) return false;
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

function makeStore(seed: Tables) {
  let tables: Tables = structuredClone(seed);
  const writes: string[] = [];
  let seq = 0;
  const table = (name: keyof Tables) => ({
    findFirst: jest.fn(async ({ where }: { where?: Row }) => {
      const hit = tables[name].find((r) => matches(r, where));
      return hit ? structuredClone(hit) : null;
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
      try {
        return await fn(tx);
      } catch (error) {
        tables = snapshot;
        throw error;
      }
    }),
  };
  return {
    service: new EmploymentRelationshipsTermsService(prisma as never),
    rows: () => structuredClone(tables),
    writes,
  };
}

function seed(): Tables {
  const staff = (id: string, tenant: string, org: string): Row => ({
    id,
    tenant_id: tenant,
    organization_id: org,
    deleted_at: null,
    profile_id: null,
    users: { tenant_id: tenant },
  });
  return {
    staff: [
      staff(STAFF_S1, TENANT_A, S1),
      staff(STAFF_S2, TENANT_A, S2),
      staff(STAFF_TB, TENANT_B, SB),
    ],
    hr_employments: [
      {
        id: EMP_1,
        tenant_id: TENANT_A,
        organization_id: S1,
        staff_id: STAFF_S1,
        status: 'active',
        effective_from: new Date('2026-01-01T00:00:00.000Z'),
        effective_to: null,
        current_version: 1,
        current_version_id: VER_1,
        intent_id: '00000000-0000-4000-8000-000000000501',
        created_by: ACTOR,
      },
    ],
    hr_employment_versions: [
      {
        id: VER_1,
        tenant_id: TENANT_A,
        organization_id: S1,
        employment_id: EMP_1,
        version: 1,
        effective_from: new Date('2026-01-01T00:00:00.000Z'),
        effective_to: null,
        terms_ref: null,
        proof_class: 'paper_held_by_school',
        proof_issuer: 'School office',
        proof_date: new Date('2025-12-01T00:00:00.000Z'),
        reason: null,
        actor_id: ACTOR,
        prior_version_id: null,
        intent_id: '00000000-0000-4000-8000-000000000501',
      },
    ],
    audit_logs: [],
    user_roles: [],
  };
}

const scopeS1 = { tenantWide: false, organizationIds: [S1] };

const createDto = (
  over: Partial<EmploymentRelationshipsCreateDto> = {},
): EmploymentRelationshipsCreateDto => ({
  intent_id: '00000000-0000-4000-8000-000000000601',
  staff_id: STAFF_S1,
  organization_id: S1,
  effective_from: '2028-01-01',
  effective_to: '2028-12-31',
  proof_class: 'paper_held_by_school',
  proof_issuer: 'School office',
  proof_date: '2027-12-01',
  ...over,
});

const versionDto = (
  over: Partial<EmploymentRelationshipsVersionDto> = {},
): EmploymentRelationshipsVersionDto => ({
  intent_id: '00000000-0000-4000-8000-000000000701',
  expected_version: 1,
  effective_from: '2026-09-01',
  reason: 'Contract renewed',
  proof_class: 'paper_held_by_school',
  proof_issuer: 'School office',
  proof_date: '2026-08-01',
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

function priorRows(rows: Tables) {
  return {
    employment: rows.hr_employments.find((r) => r.id === EMP_1),
    version: rows.hr_employment_versions.find((r) => r.id === VER_1),
  };
}

describe('US-17.5 employment terms are scoped, effective-dated and versioned', () => {
  it('creates at the exact tenant and leaf with effective dates and minimum contract proof, granting nothing', async () => {
    // A second staff member at S1 with no employment yet.
    const base = seed();
    base.staff.push({
      ...base.staff[0],
      id: '00000000-0000-4000-8000-000000000104',
    });
    const store = makeStore(base);
    const result = await store.service.create(
      TENANT_A,
      scopeS1,
      createDto({ staff_id: '00000000-0000-4000-8000-000000000104' }),
      ACTOR,
    );
    const rows = store.rows();
    const created = rows.hr_employments.find(
      (r) => r.staff_id === '00000000-0000-4000-8000-000000000104',
    );
    expect(created).toMatchObject({
      tenant_id: TENANT_A,
      organization_id: S1,
      status: 'active',
      effective_from: new Date('2028-01-01T00:00:00.000Z'),
      effective_to: new Date('2028-12-31T00:00:00.000Z'),
      current_version: 1,
      created_by: ACTOR,
    });
    const version = rows.hr_employment_versions.find(
      (r) => r.employment_id === created?.id,
    );
    expect(version).toMatchObject({
      tenant_id: TENANT_A,
      organization_id: S1,
      version: 1,
      proof_class: 'paper_held_by_school',
      proof_issuer: 'School office',
      proof_date: new Date('2027-12-01T00:00:00.000Z'),
      prior_version_id: null,
      actor_id: ACTOR,
    });
    expect(created?.current_version_id).toBe(version?.id);
    expect(rows.audit_logs).toHaveLength(1);
    expect(rows.audit_logs[0]).toMatchObject({
      tenant_id: TENANT_A,
      school_id: S1,
      action: 'employment.create',
    });
    expect(rows.user_roles).toHaveLength(0);
    expect(result).toMatchObject({ access_granted: false });
    expect(priorRows(rows)).toStrictEqual(priorRows(seed()));
  });

  it.each([
    ['missing proof issuer', { proof_issuer: '' }],
    ['missing proof date', { proof_date: '' }],
  ])(
    'refuses %s with EMPLOYMENT_PROOF_REQUIRED and no write',
    async (_label, over) => {
      const base = seed();
      base.staff.push({
        ...base.staff[0],
        id: '00000000-0000-4000-8000-000000000104',
      });
      const store = makeStore(base);
      const before = store.rows();
      const out = await refusal(
        store.service.create(
          TENANT_A,
          scopeS1,
          createDto({
            staff_id: '00000000-0000-4000-8000-000000000104',
            ...over,
          }),
          ACTOR,
        ),
      );
      expect(out).toMatchObject({
        status: 422,
        code: 'EMPLOYMENT.PROOF.REQUIRED',
      });
      expect(store.writes).toEqual([]);
      expect(JSON.stringify(store.rows())).toBe(JSON.stringify(before));
    },
  );

  it.each([
    [
      'a sibling leaf the actor does not hold',
      TENANT_A,
      createDto({ staff_id: STAFF_S2, organization_id: S2 }),
    ],
    [
      'a sibling-leaf staff member named under the actor leaf',
      TENANT_A,
      createDto({ staff_id: STAFF_S2, organization_id: S1 }),
    ],
    [
      'another tenant staff member',
      TENANT_A,
      createDto({ staff_id: STAFF_TB, organization_id: S1 }),
    ],
    [
      'another tenant leaf',
      TENANT_A,
      createDto({ staff_id: STAFF_TB, organization_id: SB }),
    ],
  ])(
    'refuses %s with the uniform not-found, no existence hint and no write',
    async (_label, tenant, dto) => {
      const store = makeStore(seed());
      const before = store.rows();
      const out = await refusal(
        store.service.create(tenant, scopeS1, dto, ACTOR),
      );
      expect(out).toMatchObject({ status: 404, code: 'EMPLOYMENT.NOT_FOUND' });
      expect(out.body).toEqual({
        code: 'EMPLOYMENT.NOT_FOUND',
        message: 'Employment record not found',
        details: null,
      });
      expect(store.writes).toEqual([]);
      expect(JSON.stringify(store.rows())).toBe(JSON.stringify(before));
      expect(store.rows()).toStrictEqual(before);
    },
  );

  it('answers the same body for an unknown staff id as for an out-of-scope one', async () => {
    const store = makeStore(seed());
    const unknown = await refusal(
      store.service.create(
        TENANT_A,
        scopeS1,
        createDto({ staff_id: '00000000-0000-4000-8000-000000000999' }),
        ACTOR,
      ),
    );
    const sibling = await refusal(
      store.service.create(
        TENANT_A,
        scopeS1,
        createDto({ staff_id: STAFF_S2 }),
        ACTOR,
      ),
    );
    expect(unknown).toEqual(sibling);
  });

  it('refuses an overlapping active version and leaves the prior employment and version byte-identical', async () => {
    const store = makeStore(seed());
    const before = store.rows();
    const out = await refusal(
      store.service.create(
        TENANT_A,
        scopeS1,
        createDto({ effective_from: '2026-06-01', effective_to: undefined }),
        ACTOR,
      ),
    );
    expect(out).toMatchObject({
      status: 409,
      code: 'EMPLOYMENT.VERSION.OVERLAP',
    });
    expect(store.writes).toEqual([]);
    const after = store.rows();
    expect(JSON.stringify(priorRows(after))).toBe(
      JSON.stringify(priorRows(before)),
    );
    expect(after).toStrictEqual(before);
  });

  it('refuses a stale compare-and-set on a terms change and leaves the prior rows byte-identical', async () => {
    const store = makeStore(seed());
    const before = store.rows();
    const out = await refusal(
      store.service.addVersion(
        TENANT_A,
        scopeS1,
        EMP_1,
        versionDto({ expected_version: 0 }),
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

  it('appends a new version without touching the prior version row', async () => {
    const store = makeStore(seed());
    const before = store.rows();
    const version = await store.service.addVersion(
      TENANT_A,
      scopeS1,
      EMP_1,
      versionDto(),
      ACTOR,
    );
    expect(version).toMatchObject({
      version: 2,
      prior_version_id: VER_1,
      reason: 'Contract renewed',
    });
    const after = store.rows();
    expect(
      after.hr_employment_versions.find((r) => r.id === VER_1),
    ).toStrictEqual(priorRows(before).version);
    expect(after.hr_employments.find((r) => r.id === EMP_1)).toMatchObject({
      current_version: 2,
      current_version_id: (version as unknown as Row).id,
    });
    expect(after.user_roles).toHaveLength(0);
  });
});
