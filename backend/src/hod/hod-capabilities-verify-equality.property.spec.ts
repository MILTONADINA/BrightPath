import { Logger } from '@nestjs/common';
import { HodGradesService } from './hod-grades.service';
import { resolveHodCapabilities } from './hod-capabilities.helper';

/**
 * Independent verification (2026-11-28) of feature 13 FR-002 for the HOD
 * capability read: GET /hod/capabilities (`verifyGrades`, `departmentIds`)
 * must list EXACTLY the departments POST /hod/grades/verify admits, for every
 * principal shape, not only for hand-picked examples.
 *
 * The principal shape is the full product of:
 *   - the BP-GRADE-APPROVE-001 grant in each of two schools (none, current,
 *     expired, not yet effective, revoked, of a role without the capability,
 *     carried by another tenant);
 *   - headship (none, a department of school A, of school B, both);
 *   - a `verify_grades` delegation (none, live in A, expired in A, live in B,
 *     live in A for another permission);
 *   - the route-authorizing role rows (none, hod A, hod A+B, teacher A,
 *     admin A, admin B, tenant-wide admin, teacher A + admin B).
 * For each shape and each department (two in school A, one in B, one with no
 * school, one of another tenant) the write is exercised and compared with the
 * read. The fake database applies every where-predicate it is given.
 */
type Row = Record<string, unknown>;

function matches(row: Row | undefined, where: Row): boolean {
  if (!row) return false;
  return Object.entries(where).every(([key, want]) => {
    if (key === 'AND') return (want as Row[]).every((w) => matches(row, w));
    if (key === 'OR') return (want as Row[]).some((w) => matches(row, w));
    const have = row[key];
    if (want === null) return have === null || have === undefined;
    if (typeof want !== 'object' || want instanceof Date) return have === want;
    const ops = want as Row;
    if ('is' in ops) return matches(have as Row, ops.is as Row);
    const time = (v: unknown) => (v instanceof Date ? v.getTime() : v);
    if ('not' in ops) return have !== ops.not;
    const known = ['in', 'lte', 'gte', 'gt'];
    if (!Object.keys(ops).some((k) => known.includes(k)))
      return matches(have as Row, ops);
    if ('in' in ops && !(ops.in as unknown[]).includes(have)) return false;
    if (have === null || have === undefined)
      return !('lte' in ops || 'gte' in ops || 'gt' in ops);
    const h = time(have) as number;
    if ('lte' in ops && !(h <= (time(ops.lte) as number))) return false;
    if ('gte' in ops && !(h >= (time(ops.gte) as number))) return false;
    if ('gt' in ops && !(h > (time(ops.gt) as number))) return false;
    return true;
  });
}

function table(rows: Row[]) {
  const pick = (args: { where?: Row; take?: number }) =>
    rows
      .filter((r) => matches(r, args.where ?? {}))
      .slice(0, args.take ?? rows.length);
  return {
    findMany: (args: { where?: Row; take?: number }) =>
      Promise.resolve(pick(args)),
    findFirst: (args: { where?: Row }) =>
      Promise.resolve(pick({ ...args, take: 1 })[0] ?? null),
    updateMany: (args: { where: Row }) =>
      Promise.resolve({ count: pick({ where: args.where }).length }),
  };
}

const T = 'tenant-A';
const T2 = 'tenant-B';
const DAY = 86_400_000;
const past = new Date(Date.now() - 10 * DAY);
const yesterday = new Date(Date.now() - DAY);
const tomorrow = new Date(Date.now() + DAY);
const created = new Date('2026-01-01T00:00:00Z');
const USER = 'caller';

const DEPARTMENTS: Array<[string, string, string | null]> = [
  ['dept-A1', T, 'org-A'],
  ['dept-A2', T, 'org-A'],
  ['dept-B', T, 'org-B'],
  ['dept-N', T, null],
  ['dept-T', T2, 'org-X'],
];

type GrantState =
  | 'none'
  | 'current'
  | 'expired'
  | 'future'
  | 'revoked'
  | 'wrong_role'
  | 'other_tenant';
const GRANT_STATES: GrantState[] = [
  'none',
  'current',
  'expired',
  'future',
  'revoked',
  'wrong_role',
  'other_tenant',
];

function grantRows(org: string, state: GrantState): Row[] {
  if (state === 'none') return [];
  return [
    {
      id: `grant-${org}`,
      tenant_id: state === 'other_tenant' ? T2 : T,
      scope_kind: 'SCHOOL',
      principal_id: USER,
      role: state === 'wrong_role' ? 'teacher' : 'school_administrator',
      status: 'ACTIVE',
      effective_from: state === 'future' ? tomorrow : past,
      effective_to: state === 'expired' ? yesterday : null,
      organization_id: org,
    },
  ];
}

const HEADSHIPS: string[][] = [
  [],
  ['dept-A1'],
  ['dept-B'],
  ['dept-A1', 'dept-B'],
];

const DELEGATIONS: Array<Row | null> = [
  null,
  { department_id: 'dept-A2' },
  { department_id: 'dept-A2', end_date: yesterday },
  { department_id: 'dept-B' },
  { department_id: 'dept-A2', permission_key: 'manage_staff' },
];

const ROLE_ROWS: Array<
  Array<{ role: string; organization_id: string | null }>
> = [
  [],
  [{ role: 'hod', organization_id: 'org-A' }],
  [
    { role: 'hod', organization_id: 'org-A' },
    { role: 'hod', organization_id: 'org-B' },
  ],
  [{ role: 'teacher', organization_id: 'org-A' }],
  [{ role: 'admin', organization_id: 'org-A' }],
  [{ role: 'admin', organization_id: 'org-B' }],
  [{ role: 'admin', organization_id: null }],
  [
    { role: 'teacher', organization_id: 'org-A' },
    { role: 'admin', organization_id: 'org-B' },
  ],
];

