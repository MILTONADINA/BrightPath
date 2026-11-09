import type { PrismaService } from '../prisma/prisma.service';
import { getStudentCertificates } from './students-profile-records.helper';
import { StudentsProfileService } from './students-profile.service';
import { StudentsTranscriptService } from './students-transcript.service';

/**
 * Convergence repro, module students (cycles 1-2). Fakes apply the real
 * `where` and `take`, so a truncated or differently-shaped answer is visible.
 */

type Row = Record<string, unknown>;
type Where = Record<string, unknown>;

function matches(row: Row, where: Where = {}): boolean {
  return Object.entries(where).every(([key, want]) => {
    if (key === 'OR') return (want as Where[]).some((w) => matches(row, w));
    if (want === null) return row[key] === null || row[key] === undefined;
    if (want && typeof want === 'object') {
      if ('in' in want)
        return ((want as { in: unknown[] }).in ?? []).includes(row[key]);
      return true; // relation filters are not modelled here
    }
    return row[key] === want;
  });
}

function fakeDb(tables: Record<string, Row[]>) {
  const db: Record<string, unknown> = new Proxy(
    {},
    {
      get: (_t, key: string) => {
        if (key === '$transaction')
          return async (arg: unknown) =>
            typeof arg === 'function' ? arg(db) : arg;
        if (key.startsWith('$')) return async () => 0;
        if (!tables[key]) tables[key] = [];
        const rows = tables[key];
        const pick = (r: Row, select?: Record<string, unknown>) => {
          if (!select) return r;
          return Object.fromEntries(
            Object.keys(select)
              .filter((k) => select[k] === true)
              .map((k) => [k, r[k]]),
          );
        };
        return {
          findFirst: async (a?: {
            where?: Where;
            select?: Record<string, unknown>;
          }) => {
            const hit = rows.find((r) => matches(r, a?.where));
            return hit ? pick(hit, a?.select) : null;
          },
          findUnique: async (a?: {
            where?: Where;
            select?: Record<string, unknown>;
          }) => {
            const hit = rows.find((r) => matches(r, a?.where));
            return hit ? pick(hit, a?.select) : null;
          },
          findMany: async (a?: { where?: Where; take?: number }) =>
            rows.filter((r) => matches(r, a?.where)).slice(0, a?.take),
        };
      },
    },
  );
  return db;
}

const T = 'tenant-1';
const SCHOOL_A = 'school-a';

/** A plain array is the whole answer; an object must carry an explicit continuation. */
function completenessOf(payload: unknown, expectedTotal: number) {
  const rows = Array.isArray(payload)
    ? payload
    : ((payload as { data?: unknown[] }).data ?? []);
  const signalled =
    !Array.isArray(payload) &&
    typeof payload === 'object' &&
    payload !== null &&
    'hasMore' in payload;
  return rows.length === expectedTotal || signalled;
}

describe('students repro: capped and private reads (INV-TRUTH-004 / TENANCY-013 / VERIFY-068)', () => {
  it('transcript history of 501 grades is complete or says it is truncated (INV-TRUTH-004)', async () => {
    const grades = Array.from({ length: 501 }, (_, i) => ({
      id: `g-${i}`,
      student_id: 'stu-a',
      tenant_id: T,
      deleted_at: null,
      created_at: new Date(2026, 0, 1, 0, 0, i),
    }));
    const db = fakeDb({
      profiles: [{ id: 'admin-a', tenant_id: T }],
      students: [
        {
          id: 'stu-a',
          tenant_id: T,
          organization_id: SCHOOL_A,
          deleted_at: null,
          first_name: 'Asha',
          last_name: 'Mwangi',
          admission_number: 'ADM-1',
        },
      ],
      grades,
    });
    const svc = new StudentsTranscriptService(db as never as PrismaService);
    const out: unknown = await svc.getHistory('stu-a', 'admin-a', {
      tenantWide: true,
      organizationIds: [],
    });
    expect(completenessOf(out, 501)).toBe(true);
  });

  it('student certificates of 101 rows are complete or say they are truncated (INV-TRUTH-004)', async () => {
    const certs = Array.from({ length: 101 }, (_, i) => ({
      id: `c-${i}`,
      student_id: 'stu-a',
      tenant_id: T,
      issued_date: new Date(2026, 0, 1 + i),
    }));
    const db = fakeDb({
      students: [{ id: 'stu-a', tenant_id: T, deleted_at: null }],
      student_certificates: certs,
    });
    const out: unknown = await getStudentCertificates(
      db as never as PrismaService,
      'stu-a',
      T,
    );
    expect(completenessOf(out, 101)).toBe(true);
  });

  it('by-profile read returns no legacy students.notes (INV-TENANCY-013 allowlist parity)', async () => {
    const db = fakeDb({
      students: [
        {
          id: 'stu-a',
          profile_id: 'prof-a',
          tenant_id: T,
          organization_id: SCHOOL_A,
          deleted_at: null,
          first_name: 'Asha',
          notes: 'legacy free-text note',
        },
      ],
    });
    const svc = new StudentsProfileService(db as never as PrismaService);
    const result = (await svc.getByProfile('prof-a', T)) as Row | null;
    expect(result).not.toBeNull();
    expect(result).not.toHaveProperty('notes');
  });

  it('a parent asking about an unlinked student gets the same answer as for a missing profile (INV-TENANCY-013)', async () => {
    const db = fakeDb({
      students: [
        {
          id: 'stu-x',
          profile_id: 'prof-x',
          tenant_id: T,
          organization_id: SCHOOL_A,
          deleted_at: null,
        },
      ],
      guardians: [],
      student_guardians: [],
    });
    const svc = new StudentsProfileService(db as never as PrismaService);
    const caller = { userId: 'parent-u', roles: ['parent'] };
    const missing = await svc.getByProfile('prof-none', T, caller);
    const unlinked = await svc.getByProfile('prof-x', T, caller).then(
      (v) => v,
      (e: unknown) => e,
    );
    expect(unlinked).toEqual(missing);
  });
});
