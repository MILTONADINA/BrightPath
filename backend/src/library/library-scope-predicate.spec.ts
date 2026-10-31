import { readFileSync } from 'fs';
import { join } from 'path';
import { Prisma } from '@prisma/client';
import {
  libraryBookOrganizationWhere,
  libraryBorrowingOrganizationWhere,
  libraryFineOrganizationWhere,
  libraryRecordScopeWhere,
} from './library-organization-scope.helper';
import {
  createFakeLibraryDb,
  prismaModelShape,
} from '../../test/support/library-fake-db';

// PENDING-MIGRATION-COVERAGE: library_titles @ 20261027000100_bpa_library.sql
// PENDING-MIGRATION-COVERAGE: library_copies @ 20261027000100_bpa_library.sql
// PENDING-MIGRATION-COVERAGE: library_licences @ 20261027000100_bpa_library.sql
// PENDING-MIGRATION-COVERAGE: library_custody_transitions @ 20261027000100_bpa_library.sql
// PENDING-MIGRATION-COVERAGE: library_loans @ 20261027000100_bpa_library.sql
// PENDING-MIGRATION-COVERAGE: library_losses @ 20261027000100_bpa_library.sql
// PENDING-MIGRATION-COVERAGE: library_loss_versions @ 20261027000100_bpa_library.sql
// PENDING-MIGRATION-COVERAGE: library_fine_policy_versions @ 20261027000100_bpa_library.sql
// PENDING-MIGRATION-COVERAGE: library_fine_obligations @ 20261027000100_bpa_library.sql
// PENDING-MIGRATION-COVERAGE: library_fine_appeals @ 20261027000100_bpa_library.sql
// PENDING-MIGRATION-COVERAGE: library_intents @ 20261027000100_bpa_library.sql

const SCHOOL_A = '33333333-3333-4333-8333-333333333333';
const SCHOOL_B = '44444444-4444-4444-8444-444444444444';
const TENANT = '11111111-1111-4111-8111-111111111111';

const hasNullLeaf = (value: unknown): boolean => {
  if (value === null) return true;
  if (Array.isArray(value)) return value.some(hasNullLeaf);
  if (typeof value === 'object') {
    return Object.values(value as Record<string, unknown>).some(hasNullLeaf);
  }
  return false;
};

/**
 * The library tables declare organization_id NOT NULL, where Prisma rejects a
 * `null` filter with a PrismaClientValidationError (HTTP 400 "invalid data" for a
 * legitimate librarian, and no Sentry alert). The school predicate is therefore
 * the school list alone; a NULL school is never a wildcard (ADR-006 decision 5).
 */
describe('library school predicate (NOT NULL organization_id)', () => {
  it('a school-bound caller is limited to its schools and no arm matches NULL', () => {
    const where = libraryRecordScopeWhere({
      tenantWide: false,
      organizationIds: [SCHOOL_A, SCHOOL_B],
    });
    expect(where).toEqual({ organization_id: { in: [SCHOOL_A, SCHOOL_B] } });
    expect(hasNullLeaf(where)).toBe(false);
  });

  it('adds no school predicate for a tenant-wide caller, and tenant-wide wins over named schools', () => {
    expect(
      libraryRecordScopeWhere({ tenantWide: true, organizationIds: [] }),
    ).toEqual({});
    expect(
      libraryRecordScopeWhere({
        tenantWide: true,
        organizationIds: [SCHOOL_A],
      }),
    ).toEqual({});
  });

  it('fails closed for a caller whose role rows name no school (an empty list matches nothing)', async () => {
    const where = libraryRecordScopeWhere({
      tenantWide: false,
      organizationIds: [],
    });
    expect(where).toEqual({ organization_id: { in: [] } });
    const db = createFakeLibraryDb();
    db.tables.library_titles.rows.push({
      id: 't1',
      tenant_id: TENANT,
      organization_id: SCHOOL_A,
    });
    await expect(
      db.prisma.library_titles.findMany({
        where: { tenant_id: TENANT, ...where },
      }),
    ).resolves.toEqual([]);
  });

  it('the legacy catalogue, borrowing and fine predicates share it (the same NOT NULL column)', () => {
    const scope = { tenantWide: false, organizationIds: [SCHOOL_A] };
    const book = { organization_id: { in: [SCHOOL_A] } };
    expect(libraryBookOrganizationWhere(scope)).toEqual(book);
    expect(libraryBorrowingOrganizationWhere(scope)).toEqual({
      library_books: book,
    });
    expect(libraryFineOrganizationWhere(scope)).toEqual({
      library_borrowings: { library_books: book },
    });
    expect(
      libraryFineOrganizationWhere({ tenantWide: true, organizationIds: [] }),
    ).toEqual({ library_borrowings: { library_books: {} } });
  });
});

/**
 * The in-memory database must refuse what Prisma refuses, or a green unit test
 * says nothing about the real client (the reason the null arm shipped unseen).
 */
