/**
 * feature-16 FR-004 (BP-EMPLOYMENT-CONTRACT-END-001) INV-TENANCY: the bound
 * contract is read only from the staff row's own tenant AND school. Prisma
 * connects as service_role and bypasses RLS (CLAUDE.md section 8), so these
 * rows evaluate the exact predicates the helper sends: a dropped tenant or
 * organization predicate lets a sibling school's employment decide the gate.
 */
import { loadBoundContractTerms } from './employment-transition-contract.helper';

const TENANT = '11111111-1111-4111-8111-111111111111';
const OTHER_TENANT = '11111111-1111-4111-8111-1111111111ff';
const ORG = '22222222-2222-4222-8222-222222222222';
const SIBLING_ORG = '22222222-2222-4222-8222-2222222222ff';
const STAFF = '33333333-3333-4333-8333-333333333333';
const END = new Date('2026-12-31T00:00:00.000Z');
const RENEWED = new Date('2027-12-31T00:00:00.000Z');

type Row = Record<string, unknown>;

/** Every key the where names must equal the row (all predicates here are equalities). */
const matches = (row: Row, where: Row) =>
  Object.entries(where).every(([k, v]) => row[k] === v);

function tx(employments: Row[], versions: Row[]) {
  return {
    hr_employments: {
      findFirst: jest.fn(
        async ({ where }: { where: Row }) =>
          employments.find((r) => matches(r, where)) ?? null,
      ),
    },
    hr_employment_versions: {
      findFirst: jest.fn(
        async ({ where }: { where: Row }) =>
          versions.find((r) => matches(r, where)) ?? null,
      ),
    },
  };
}

const employment = (over: Row = {}): Row => ({
  id: 'emp-1',
  tenant_id: TENANT,
  organization_id: ORG,
  staff_id: STAFF,
  status: 'active',
  current_version: 2,
  effective_to: END,
  ...over,
});

const version = (over: Row = {}): Row => ({
  tenant_id: TENANT,
  organization_id: ORG,
  employment_id: 'emp-1',
  version: 2,
  effective_to: RENEWED,
  ...over,
});

const load = (t: ReturnType<typeof tx>) =>
  loadBoundContractTerms(t as never, TENANT, ORG, STAFF);

describe('feature 16 FR-004 bound contract terms scope', () => {
  it('reads the current version of the active employment in this school', async () => {
    await expect(load(tx([employment()], [version()]))).resolves.toEqual({
      effectiveTo: RENEWED,
    });
  });

  it('an active employment in a sibling school of the same tenant binds nothing here', async () => {
    await expect(
      load(tx([employment({ organization_id: SIBLING_ORG })], [version()])),
    ).resolves.toBeNull();
  });

  it('an active employment in another tenant binds nothing here', async () => {
    await expect(
      load(tx([employment({ tenant_id: OTHER_TENANT })], [version()])),
    ).resolves.toBeNull();
  });

  it('a sibling-school or other-tenant version row is never read as the renewal', async () => {
    for (const foreign of [
      version({ organization_id: SIBLING_ORG }),
      version({ tenant_id: OTHER_TENANT }),
    ]) {
      await expect(load(tx([employment()], [foreign]))).resolves.toEqual({
        effectiveTo: END,
      });
    }
  });
});