function world(input: {
  grantA: GrantState;
  grantB: GrantState;
  headed: string[];
  delegation: Row | null;
}) {
  const grants = [
    ...grantRows('org-A', input.grantA),
    ...grantRows('org-B', input.grantB),
  ];
  const revoked = grants
    .filter((g) =>
      g.organization_id === 'org-A'
        ? input.grantA === 'revoked'
        : input.grantB === 'revoked',
    )
    .map((g) => ({ tenant_id: T, grant_id: g.id }));
  const school = (id: string, tenant: string) => ({
    id,
    tenant_id: tenant,
    type: 'school',
    is_active: true,
    archived_at: null,
  });
  const db = {
    organizations: table([
      school('org-A', T),
      school('org-B', T),
      school('org-X', T2),
    ]),
    staff: table([
      { id: 'staff-caller', user_id: USER, tenant_id: T, deleted_at: null },
    ]),
    departments: table(
      DEPARTMENTS.map(([id, tenant, org]) => ({
        id,
        name: id,
        tenant_id: tenant,
        organization_id: org,
        head_of_department_id: input.headed.includes(id)
          ? 'staff-caller'
          : 'staff-other',
        created_at: created,
      })),
    ),
    grades: table(
      DEPARTMENTS.map(([dept, tenant, org]) => ({
        id: `g-${dept}`,
        tenant_id: tenant,
        deleted_at: null,
        verified_at: null,
        entered_by: 'teacher-of-record',
        organization_id: org,
        subjects: {
          tenant_id: tenant,
          department_id: dept,
          departments: { tenant_id: tenant, organization_id: org },
        },
      })),
    ),
    access_grants: table(grants),
    access_grant_revocations: table(revoked),
    department_delegations: table(
      input.delegation
        ? [
            {
              id: 'del-1',
              tenant_id: T,
              delegate_id: USER,
              permission_key: 'verify_grades',
              is_active: true,
              start_date: past,
              end_date: null,
              created_at: created,
              ...input.delegation,
            },
          ]
        : [],
    ),
  };
  return db;
}

function rolesOf(rows: Array<{ role: string }>): string[] {
  return [...new Set(rows.map((r) => r.role))];
}

describe('Verification: GET /hod/capabilities equals POST /hod/grades/verify over every principal shape (feature 13 FR-002)', () => {
  beforeAll(() => {
    // Tens of thousands of expected denials; their counter lines are proved
    // elsewhere (hod-grade-verify-capability.FR-002.spec.ts).
    jest.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined);
  });
  afterAll(() => jest.restoreAllMocks());
  it('for every grant x headship x delegation x role-row shape and every department, the read lists the department iff the write admits it', async () => {
    const mismatches: string[] = [];
    let admittedCount = 0;
    let refusedCount = 0;
    let shapes = 0;
    for (const grantA of GRANT_STATES) {
      for (const grantB of GRANT_STATES) {
        for (const headed of HEADSHIPS) {
          for (const delegation of DELEGATIONS) {
            for (const roleRows of ROLE_ROWS) {
              shapes += 1;
              const input = { grantA, grantB, headed, delegation };
              const read = await resolveHodCapabilities(
                world(input) as never,
                USER,
                T,
                roleRows,
              );
              if (read.verifyGrades !== read.departmentIds.length > 0) {
                mismatches.push(`verifyGrades flag ${JSON.stringify(input)}`);
              }
              for (const [dept] of DEPARTMENTS) {
                const service = new HodGradesService(
                  world(input) as never,
                  { log: () => undefined } as never,
                );
                const admitted = await service
                  .verifyGrades(
                    [`g-${dept}`],
                    USER,
                    T,
                    rolesOf(roleRows),
                    roleRows,
                  )
                  .then(
                    () => true,
                    () => false,
                  );
                if (admitted) admittedCount += 1;
                else refusedCount += 1;
                if (admitted !== read.departmentIds.includes(dept)) {
                  mismatches.push(
                    `${dept} write=${admitted} read=${read.departmentIds.includes(dept)} ${JSON.stringify({ ...input, roleRows })}`,
                  );
                }
              }
            }
          }
        }
      }
    }
    expect(shapes).toBe(
      GRANT_STATES.length ** 2 *
        HEADSHIPS.length *
        DELEGATIONS.length *
        ROLE_ROWS.length,
    );
    // Non-vacuous: both outcomes occur across the product.
    expect(admittedCount).toBeGreaterThan(0);
    expect(refusedCount).toBeGreaterThan(0);
    expect(mismatches).toEqual([]);
  }, 120_000);

  it('no shape without a current BP-GRADE-APPROVE-001 grant in a school is ever admitted anywhere, whatever the label, headship or delegation', async () => {
    const leaks: string[] = [];
    const noGrant: GrantState[] = GRANT_STATES.filter((s) => s !== 'current');
    for (const grantA of noGrant) {
      for (const grantB of noGrant) {
        for (const headed of HEADSHIPS) {
          for (const delegation of DELEGATIONS) {
            for (const roleRows of ROLE_ROWS) {
              const input = { grantA, grantB, headed, delegation };
              const read = await resolveHodCapabilities(
                world(input) as never,
                USER,
                T,
                roleRows,
              );
              if (read.departmentIds.length > 0) {
                leaks.push(JSON.stringify({ ...input, roleRows }));
              }
            }
          }
        }
      }
    }
    expect(leaks).toEqual([]);
  }, 120_000);
});
