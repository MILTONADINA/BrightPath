import {
  ConflictException,
  ForbiddenException,
  GoneException,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { randomUUID } from 'crypto';
import type { PrismaService } from '../prisma/prisma.service';
import { DomainException } from './errors/domain.exception';
import { ErrorCode } from './errors/error-codes';
import {
  assertLibraryBookOrganization,
  resolveLibraryActorScope,
} from '../library/library-organization-scope.helper';
import {
  withBookDerivedAvailability,
  withDerivedAvailability,
} from '../library/library-title-availability.helper';
import { retireLibraryCopy } from '../library/library-copy-retire.helper';
import { commitLibraryCopyLoan } from '../library/library-copy-loan.helper';
import { LibraryCustodyConflictException } from '../library/library-intent-conflict.helper';
import { reserveLibraryAllocation } from '../library/library-allocation-reservation.helper';
import { cancelLibraryAllocation } from '../library/library-allocation-cancel.helper';
import {
  assertLicenceCapacity,
  lockAllocationTarget,
} from '../library/library-allocation-capacity.helper';
import { returnLibraryBook } from '../library/library-return.helper';
import { recordLibraryLoss } from '../library/library-loss.helper';
import { reviewLibraryLoss } from '../library/library-loss-review.helper';
import { assessLibraryFine } from '../library/library-fine-assess.helper';
import {
  decideLibraryFineAppeal,
  fileLibraryFineAppeal,
} from '../library/library-fine-appeal.helper';

/**
 * BPA-LIBRARY D2 policy rows (features/feature-23-library.md, graph task
 * PRODUCT-D2-BPA-LIBRARY). Each case drives the real library decision helpers
 * (backend/src/library/*.helper.ts) against one in-memory Prisma fake that
 * applies the where-clauses those helpers build, models the unique indexes as
 * P2002 and keeps every row, so the asserted state is the state the helper left.
 */

type Row = Record<string, unknown>;
type Where = Record<string, unknown>;

const TENANT = 'tenant-f23';
const S1 = 'org-f23-s1';
const S2 = 'org-f23-s2';
const LIBRARIAN = 'librarian-f23';
const REVIEWER = 'reviewer-f23';
const ASSESSOR = 'assessor-f23';
const S2_LIBRARIAN = 'librarian-f23-s2';
const TITLE = 'title-f23';
const COPY = 'copy-f23-c001';
const LICENCE = 'licence-f23';
const BOOK = 'book-f23';
const STUDENT_A = 'student-f23-a';
const STUDENT_B = 'student-f23-b';
const STUDENT_S2 = 'student-f23-s2';
const POLICY = 'fine-policy-f23-v1';
const DAY = 86_400_000;

/** Relation fields the library helpers filter and include through. */
const RELATIONS: Record<string, Record<string, [string, string]>> = {
  library_borrowings: {
    library_books: ['library_books', 'book_id'],
    library_copies: ['library_copies', 'copy_id'],
  },
  library_reservations: { library_books: ['library_books', 'book_id'] },
  library_fines: { library_borrowings: ['library_borrowings', 'borrowing_id'] },
  library_licence_seats: {
    library_licences: ['library_licences', 'licence_id'],
  },
};

/** Unique indexes of the library tables, as the migrations declare them. */
const UNIQUE: Record<string, (row: Row, other: Row) => boolean> = {
  library_intents: (a, b) =>
    a.tenant_id === b.tenant_id && a.intent_id === b.intent_id,
  library_intent_conflicts: (a, b) =>
    a.tenant_id === b.tenant_id && a.intent_id === b.intent_id,
  library_copies: (a, b) =>
    a.tenant_id === b.tenant_id &&
    a.organization_id === b.organization_id &&
    a.copy_identifier === b.copy_identifier,
  // Partial unique index: one open loan per copy.
  library_borrowings: (a, b) =>
    a.copy_id != null && a.copy_id === b.copy_id && b.returned_date == null,
  // Partial unique index: one active reservation per copy.
  library_reservations: (a, b) =>
    a.copy_id != null &&
    a.copy_id === b.copy_id &&
    a.status === 'active' &&
    b.status === 'active',
  library_return_facts: (a, b) => a.borrowing_id === b.borrowing_id,
  library_loss_facts: (a, b) =>
    a.loss_id === b.loss_id && a.version === b.version,
  library_fine_appeals: (a, b) => a.fine_id === b.fine_id,
  library_fine_obligations: (a, b) => a.fine_id === b.fine_id,
  library_fine_obligation_corrections: (a, b) => a.appeal_id === b.appeal_id,
};

const CREATE_DEFAULTS: Record<string, Row> = {
  library_borrowings: { returned_date: null },
  library_licence_seats: { released_at: null },
  library_fine_appeals: {
    status: 'open',
    decided_by: null,
    decided_on: null,
    decision_reason: null,
  },
};

function p2002(table: string) {
  return new Prisma.PrismaClientKnownRequestError(
    `Unique constraint failed on ${table}`,
    { code: 'P2002', clientVersion: '5.0.0' },
  );
}

function time(value: unknown): number {
  return value instanceof Date
    ? value.getTime()
    : new Date(String(value)).getTime();
}

function buildLibraryDb() {
  const tables: Record<string, Row[]> = {};
  const rows = (name: string) => (tables[name] ??= []);

  const related = (table: string, row: Row, rel: string): Row | null => {
    const [target, fk] = RELATIONS[table][rel];
    const hit = rows(target).find((r) => r.id === row[fk]);
    return hit ? hydrate(target, hit) : null;
  };
  const hydrate = (table: string, row: Row): Row => {
    const out: Row = { ...row };
    for (const rel of Object.keys(RELATIONS[table] ?? {})) {
      out[rel] = related(table, row, rel);
    }
    return out;
  };
  const matches = (table: string, row: Row, where: Where = {}): boolean =>
    Object.entries(where).every(([key, want]) => {
      if (want === undefined) return true;
      if (key === 'OR') {
        return (want as Where[]).some((w) => matches(table, row, w));
      }
      if (key === 'AND') {
        return (want as Where[]).every((w) => matches(table, row, w));
      }
      if (RELATIONS[table]?.[key]) {
        const [target] = RELATIONS[table][key];
        const rel = related(table, row, key);
        if (want === null) return rel === null;
        const filter = want as Where;
        if ('is' in filter) {
          return rel !== null && matches(target, rel, filter.is as Where);
        }
        return rel !== null && matches(target, rel, filter);
      }
      const cell = row[key] ?? null;
      if (want === null) return cell === null;
      if (want instanceof Date)
        return cell !== null && time(cell) === want.getTime();
      if (typeof want === 'object' && !Prisma.Decimal.isDecimal(want)) {
        const op = want as Record<string, unknown>;
        if ('in' in op) return (op.in as unknown[]).includes(cell);
        if ('notIn' in op) return !(op.notIn as unknown[]).includes(cell);
        if ('not' in op)
          return op.not === null ? cell !== null : cell !== op.not;
        if ('lte' in op) return cell !== null && time(cell) <= time(op.lte);
        if ('lt' in op) return cell !== null && time(cell) < time(op.lt);
        if ('gte' in op) return cell !== null && time(cell) >= time(op.gte);
        if ('gt' in op) return cell !== null && time(cell) > time(op.gt);
        return false;
      }
      return cell === want;
    });
  const ordered = (list: Row[], orderBy?: Record<string, 'asc' | 'desc'>) => {
    if (!orderBy) return list;
    const [[field, dir]] = Object.entries(orderBy);
    return [...list].sort((a, b) =>
      dir === 'desc'
        ? Number(b[field]) - Number(a[field])
        : Number(a[field]) - Number(b[field]),
    );
  };
  const delegate = (name: string) => ({
    findUnique: async ({ where }: { where?: Where } = {}) => {
      const hit = rows(name).find((r) => matches(name, r, where));
      return hit ? hydrate(name, hit) : null;
    },
    findFirst: async ({
      where,
      orderBy,
    }: { where?: Where; orderBy?: Record<string, 'asc' | 'desc'> } = {}) => {
      const hit = ordered(
        rows(name).filter((r) => matches(name, r, where)),
        orderBy,
      )[0];
      return hit ? hydrate(name, hit) : null;
    },
    findMany: async ({
      where,
      orderBy,
    }: { where?: Where; orderBy?: Record<string, 'asc' | 'desc'> } = {}) =>
      ordered(
        rows(name).filter((r) => matches(name, r, where)),
        orderBy,
      ).map((r) => hydrate(name, r)),
    count: async ({ where }: { where?: Where } = {}) =>
      rows(name).filter((r) => matches(name, r, where)).length,
    create: async ({ data }: { data: Row }) => {
      const row: Row = {
        id: randomUUID(),
        created_at: new Date(),
        ...(CREATE_DEFAULTS[name] ?? {}),
        ...data,
      };
      const unique = UNIQUE[name];
      if (unique && rows(name).some((other) => unique(row, other))) {
        throw p2002(name);
      }
      rows(name).push(row);
      return hydrate(name, row);
    },
    updateMany: async ({ where, data }: { where: Where; data: Row }) => {
      const hit = rows(name).filter((r) => matches(name, r, where));
      hit.forEach((r) => Object.assign(r, data));
      return { count: hit.length };
    },
    aggregate: async ({ where }: { where: Where }) => ({
      _sum: {
        amount: rows(name)
          .filter((r) => matches(name, r, where))
          .reduce(
            (acc, r) => acc.plus(r.amount as Prisma.Decimal),
            new Prisma.Decimal(0),
          ),
      },
    }),
  });

  /**
   * Row locks: a `FOR UPDATE` read holds its row until the transaction ends, so
   * concurrent transactions on one row serialise as they do in PostgreSQL.
   */
  const lockQueue = new Map<string, Promise<void>>();
  const acquire = async (key: string, held: Map<string, () => void>) => {
    if (held.has(key)) return;
    const prev = lockQueue.get(key) ?? Promise.resolve();
    let release: () => void = () => undefined;
    const mine = new Promise<void>((resolve) => (release = resolve));
    lockQueue.set(
      key,
      prev.then(() => mine),
    );
    held.set(key, release);
    await prev;
  };

  /** The raw reads the helpers issue: row locks and derived availability. */
  const queryRaw = async (
    query: Prisma.Sql,
    held: Map<string, () => void> = new Map(),
  ) => {
    const sql = query.sql;
    const v = query.values;
    const lock = async (table: string) => {
      if (/FOR UPDATE/.test(sql))
        await acquire(`${table}:${String(v[0])}`, held);
      return rows(table)
        .filter((r) => r.id === v[0] && r.tenant_id === v[1])
        .map((r) => ({ id: r.id }));
    };
    if (/FROM public\.(students|staff)/.test(sql)) {
      const table = /public\.staff/.test(sql) ? 'staff' : 'students';
      await acquire(`${table}:${String(v[0])}`, held);
      return rows(table)
        .filter(
          (r) =>
            r.id === v[0] &&
            r.tenant_id === v[1] &&
            r.organization_id === v[2] &&
            r.deleted_at == null,
        )
        .map((r) => ({ id: r.id }));
    }
    if (/FROM public\.library_copies\s+WHERE id =/.test(sql)) {
      return lock('library_copies');
    }
    if (/FROM public\.library_licences/.test(sql))
      return lock('library_licences');
    if (/library_fine_policy_versions/.test(sql)) {
      await acquire(`policy:${String(v[0])}`, held);
      return [{ id: v[0] }];
    }
    if (/copies_available/.test(sql)) return availability(sql, v);
    throw new Error(`unexpected raw query: ${sql}`);
  };

  /**
   * Evaluates the derived-availability read by the predicates its SQL carries:
   * a copy is available only when every exclusion the statement names holds.
   */
  const availability = (sql: string, values: unknown[]) => {
    const excludesOpenLoan = /b\.returned_date IS NULL/.test(sql);
    const excludesActiveHold = /r\.status = 'active'/.test(sql);
    const excludesRetired = /c\.retired_at IS NULL/.test(sql);
    const tenantId = values[0];
    const titleIds = values.slice(1);
    const now = Date.now();
    return titleIds
      .map((titleId) => {
        const copies = rows('library_copies').filter(
          (c) =>
            c.tenant_id === tenantId &&
            c.title_id === titleId &&
            (!excludesRetired || c.retired_at == null),
        );
        const available = copies.filter(
          (c) =>
            c.status === 'available' &&
            !(
              excludesOpenLoan &&
              rows('library_borrowings').some(
                (b) => b.copy_id === c.id && b.returned_date == null,
              )
            ) &&
            !(
              excludesActiveHold &&
              rows('library_reservations').some(
                (r) =>
                  r.copy_id === c.id &&
                  r.status === 'active' &&
                  time(r.expiry_date) > now,
              )
            ),
        );
        return {
          title_id: titleId,
          copies_total: copies.length,
          copies_available: available.length,
        };
      })
      .filter((r) => r.copies_total > 0);
  };

  const db: Record<string, unknown> = {
    $queryRaw: (q: Prisma.Sql) => queryRaw(q),
    $transaction: async (fn: (tx: unknown) => unknown) => {
      const held = new Map<string, () => void>();
      const tx = new Proxy(
        {},
        {
          get: (_t, prop: string) =>
            prop === '$queryRaw'
              ? (q: Prisma.Sql) => queryRaw(q, held)
              : proxy[prop],
        },
      );
      try {
        return await fn(tx);
      } finally {
        held.forEach((release) => release());
      }
    },
  };
  const proxy: Record<string, unknown> = new Proxy(db, {
    get(target, prop: string) {
      if (prop in target) return target[prop];
      if (typeof prop !== 'string' || prop === 'then') return undefined;
      return (target[prop] = delegate(prop));
    },
  });
  return { db: proxy as unknown as PrismaService, rows };
}

/** A fresh school library: S1 and S2 in one tenant, a title, copy C-001, a licence. */
function seedLibrary() {
  const fake = buildLibraryDb();
  const { rows } = fake;
  rows('user_roles').push(
    {
      user_id: LIBRARIAN,
      tenant_id: TENANT,
      role: 'librarian',
      organization_id: S1,
    },
    {
      user_id: REVIEWER,
      tenant_id: TENANT,
      role: 'librarian',
      organization_id: S1,
    },
    {
      user_id: ASSESSOR,
      tenant_id: TENANT,
      role: 'librarian',
      organization_id: S1,
    },
    {
      user_id: S2_LIBRARIAN,
      tenant_id: TENANT,
      role: 'librarian',
      organization_id: S2,
    },
  );
  rows('tenants').push({ id: TENANT, timezone: 'Africa/Nairobi' });
  rows('library_titles').push({
    id: TITLE,
    tenant_id: TENANT,
    organization_id: S1,
    title: 'Atlas of Rivers',
    is_active: true,
  });
  rows('library_copies').push({
    id: COPY,
    tenant_id: TENANT,
    organization_id: S1,
    title_id: TITLE,
    copy_identifier: 'C-001',
    condition: 'good',
    status: 'available',
    custody_version: 1,
    retired_at: null,
  });
  rows('library_licences').push({
    id: LICENCE,
    tenant_id: TENANT,
    organization_id: S1,
    title_id: TITLE,
    entitlement_ref: 'ent-f23',
    concurrency_limit: 2,
    expires_at: new Date(Date.now() + 30 * DAY),
    version: 1,
  });
  for (const [id, org] of [
    [STUDENT_A, S1],
    [STUDENT_B, S1],
    [STUDENT_S2, S2],
  ]) {
    rows('students').push({
      id,
      tenant_id: TENANT,
      organization_id: org,
      deleted_at: null,
    });
  }
  rows('library_reservation_policy_versions').push({
    id: 'reservation-policy-f23-v1',
    tenant_id: TENANT,
    organization_id: S1,
    version: 1,
    hold_hours: 48,
  });
  rows('library_fine_policy_versions').push({
    id: POLICY,
    tenant_id: TENANT,
    organization_id: S1,
    version: 1,
    currency: 'KES',
    max_amount_per_source: new Prisma.Decimal('100.00'),
    appeal_window_days: 14,
    late_appeal_rule: 'refuse',
    published_by: LIBRARIAN,
  });
  return fake;
}

const loanArgs = (
  overrides: Partial<Parameters<typeof commitLibraryCopyLoan>[1]> = {},
) => ({
  copyId: COPY,
  borrowerId: STUDENT_A,
  borrowerType: 'student' as const,
  dueDate: new Date('2026-12-20T00:00:00.000Z'),
  borrowedDate: '2026-12-06',
  expectedVersion: 1,
  intentId: 'intent-loan-a',
  tenantId: TENANT,
  actorUserId: LIBRARIAN,
  ...overrides,
});

describe('Library policy helper', () => {
  it('BP-LIBRARY-CATALOGUE-AC-001 changing bibliographic metadata creates no available physical copy', async () => {
    const { db, rows } = seedLibrary();
    // Given one physical copy on loan and one active reservation of that copy.
    rows('library_copies').push({
      id: 'copy-f23-c002',
      tenant_id: TENANT,
      organization_id: S1,
      title_id: TITLE,
      copy_identifier: 'C-002',
      condition: 'good',
      status: 'available',
      custody_version: 1,
      retired_at: null,
    });
    rows('library_borrowings').push({
      id: 'loan-f23-open',
      tenant_id: TENANT,
      copy_id: COPY,
      book_id: null,
      borrower_id: STUDENT_A,
      returned_date: null,
    });
    rows('library_reservations').push({
      id: 'hold-f23-active',
      tenant_id: TENANT,
      organization_id: S1,
      copy_id: 'copy-f23-c002',
      status: 'active',
      expiry_date: new Date(Date.now() + DAY),
    });
    const before = {
      copies: rows('library_copies').length,
      licences: rows('library_licences').length,
    };
    // When the title's bibliographic metadata is revised (and carries stale counters).
    const revised = {
      id: TITLE,
      organization_id: S1,
      title: 'Atlas of Rivers, Second Edition',
      total_copies: 9,
      available_copies: 9,
    };
    const [view] = await withDerivedAvailability(db, TENANT, [revised]);
    // Then availability is derived from copies: one on loan, one reserved -> none available.
    expect(view).toEqual(
      expect.objectContaining({
        id: TITLE,
        title: 'Atlas of Rivers, Second Edition',
        copies_total: 2,
        copies_available: 0,
      }),
    );
    // A legacy book row's stale counters never surface as availability.
    const [book] = await withBookDerivedAvailability(db, TENANT, [
      { id: BOOK, title_id: TITLE, total_copies: 9, available_copies: 9 },
    ]);
    expect(book).not.toHaveProperty('available_copies');
    expect(book).toEqual(
      expect.objectContaining({ copies_total: 2, copies_available: 0 }),
    );
    // And no copy or licence was created; loan and reservation keep their references.
    expect(rows('library_copies')).toHaveLength(before.copies);
    expect(rows('library_licences')).toHaveLength(before.licences);
    expect(rows('library_borrowings')[0]).toEqual(
      expect.objectContaining({ copy_id: COPY, returned_date: null }),
    );
    expect(rows('library_reservations')[0]).toEqual(
      expect.objectContaining({ copy_id: 'copy-f23-c002', status: 'active' }),
    );
  });

  it('BP-LIBRARY-COPY-REGISTER-AC-001 duplicated copy identifiers or wrong-school acquisition cannot', async () => {
    const { db, rows } = seedLibrary();
    // Wrong-school acquisition: an S1 librarian cannot acquire into sibling S2.
    const scope = await resolveLibraryActorScope(db, TENANT, LIBRARIAN, [
      'admin',
      'librarian',
    ]);
    expect(() => assertLibraryBookOrganization(scope, S2)).toThrow(
      ForbiddenException,
    );
    expect(() => assertLibraryBookOrganization(scope, S1)).not.toThrow();
    // A duplicated identifier is refused by the copy register's unique key.
    await expect(
      (
        db as unknown as {
          library_copies: { create: (a: object) => Promise<unknown> };
        }
      ).library_copies.create({
        data: {
          tenant_id: TENANT,
          organization_id: S1,
          title_id: TITLE,
          copy_identifier: 'C-001',
        },
      }),
    ).rejects.toMatchObject({ code: 'P2002' });
    expect(rows('library_copies')).toHaveLength(1);
    // Retirement refuses while a loan bound to the copy is open; the loan stays open.
    const loan = await commitLibraryCopyLoan(db, loanArgs());
    await expect(
      retireLibraryCopy(db, {
        id: COPY,
        expectedVersion: 2,
        intentId: 'intent-retire-open',
        tenantId: TENANT,
        actorUserId: LIBRARIAN,
      }),
    ).rejects.toThrow('Copy has an open loan and cannot be retired');
    expect(rows('library_borrowings')).toEqual([
      expect.objectContaining({ id: loan.id, returned_date: null }),
    ]);
    expect(rows('library_copies')[0]).toEqual(
      expect.objectContaining({ status: 'available', custody_version: 2 }),
    );
    // After the return, retirement appends a custody event and keeps the loan history.
    rows('library_borrowings')[0].returned_date = new Date();
    const retired = await retireLibraryCopy(db, {
      id: COPY,
      expectedVersion: 2,
      intentId: 'intent-retire-closed',
      tenantId: TENANT,
      actorUserId: LIBRARIAN,
    });
    expect(retired).toEqual(
      expect.objectContaining({ status: 'retired', custody_version: 3 }),
    );
    expect(rows('library_copy_custody').map((c) => c.event)).toEqual([
      'loaned',
      'retired',
    ]);
    expect(rows('library_borrowings')).toHaveLength(1);
    // An S2 librarian cannot see or retire the S1 copy.
    await expect(
      retireLibraryCopy(db, {
        id: COPY,
        expectedVersion: 3,
        intentId: 'intent-retire-s2',
        tenantId: TENANT,
        actorUserId: S2_LIBRARIAN,
      }),
    ).rejects.toThrow(NotFoundException);
  });

  it('BP-LIBRARY-CUSTODY-AC-001 two offline borrowers claim the same copy/licence: reconciliation', async () => {
    const { db, rows } = seedLibrary();
    rows('library_licences')[0].concurrency_limit = 1;
    // Both devices synchronise their queued claims at the same time.
    const copyClaims = await Promise.allSettled([
      commitLibraryCopyLoan(db, loanArgs({ intentId: 'intent-offline-a' })),
      commitLibraryCopyLoan(
        db,
        loanArgs({ borrowerId: STUDENT_B, intentId: 'intent-offline-b' }),
      ),
    ]);
    const licenceClaims = await Promise.allSettled([
      reserveLibraryAllocation(db, {
        tenantId: TENANT,
        actorUserId: LIBRARIAN,
        kind: 'licence',
        resourceId: LICENCE,
        borrowerId: STUDENT_A,
        borrowerType: 'student',
        intentId: 'intent-offline-seat-a',
      }),
      reserveLibraryAllocation(db, {
        tenantId: TENANT,
        actorUserId: LIBRARIAN,
        kind: 'licence',
        resourceId: LICENCE,
        borrowerId: STUDENT_B,
        borrowerType: 'student',
        intentId: 'intent-offline-seat-b',
      }),
    ]);
    // Then exactly one custody transition per resource ...
    for (const settled of [copyClaims, licenceClaims]) {
      expect(settled.filter((r) => r.status === 'fulfilled')).toHaveLength(1);
      const loser = settled.find((r) => r.status === 'rejected');
      expect((loser as PromiseRejectedResult).reason).toBeInstanceOf(
        LibraryCustodyConflictException,
      );
    }
    expect(rows('library_borrowings')).toHaveLength(1);
    expect(rows('library_copy_custody').map((c) => c.event)).toEqual([
      'loaned',
    ]);
    expect(
      rows('library_reservations').filter((r) => r.licence_id === LICENCE),
    ).toHaveLength(1);
    // ... and the losing claims are preserved as CONFLICTED intents with a reason.
    expect(
      rows('library_intent_conflicts').map((c) => [c.resource_id, c.reason]),
    ).toEqual(
      expect.arrayContaining([
        [COPY, 'custody_version_changed'],
        [LICENCE, 'licence_capacity'],
      ]),
    );
    expect(rows('library_intent_conflicts')).toHaveLength(2);
    // And the return stays possible with no automatic fine or record block.
    const returned = await returnLibraryBook(
      db,
      rows('library_borrowings')[0].id as string,
      TENANT,
      { tenantWide: false, organizationIds: [S1] },
      LIBRARIAN,
    );
    expect(returned.returned_date).toEqual(expect.any(String));
    expect(rows('library_fines')).toHaveLength(0);
    expect(rows('library_loss_facts')).toHaveLength(0);
  });

  it('BP-LIBRARY-FINE-APPEAL-AC-001 a timely appeal preserves disputed value', async () => {
    const { db, rows } = seedLibrary();
    rows('library_borrowings').push({
      id: 'loan-f23-fine',
      tenant_id: TENANT,
      copy_id: COPY,
      book_id: null,
      borrower_type: 'student',
      borrower_id: STUDENT_A,
      returned_date: new Date(),
    });
    const fine = await assessLibraryFine(db, {
      tenantId: TENANT,
      actorUserId: ASSESSOR,
      loanId: 'loan-f23-fine',
      amount: '40.00',
      currency: 'KES',
      intentId: 'intent-assess',
    });
    // A timely appeal moves the fine to disputed and keeps its exact amount.
    const appeal = await fileLibraryFineAppeal(db, {
      tenantId: TENANT,
      actorUserId: LIBRARIAN,
      fineId: fine.id,
      reason: 'Returned on the due day',
      intentId: 'intent-appeal',
    });
    expect(appeal).toEqual(
      expect.objectContaining({
        timely: true,
        status: 'open',
        disputed_amount: new Prisma.Decimal('40.00'),
      }),
    );
    expect(rows('library_fines')[0]).toEqual(
      expect.objectContaining({
        status: 'disputed',
        amount: new Prisma.Decimal('40.00'),
        policy_version_id: POLICY,
      }),
    );
    // The assessor (whatever role label they hold) cannot decide the outcome.
    await expect(
      decideLibraryFineAppeal(db, {
        tenantId: TENANT,
        actorUserId: ASSESSOR,
        appealId: appeal.id,
        outcome: 'reversed',
        reason: 'self review',
        intentId: 'intent-decide-self',
      }),
    ).rejects.toThrow(ForbiddenException);
    expect(rows('library_fines')[0].status).toBe('disputed');
    // A distinct reviewer reverses with a reason: a correction is appended, nothing erased.
    const decided = await decideLibraryFineAppeal(db, {
      tenantId: TENANT,
      actorUserId: REVIEWER,
      appealId: appeal.id,
      outcome: 'reversed',
      reason: 'Return log shows on-time return',
      intentId: 'intent-decide',
    });
    expect(decided).toEqual(
      expect.objectContaining({
        status: 'reversed',
        decided_by: REVIEWER,
        decision_reason: 'Return log shows on-time return',
      }),
    );
    expect(rows('library_fines')).toHaveLength(1);
    expect(rows('library_fines')[0]).toEqual(
      expect.objectContaining({
        status: 'reversed',
        amount: new Prisma.Decimal('40.00'),
      }),
    );
    expect(rows('library_fine_obligations')).toHaveLength(1);
    expect(rows('library_fine_obligation_corrections')).toEqual([
      expect.objectContaining({ appeal_id: appeal.id }),
    ]);
    // A late appeal under the refuse rule of the actual policy is refused.
    rows('library_fines')[0].status = 'pending';
    rows('library_fines')[0].assessed_on = new Date(Date.now() - 40 * DAY);
    rows('library_fine_appeals').length = 0;
    const late = await fileLibraryFineAppeal(db, {
      tenantId: TENANT,
      actorUserId: LIBRARIAN,
      fineId: fine.id,
      reason: 'late',
      intentId: 'intent-appeal-late',
    }).catch((e: unknown) => e);
    expect(late).toBeInstanceOf(DomainException);
    expect(late).toMatchObject({
      code: ErrorCode.LIBRARY_APPEAL_WINDOW_CLOSED,
    });
  });

  it('BP-LIBRARY-FINE-ASSESS-AC-001 a loss record cannot directly mutate balance', async () => {
    const { db, rows } = seedLibrary();
    const loan = await commitLibraryCopyLoan(db, loanArgs());
    // Recording a loss writes custody facts only: no fine, no obligation.
    const loss = await recordLibraryLoss(db, {
      tenantId: TENANT,
      actorUserId: LIBRARIAN,
      copyId: COPY,
      kind: 'lost',
      expectedVersion: 2,
      borrowingId: loan.id,
      intentId: 'intent-loss',
    });
    expect(rows('library_fines')).toHaveLength(0);
    expect(rows('library_fine_obligations')).toHaveLength(0);
    // A currency other than the approved policy's is refused.
    const mismatch = await assessLibraryFine(db, {
      tenantId: TENANT,
      actorUserId: ASSESSOR,
      lossId: loss.loss_id as string,
      amount: '60.00',
      currency: 'UGX',
      intentId: 'intent-assess-ugx',
    }).catch((e: unknown) => e);
    expect(mismatch).toMatchObject({
      code: ErrorCode.LIBRARY_FINE_CURRENCY_MISMATCH,
    });
    // An explicit assessment binds currency, policy version and eligible source.
    const fine = await assessLibraryFine(db, {
      tenantId: TENANT,
      actorUserId: ASSESSOR,
      lossId: loss.loss_id as string,
      amount: '60.00',
      currency: 'KES',
      intentId: 'intent-assess-kes',
    });
    expect(fine).toEqual(
      expect.objectContaining({
        currency: 'KES',
        policy_version_id: POLICY,
        source_kind: 'loss',
        source_id: loss.loss_id,
        student_id: STUDENT_A,
        status: 'pending',
      }),
    );
    expect(rows('library_fine_obligations')).toEqual([
      expect.objectContaining({ amount_minor: 6000n, currency: 'KES' }),
    ]);
    // Remaining headroom is bound: 60 of 100 used, so 50 more is refused.
    const over = await assessLibraryFine(db, {
      tenantId: TENANT,
      actorUserId: ASSESSOR,
      lossId: loss.loss_id as string,
      amount: '50.00',
      currency: 'KES',
      intentId: 'intent-assess-over',
    }).catch((e: unknown) => e);
    expect(over).toMatchObject({
      code: ErrorCode.LIBRARY_FINE_HEADROOM_EXCEEDED,
    });
    expect(rows('library_fines')).toHaveLength(1);
    // The obligation never blocks the return.
    const returned = await returnLibraryBook(
      db,
      loan.id,
      TENANT,
      { tenantWide: false, organizationIds: [S1] },
      LIBRARIAN,
    );
    expect(returned.returned_date).toEqual(expect.any(String));
  });

  it('BP-LIBRARY-LICENCE-REGISTER-AC-001 a catalogue title or physical copy cannot imply digital use rights', async () => {
    const { db, rows } = seedLibrary();
    rows('library_licences').length = 0;
    const scope = await resolveLibraryActorScope(db, TENANT, LIBRARIAN, [
      'librarian',
    ]);
    // A title with a physical copy but no licence: a licence claim on it is absent.
    await expect(
      lockAllocationTarget(db as never, 'licence', TITLE, TENANT, scope),
    ).rejects.toThrow(NotFoundException);
    await expect(
      lockAllocationTarget(db as never, 'licence', COPY, TENANT, scope),
    ).rejects.toThrow(NotFoundException);
    expect(rows('library_reservations')).toHaveLength(0);
    // A licence with two concurrent seats: the third claimant is refused.
    rows('library_licences').push({
      id: LICENCE,
      tenant_id: TENANT,
      organization_id: S1,
      concurrency_limit: 2,
      expires_at: new Date(Date.now() + 10 * DAY),
    });
    rows('library_licence_seats').push(
      {
        id: 'seat-1',
        tenant_id: TENANT,
        licence_id: LICENCE,
        released_at: null,
      },
      {
        id: 'seat-2',
        tenant_id: TENANT,
        licence_id: LICENCE,
        released_at: null,
      },
    );
    const target = {
      expiresAt: new Date(Date.now() + 10 * DAY),
      concurrencyLimit: 2,
    };
    await expect(
      assertLicenceCapacity(db as never, LICENCE, TENANT, target, new Date()),
    ).rejects.toMatchObject({ reason: 'licence_capacity' });
    // A released seat frees capacity; an expired licence denies new access.
    rows('library_licence_seats')[0].released_at = new Date();
    await expect(
      assertLicenceCapacity(db as never, LICENCE, TENANT, target, new Date()),
    ).resolves.toBeUndefined();
    await expect(
      assertLicenceCapacity(
        db as never,
        LICENCE,
        TENANT,
        { ...target, expiresAt: new Date(Date.now() - DAY) },
        new Date(),
      ),
    ).rejects.toThrow(GoneException);
    // The held seat is preserved for its return/reconciliation.
    expect(rows('library_licence_seats')[1]).toEqual(
      expect.objectContaining({ id: 'seat-2', released_at: null }),
    );
  });

  it('BP-LIBRARY-LOAN-AC-001 concurrent checkout cannot loan the same copy twice', async () => {
    const { db, rows } = seedLibrary();
    // Two terminals commit at the same custody version.
    const settled = await Promise.allSettled([
      commitLibraryCopyLoan(db, loanArgs({ intentId: 'intent-terminal-1' })),
      commitLibraryCopyLoan(
        db,
        loanArgs({ borrowerId: STUDENT_B, intentId: 'intent-terminal-2' }),
      ),
    ]);
    expect(settled.filter((r) => r.status === 'fulfilled')).toHaveLength(1);
    expect(
      (settled.find((r) => r.status === 'rejected') as PromiseRejectedResult)
        .reason,
    ).toBeInstanceOf(ConflictException);
    expect(rows('library_borrowings')).toHaveLength(1);
    const winner = (
      settled.find((r) => r.status === 'fulfilled') as PromiseFulfilledResult<{
        id: string;
        borrower_id: string;
      }>
    ).value;
    // A delayed acknowledgement of the winner resolves the same loan identity.
    const winnerIntent =
      winner.borrower_id === STUDENT_A
        ? 'intent-terminal-1'
        : 'intent-terminal-2';
    const replay = await commitLibraryCopyLoan(
      db,
      loanArgs({ borrowerId: winner.borrower_id, intentId: winnerIntent }),
    );
    expect(replay.id).toBe(winner.id);
    expect(rows('library_borrowings')).toHaveLength(1);
    // A wrong-school borrower is refused with no claim.
    rows('library_borrowings')[0].returned_date = new Date();
    await expect(
      commitLibraryCopyLoan(
        db,
        loanArgs({
          borrowerId: STUDENT_S2,
          expectedVersion: 2,
          intentId: 'intent-wrong-school',
        }),
      ),
    ).rejects.toThrow(NotFoundException);
    // A stale reservation and a licence allocation refuse before any claim.
    rows('library_reservations').push(
      {
        id: 'hold-stale',
        tenant_id: TENANT,
        organization_id: S1,
        book_id: null,
        copy_id: COPY,
        student_id: STUDENT_A,
        staff_id: null,
        status: 'active',
        expiry_date: new Date(Date.now() - 1000),
      },
      {
        id: 'hold-licence',
        tenant_id: TENANT,
        organization_id: S1,
        book_id: null,
        licence_id: LICENCE,
        student_id: STUDENT_A,
        staff_id: null,
        status: 'active',
        expiry_date: new Date(Date.now() + DAY),
      },
    );
    await expect(
      commitLibraryCopyLoan(
        db,
        loanArgs({
          expectedVersion: 2,
          reservationId: 'hold-stale',
          intentId: 'intent-stale',
        }),
      ),
    ).rejects.toMatchObject({ status: 410 });
    await expect(
      commitLibraryCopyLoan(
        db,
        loanArgs({
          expectedVersion: 2,
          reservationId: 'hold-licence',
          intentId: 'intent-licence',
        }),
      ),
    ).rejects.toMatchObject({
      response: expect.objectContaining({ code: ErrorCode.LICENCE_MISMATCH }),
    });
    expect(rows('library_borrowings')).toHaveLength(1);
    expect(rows('library_copies')[0].custody_version).toBe(2);
  });

  it('BP-LIBRARY-LOSS-AC-001 a due-date expiry or unrecorded return cannot automatically establish', async () => {
    const { db, rows } = seedLibrary();
    const loan = await commitLibraryCopyLoan(
      db,
      loanArgs({ dueDate: new Date(Date.now() - 20 * DAY) }),
    );
    // An overdue, unreturned loan: nothing has established a loss or culpability.
    expect(loan.due_date.getTime()).toBeLessThan(Date.now());
    expect(rows('library_loss_facts')).toHaveLength(0);
    expect(rows('library_copies')[0].status).toBe('available');
    // Loss is recorded only explicitly, at the current custody version.
    await expect(
      recordLibraryLoss(db, {
        tenantId: TENANT,
        actorUserId: LIBRARIAN,
        copyId: COPY,
        kind: 'lost',
        expectedVersion: 1,
        borrowingId: loan.id,
        intentId: 'intent-loss-stale',
      }),
    ).rejects.toThrow(ConflictException);
    const recorded = await recordLibraryLoss(db, {
      tenantId: TENANT,
      actorUserId: LIBRARIAN,
      copyId: COPY,
      kind: 'lost',
      expectedVersion: 2,
      borrowingId: loan.id,
      intentId: 'intent-loss',
    });
    expect(recorded).toEqual(
      expect.objectContaining({ version: 1, event: 'recorded', kind: 'lost' }),
    );
    // The recorder cannot review their own finding.
    await expect(
      reviewLibraryLoss(db, {
        tenantId: TENANT,
        actorUserId: LIBRARIAN,
        lossId: recorded.loss_id as string,
        decision: 'confirmed',
        intentId: 'intent-review-self',
      }),
    ).rejects.toThrow(ForbiddenException);
    // A distinct reviewer's dismissal appends a version and restores the copy.
    const reviewed = await reviewLibraryLoss(db, {
      tenantId: TENANT,
      actorUserId: REVIEWER,
      lossId: recorded.loss_id as string,
      decision: 'dismissed',
      intentId: 'intent-review',
    });
    expect(reviewed).toEqual(
      expect.objectContaining({ version: 2, decision: 'dismissed' }),
    );
    expect(rows('library_loss_facts').map((f) => [f.version, f.event])).toEqual(
      [
        [1, 'recorded'],
        [2, 'reviewed'],
      ],
    );
    expect(rows('library_copy_custody').map((c) => c.event)).toEqual([
      'loaned',
      'lost',
      'restored',
    ]);
    // Financial policy stays separate: no fine was written.
    expect(rows('library_fines')).toHaveLength(0);
  });

  it('BP-LIBRARY-RESERVE-AC-001 two offline devices cannot both acquire the last reservation on sync', async () => {
    const { db, rows } = seedLibrary();
    const reserve = (borrowerId: string, intentId: string) =>
      reserveLibraryAllocation(db, {
        tenantId: TENANT,
        actorUserId: LIBRARIAN,
        kind: 'copy',
        resourceId: COPY,
        borrowerId,
        borrowerType: 'student',
        intentId,
      });
    const settled = await Promise.allSettled([
      reserve(STUDENT_A, 'intent-sync-a'),
      reserve(STUDENT_B, 'intent-sync-b'),
    ]);
    expect(settled.filter((r) => r.status === 'fulfilled')).toHaveLength(1);
    expect(
      rows('library_reservations').filter((r) => r.status === 'active'),
    ).toHaveLength(1);
    expect(rows('library_intent_conflicts')).toEqual([
      expect.objectContaining({ resource_id: COPY, reason: 'copy_reserved' }),
    ]);
    // A reservation is not a loan or a physical handover.
    expect(rows('library_borrowings')).toHaveLength(0);
    expect(rows('library_copy_custody')).toHaveLength(0);
    expect(rows('library_copies')[0].custody_version).toBe(1);
    // Cancel replay releases capacity once.
    const held = rows('library_reservations')[0];
    const cancel = (intentId: string) =>
      cancelLibraryAllocation(db, {
        tenantId: TENANT,
        actorUserId: LIBRARIAN,
        reservationId: held.id as string,
        intentId,
      });
    await cancel('intent-cancel');
    const replay = await cancel('intent-cancel');
    expect(replay).toEqual(expect.objectContaining({ status: 'cancelled' }));
    await expect(cancel('intent-cancel-2')).rejects.toThrow(ConflictException);
    // An expiry replay releases once: the expired hold flips once, a new hold is admitted.
    const next = await reserve(STUDENT_B, 'intent-next');
    rows('library_reservations').find((r) => r.id === next.id)!.expiry_date =
      new Date(Date.now() - 1000);
    const after = await reserve(STUDENT_A, 'intent-after-expiry');
    expect(after.status).toBe('active');
    expect(
      rows('library_reservations')
        .map((r) => r.status)
        .sort(),
    ).toEqual(['active', 'cancelled', 'expired']);
  });

  it('BP-LIBRARY-RETURN-AC-001 an outstanding fine cannot block recording a physical return', async () => {
    const { db, rows } = seedLibrary();
    const loan = await commitLibraryCopyLoan(db, loanArgs());
    // An outstanding fine against the borrower.
    rows('library_fines').push({
      id: 'fine-outstanding',
      tenant_id: TENANT,
      borrowing_id: loan.id,
      student_id: STUDENT_A,
      amount: new Prisma.Decimal('25.00'),
      currency: 'KES',
      status: 'pending',
    });
    const scope = { tenantWide: false, organizationIds: [S1] };
    const first = await returnLibraryBook(
      db,
      loan.id,
      TENANT,
      scope,
      LIBRARIAN,
      true,
    );
    expect(first).toEqual(
      expect.objectContaining({ id: loan.id, conditionDisputed: true }),
    );
    expect(first).not.toHaveProperty('fine_amount');
    // A duplicate return replays the first and releases availability once.
    const second = await returnLibraryBook(
      db,
      loan.id,
      TENANT,
      scope,
      LIBRARIAN,
    );
    expect(second.returned_date).toBe(first.returned_date);
    expect(second.conditionDisputed).toBe(true);
    expect(rows('library_return_facts')).toHaveLength(1);
    expect(
      rows('library_copy_custody').filter((c) => c.event === 'returned'),
    ).toHaveLength(1);
    // Loan history and the fine are preserved untouched.
    expect(rows('library_borrowings')).toHaveLength(1);
    expect(rows('library_fines')[0]).toEqual(
      expect.objectContaining({ status: 'pending' }),
    );
  });
});