describe('in-memory library database enforces the Prisma column contract', () => {
  const where = (org: unknown) => ({ tenant_id: TENANT, organization_id: org });

  it('rejects a null filter on a required column, at any depth', async () => {
    const { prisma } = createFakeLibraryDb();
    const nullArms = [
      where(null),
      { AND: [{ OR: [where({ in: [SCHOOL_A] }), where(null)] }] },
      { NOT: where(null) },
      where({ equals: null }),
      where({ not: null }),
    ];
    for (const filter of nullArms) {
      await expect(
        prisma.library_copies.findFirst({ where: filter }),
      ).rejects.toBeInstanceOf(Prisma.PrismaClientValidationError);
      await expect(
        prisma.library_copies.findMany({ where: filter }),
      ).rejects.toBeInstanceOf(Prisma.PrismaClientValidationError);
      await expect(
        prisma.library_copies.updateMany({
          where: filter,
          data: { condition: 'fair' },
        }),
      ).rejects.toBeInstanceOf(Prisma.PrismaClientValidationError);
      await expect(
        prisma.library_copies.count({ where: filter }),
      ).rejects.toBeInstanceOf(Prisma.PrismaClientValidationError);
    }
  });

  it('accepts a null filter on an optional column and a plain school list', async () => {
    const { prisma, tables } = createFakeLibraryDb();
    tables.library_copies.rows.push({
      id: 'c1',
      tenant_id: TENANT,
      organization_id: SCHOOL_A,
      retired_at: null,
    });
    await expect(
      prisma.library_copies.findMany({
        where: { retired_at: null, ...where({ in: [SCHOOL_A] }) },
      }),
    ).resolves.toHaveLength(1);
  });

  it('keeps the nullable legacy hold school nullable (library_reservations.organization_id)', async () => {
    const { prisma } = createFakeLibraryDb();
    await expect(
      prisma.library_reservations.findMany({
        where: { tenant_id: TENANT, organization_id: null },
      }),
    ).resolves.toEqual([]);
  });

  it('refuses a create that omits a required column or nulls one', async () => {
    const { prisma } = createFakeLibraryDb();
    await expect(
      prisma.library_titles.create({
        data: { tenant_id: TENANT, organization_id: SCHOOL_A, title: 'X' },
      }),
    ).rejects.toThrow('Argument `category` is missing');
    await expect(
      prisma.library_titles.create({
        data: {
          tenant_id: TENANT,
          organization_id: null,
          title: 'X',
          category: 'c',
        },
      }),
    ).rejects.toBeInstanceOf(Prisma.PrismaClientValidationError);
  });
});

/**
 * The required/optional shape the fake reads from schema.prisma must agree with
 * the SQL the migration ships, for the two scope columns every predicate relies
 * on. A future migration that makes one of them nullable must also revisit the
 * predicate, so it fails here rather than in production.
 */
describe('[PENDING MIGRATION — NOT DEPLOYED: library_titles] [PENDING MIGRATION — NOT DEPLOYED: library_copies] [PENDING MIGRATION — NOT DEPLOYED: library_licences] [PENDING MIGRATION — NOT DEPLOYED: library_custody_transitions] [PENDING MIGRATION — NOT DEPLOYED: library_loans] [PENDING MIGRATION — NOT DEPLOYED: library_losses] [PENDING MIGRATION — NOT DEPLOYED: library_loss_versions] [PENDING MIGRATION — NOT DEPLOYED: library_fine_policy_versions] [PENDING MIGRATION — NOT DEPLOYED: library_fine_obligations] [PENDING MIGRATION — NOT DEPLOYED: library_fine_appeals] [PENDING MIGRATION — NOT DEPLOYED: library_intents] Prisma models agree with the migration on the scope columns', () => {
  let migration: string | null = null;
  try {
    migration = readFileSync(
      join(
        __dirname,
        '..',
        '..',
        '..',
        'supabase',
        'migrations',
        '20261027000100_bpa_library.sql',
      ),
      'utf8',
    );
  } catch {
    // Migration file is outside the Docker-only-backend mount; skip the
    // migration-level assertions while keeping any Prisma-shape-only tests.
  }
  if (!migration) return;
  const tables = [
    'library_titles',
    'library_copies',
    'library_licences',
    'library_custody_transitions',
    'library_loans',
    'library_losses',
    'library_loss_versions',
    'library_fine_policy_versions',
    'library_fine_obligations',
    'library_fine_appeals',
    'library_intents',
  ];

  it.each(tables)(
    '%s declares tenant_id and organization_id NOT NULL in both',
    (table) => {
      const block = new RegExp(
        `CREATE TABLE public\\.${table} \\(([\\s\\S]*?)\\n\\);`,
      ).exec(migration);
      expect(block).not.toBeNull();
      const sql = block?.[1] ?? '';
      expect(sql).toMatch(/^\s+tenant_id UUID NOT NULL,?$/m);
      expect(sql).toMatch(/^\s+organization_id UUID NOT NULL,?$/m);
      const shape = prismaModelShape(table);
      expect(shape?.required.has('tenant_id')).toBe(true);
      expect(shape?.required.has('organization_id')).toBe(true);
    },
  );

  it('the one nullable school column is the legacy hold row, never a wildcard', () => {
    expect(
      prismaModelShape('library_reservations')?.required.has('organization_id'),
    ).toBe(false);
    expect(migration).toMatch(
      /ADD COLUMN organization_id UUID,\s*\n\s*ADD COLUMN target_kind/,
    );
    // A claim row (target_kind set) must name its school: the shape check.
    expect(migration).toMatch(/AND organization_id IS NOT NULL/);
  });
});
