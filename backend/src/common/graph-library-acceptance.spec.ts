import {
  ConflictException,
  ForbiddenException,
  GoneException,
  NotFoundException,
  ValidationPipe,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { randomUUID } from 'crypto';
import type { PrismaService } from '../prisma/prisma.service';
import { DomainException } from './errors/domain.exception';
import { ErrorCode } from './errors/error-codes';
import { LibraryTitlesService } from '../library/library-titles.service';
import { LibraryCopiesService } from '../library/library-copies.service';
import { LibraryLicencesService } from '../library/library-licences.service';
import { LibraryLicenceSeatsService } from '../library/library-licence-seats.service';
import { LibraryAllocationReservationsService } from '../library/library-allocation-reservations.service';
import { LibraryCopyLoansService } from '../library/library-copy-loans.service';
import { LibraryBorrowingsService } from '../library/library-borrowings.service';
import { LibraryLossesService } from '../library/library-losses.service';
import { LibraryFineAppealsService } from '../library/library-fine-appeals.service';
import { LibraryCustodyConflictException } from '../library/library-intent-conflict.helper';
import {
  CreateLibraryTitleDto,
  UpdateLibraryTitleDto,
} from '../library/dto/library-title.dto';
import { RegisterLibraryCopyDto } from '../library/dto/library-copy.dto';
import {
  GrantLicenceSeatDto,
  RegisterLibraryLicenceDto,
} from '../library/dto/library-licence.dto';
import {
  CancelAllocationDto,
  LibraryReservationPolicyPublishDto,
  ReserveAllocationDto,
} from '../library/dto/library-allocation-reservation.dto';
import { CommitCopyLoanDto } from '../library/dto/library-loan.dto';
import { RecordLossDto, ReviewLossDto } from '../library/dto/library-loss.dto';
import {
  AssessFineDto,
  DecideFineAppealDto,
  FileFineAppealDto,
  PublishFinePolicyDto,
} from '../library/dto/library-fine-appeal.dto';

/**
 * BPA-LIBRARY D5 acceptance (features/feature-23-library.md, graph task
 * PRODUCT-D5-BPA-LIBRARY). Each case runs one whole Gherkin scenario across the
 * real library services, unchanged: every request body passes the production
 * ValidationPipe into its DTO, the services resolve the actor's school scope from
 * role rows, and one in-memory Prisma fake applies the where-clauses, unique
 * indexes and row locks the services rely on, so the asserted state is the
 * state the services left.
 */

type Row = Record<string, unknown>;
type Where = Record<string, unknown>;

const DAY = 86_400_000;
/** A deterministic v4-shaped UUID, as the DTOs require. */
const u = (n: number) =>
  `00000000-0000-4000-8000-${n.toString().padStart(12, '0')}`;
const TENANT = u(1);
const S1 = u(11);
const S2 = u(12);
const LIBRARIAN = u(21);
const REVIEWER = u(22);
const ASSESSOR = u(23);
const S2_LIBRARIAN = u(24);
const STUDENT_A = u(31);
const STUDENT_B = u(32);
const STUDENT_S2 = u(33);
let intentSeq = 1000;
const intent = () => u(++intentSeq);

const pipe = new ValidationPipe({
  whitelist: true,
  forbidNonWhitelisted: true,
  transform: true,
});
/** Runs a request body through the production validation pipe. */
async function body<T>(metatype: new () => T, value: object): Promise<T> {
  return (await pipe.transform(value, { type: 'body', metatype })) as T;
}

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

/** A tenant with two sibling schools, their librarians and learners; no catalogue yet. */
function world() {
  const fake = buildLibraryDb();
  const { db, rows } = fake;
  for (const [user, org] of [
    [LIBRARIAN, S1],
    [REVIEWER, S1],
    [ASSESSOR, S1],
    [S2_LIBRARIAN, S2],
  ]) {
    rows('user_roles').push({
      user_id: user,
      tenant_id: TENANT,
      role: 'librarian',
      organization_id: org,
    });
  }
  rows('tenants').push({ id: TENANT, timezone: 'Africa/Nairobi' });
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
  // Seat holders are user accounts of their school (INV-TENANCY-100).
  for (const [id, org] of [
    [STUDENT_A, S1],
    [STUDENT_B, S1],
  ]) {
    rows('profiles').push({ id, tenant_id: TENANT, organization_id: org });
  }
  const svc = {
    titles: new LibraryTitlesService(db),
    copies: new LibraryCopiesService(db),
    licences: new LibraryLicencesService(db),
    seats: new LibraryLicenceSeatsService(db),
    reservations: new LibraryAllocationReservationsService(db),
    loans: new LibraryCopyLoansService(db),
    borrowings: new LibraryBorrowingsService(db),
    losses: new LibraryLossesService(db),
    fines: new LibraryFineAppealsService(db),
  };
  const createTitle = async (title = 'Atlas of Rivers') =>
    svc.titles.createTitle(
      {
        ...(await body(CreateLibraryTitleDto, {
          intent_id: intent(),
          organization_id: S1,
          title,
          category: 'reference',
        })),
        organization_id: S1,
      },
      TENANT,
      LIBRARIAN,
    );
  const registerCopy = async (
    titleId: string,
    copyIdentifier: string,
    organizationId = S1,
    actor = LIBRARIAN,
  ) =>
    svc.copies.registerCopy(
      {
        ...(await body(RegisterLibraryCopyDto, {
          intent_id: intent(),
          organization_id: organizationId,
          title_id: titleId,
          copy_identifier: copyIdentifier,
        })),
        organization_id: organizationId,
      },
      TENANT,
      actor,
    );
  const publishHoldPolicy = async () =>
    svc.reservations.publishPolicy(
      await body(LibraryReservationPolicyPublishDto, {
        organization_id: S1,
        hold_hours: 48,
        intent_id: intent(),
      }),
      TENANT,
      LIBRARIAN,
    );
  const publishFinePolicy = async () =>
    svc.fines.publishPolicy(
      await body(PublishFinePolicyDto, {
        organization_id: S1,
        currency: 'KES',
        max_amount_per_source: '100.00',
        appeal_window_days: 14,
        late_appeal_rule: 'refuse',
        intent_id: intent(),
      }),
      TENANT,
      LIBRARIAN,
    );
  const loan = async (
    copyId: string,
    borrowerId: string,
    expectedVersion: number,
    extra: Row = {},
  ) =>
    svc.loans.commitCopyLoan(
      await body(CommitCopyLoanDto, {
        copy_id: copyId,
        borrower_id: borrowerId,
        borrower_type: 'student',
        due_date: '2026-12-31',
        expected_version: expectedVersion,
        intent_id: intent(),
        ...extra,
      }),
      TENANT,
      LIBRARIAN,
    );
  const reserve = async (
    kind: 'copy' | 'licence',
    resourceId: string,
    borrowerId: string,
    intentId = intent(),
  ) =>
    svc.reservations.reserve(
      await body(ReserveAllocationDto, {
        resource_kind: kind,
        resource_id: resourceId,
        borrower_id: borrowerId,
        borrower_type: 'student',
        intent_id: intentId,
      }),
      TENANT,
      LIBRARIAN,
    );
  return {
    db,
    rows,
    svc,
    createTitle,
    registerCopy,
    publishHoldPolicy,
    publishFinePolicy,
    loan,
    reserve,
  };
}

/** The settled outcomes of two synchronising devices, split into winner and loser. */
function outcome<T>(settled: PromiseSettledResult<T>[]) {
  const won = settled.filter(
    (r): r is PromiseFulfilledResult<T> => r.status === 'fulfilled',
  );
  const lost = settled.filter(
    (r): r is PromiseRejectedResult => r.status === 'rejected',
  );
  return { won, lost };
}

describe('Library acceptance', () => {
  it('BP-LIBRARY-CATALOGUE-AC-001 changing bibliographic metadata creates no available physical copy', async () => {
    const w = world();
    await w.publishHoldPolicy();
    // Given a title with one physical copy on loan and one active reservation.
    const title = await w.createTitle();
    const onLoan = await w.registerCopy(title.id, 'C-001');
    const held = await w.registerCopy(title.id, 'C-002');
    const loan = await w.loan(onLoan.id, STUDENT_A, 1);
    const reservation = await w.reserve('copy', held.id, STUDENT_B);
    const before = await w.svc.titles.getTitle(title.id, TENANT, LIBRARIAN);
    expect(before).toEqual(
      expect.objectContaining({ copies_total: 2, copies_available: 0 }),
    );
    // When the librarian revises the bibliographic metadata.
    const revised = await w.svc.titles.updateTitle(
      title.id,
      TENANT,
      LIBRARIAN,
      await body(UpdateLibraryTitleDto, {
        intent_id: intent(),
        title: 'Atlas of Rivers, Second Edition',
        edition: '2',
      }),
    );
    // Then no copy or licence becomes available and references are preserved.
    expect(revised.id).toBe(title.id);
    const after = await w.svc.titles.getTitle(title.id, TENANT, LIBRARIAN);
    expect(after).toEqual(
      expect.objectContaining({
        id: title.id,
        title: 'Atlas of Rivers, Second Edition',
        copies_total: 2,
        copies_available: 0,
      }),
    );
    expect(w.rows('library_copies')).toHaveLength(2);
    expect(w.rows('library_licences')).toHaveLength(0);
    expect(w.rows('library_borrowings')).toEqual([
      expect.objectContaining({
        id: loan.id,
        copy_id: onLoan.id,
        returned_date: null,
      }),
    ]);
    expect(w.rows('library_reservations')).toEqual([
      expect.objectContaining({
        id: reservation.id,
        copy_id: held.id,
        status: 'active',
      }),
    ]);
    // A copy-count key on the title request is refused at the boundary.
    await expect(
      body(UpdateLibraryTitleDto, {
        intent_id: intent(),
        available_copies: 5,
      }),
    ).rejects.toMatchObject({ status: 400 });
  });

  it('BP-LIBRARY-COPY-REGISTER-AC-001 duplicated copy identifiers or wrong-school acquisition cannot', async () => {
    const w = world();
    const title = await w.createTitle();
    const c001 = await w.registerCopy(title.id, 'C-001');
    // A duplicated identifier and a wrong-school acquisition are refused.
    await expect(w.registerCopy(title.id, 'C-001')).rejects.toThrow(
      ConflictException,
    );
    await expect(w.registerCopy(title.id, 'C-009', S2)).rejects.toThrow(
      ForbiddenException,
    );
    // The S2 librarian cannot register a copy of the S1 title in S2.
    await expect(
      w.registerCopy(title.id, 'C-010', S2, S2_LIBRARIAN),
    ).rejects.toThrow(NotFoundException);
    const view = await w.svc.titles.getTitle(title.id, TENANT, LIBRARIAN);
    expect(view).toEqual(
      expect.objectContaining({ copies_total: 1, copies_available: 1 }),
    );
    // Retirement does not silently close an outstanding loan.
    const loan = await w.loan(c001.id, STUDENT_A, 1);
    await expect(
      w.svc.copies.retireCopy(c001.id, 2, TENANT, LIBRARIAN, intent()),
    ).rejects.toThrow('Copy has an open loan and cannot be retired');
    expect(w.rows('library_borrowings')[0]).toEqual(
      expect.objectContaining({ id: loan.id, returned_date: null }),
    );
    // After the return, retirement preserves the loan history.
    await w.svc.borrowings.returnBook(loan.id, TENANT, LIBRARIAN);
    const retired = await w.svc.copies.retireCopy(
      c001.id,
      3,
      TENANT,
      LIBRARIAN,
      intent(),
    );
    expect(retired).toEqual(expect.objectContaining({ status: 'retired' }));
    expect(w.rows('library_borrowings')).toHaveLength(1);
    expect(w.rows('library_copy_custody').map((c) => c.event)).toEqual([
      'registered',
      'loaned',
      'returned',
      'retired',
    ]);
    const final = await w.svc.titles.getTitle(title.id, TENANT, LIBRARIAN);
    expect(final).toEqual(
      expect.objectContaining({ copies_total: 0, copies_available: 0 }),
    );
  });

  it('BP-LIBRARY-CUSTODY-AC-001 two offline borrowers claim the same copy/licence: reconciliation', async () => {
    const w = world();
    await w.publishHoldPolicy();
    const title = await w.createTitle();
    const copy = await w.registerCopy(title.id, 'C-001');
    const licence = await w.svc.licences.registerLicence(
      {
        ...(await body(RegisterLibraryLicenceDto, {
          intent_id: intent(),
          organization_id: S1,
          entitlement_ref: 'ent-atlas-digital',
          concurrency_limit: 1,
          expires_at: new Date(Date.now() + 30 * DAY).toISOString(),
        })),
        organization_id: S1,
      },
      TENANT,
      LIBRARIAN,
    );
    // Both devices synchronise their queued claims together.
    const copyRace = outcome(
      await Promise.allSettled([
        w.loan(copy.id, STUDENT_A, 1),
        w.loan(copy.id, STUDENT_B, 1),
      ]),
    );
    const licenceRace = outcome(
      await Promise.allSettled([
        w.reserve('licence', licence.id, STUDENT_A),
        w.reserve('licence', licence.id, STUDENT_B),
      ]),
    );
    // Then one valid custody transition each, and the conflict is preserved.
    for (const race of [copyRace, licenceRace]) {
      expect(race.won).toHaveLength(1);
      expect(race.lost).toHaveLength(1);
      expect(race.lost[0].reason).toBeInstanceOf(
        LibraryCustodyConflictException,
      );
    }
    expect(w.rows('library_borrowings')).toHaveLength(1);
    expect(
      w.rows('library_reservations').filter((r) => r.status === 'active'),
    ).toHaveLength(1);
    expect(
      w
        .rows('library_intent_conflicts')
        .map((c) => [c.resource_id, c.reason])
        .sort(),
    ).toEqual(
      [
        [copy.id, 'custody_version_changed'],
        [licence.id, 'licence_capacity'],
      ].sort(),
    );
    // And the return remains possible with no automatic fine or record block.
    const returned = await w.svc.borrowings.returnBook(
      copyRace.won[0].value.id,
      TENANT,
      LIBRARIAN,
    );
    expect(returned.returned_date).toEqual(expect.any(String));
    expect(w.rows('library_fines')).toHaveLength(0);
    expect(w.rows('library_loss_facts')).toHaveLength(0);
  });

  it('BP-LIBRARY-FINE-APPEAL-AC-001 a timely appeal preserves disputed value', async () => {
    const w = world();
    const policy = await w.publishFinePolicy();
    const title = await w.createTitle();
    const copy = await w.registerCopy(title.id, 'C-001');
    const loan = await w.loan(copy.id, STUDENT_A, 1);
    const fine = await w.svc.fines.assess(
      await body(AssessFineDto, {
        loan_id: loan.id,
        amount: '40.00',
        currency: 'KES',
        intent_id: intent(),
      }),
      TENANT,
      ASSESSOR,
    );
    // A timely appeal keeps the disputed value under the actual policy version.
    const appeal = await w.svc.fines.fileAppeal(
      fine.id,
      await body(FileFineAppealDto, {
        reason: 'Returned on the due day',
        intent_id: intent(),
      }),
      TENANT,
      LIBRARIAN,
    );
    expect(appeal).toEqual(
      expect.objectContaining({
        timely: true,
        status: 'open',
        disputed_amount: new Prisma.Decimal('40.00'),
      }),
    );
    expect(w.rows('library_fines')[0]).toEqual(
      expect.objectContaining({
        status: 'disputed',
        policy_version_id: policy.id,
        currency: 'KES',
      }),
    );
    const decide = async (actor: string, outcomeName: string) =>
      w.svc.fines.decideAppeal(
        appeal.id,
        await body(DecideFineAppealDto, {
          outcome: outcomeName,
          reason: 'Return log shows an on-time return',
          intent_id: intent(),
        }),
        TENANT,
        actor,
      );
    // The assessor's role label cannot decide the outcome; the appellant cannot either.
    await expect(decide(ASSESSOR, 'reversed')).rejects.toThrow(
      ForbiddenException,
    );
    await expect(decide(LIBRARIAN, 'reversed')).rejects.toThrow(
      ForbiddenException,
    );
    expect(w.rows('library_fines')[0].status).toBe('disputed');
    // A distinct reviewer's reasoned reversal appends a correction fact.
    const decided = await decide(REVIEWER, 'reversed');
    expect(decided).toEqual(
      expect.objectContaining({
        status: 'reversed',
        decided_by: REVIEWER,
        decision_reason: 'Return log shows an on-time return',
      }),
    );
    expect(w.rows('library_fines')).toEqual([
      expect.objectContaining({
        status: 'reversed',
        amount: new Prisma.Decimal('40.00'),
      }),
    ]);
    expect(w.rows('library_fine_obligations')).toHaveLength(1);
    expect(w.rows('library_fine_obligation_corrections')).toEqual([
      expect.objectContaining({ appeal_id: appeal.id }),
    ]);
  });

  it('BP-LIBRARY-FINE-ASSESS-AC-001 a loss record cannot directly mutate balance', async () => {
    const w = world();
    const policy = await w.publishFinePolicy();
    const title = await w.createTitle();
    const copy = await w.registerCopy(title.id, 'C-001');
    const loan = await w.loan(copy.id, STUDENT_A, 1);
    const loss = await w.svc.losses.record(
      await body(RecordLossDto, {
        copy_id: copy.id,
        kind: 'lost',
        expected_version: 2,
        loan_id: loan.id,
        intent_id: intent(),
      }),
      TENANT,
      LIBRARIAN,
    );
    // The loss record wrote no balance.
    expect(w.rows('library_fines')).toHaveLength(0);
    expect(w.rows('library_fine_obligations')).toHaveLength(0);
    const assess = async (amount: string, currency: string) =>
      w.svc.fines.assess(
        await body(AssessFineDto, {
          loss_id: loss.loss_id,
          amount,
          currency,
          intent_id: intent(),
        }),
        TENANT,
        ASSESSOR,
      );
    // Currency, policy version, eligible source and headroom are bound.
    await expect(assess('60.00', 'UGX')).rejects.toMatchObject({
      code: ErrorCode.LIBRARY_FINE_CURRENCY_MISMATCH,
    });
    const fine = await assess('60.00', 'KES');
    expect(fine).toEqual(
      expect.objectContaining({
        currency: 'KES',
        policy_version_id: policy.id,
        source_kind: 'loss',
        source_id: loss.loss_id,
        student_id: STUDENT_A,
      }),
    );
    expect(w.rows('library_fine_obligations')).toEqual([
      expect.objectContaining({ amount_minor: 6000n, currency: 'KES' }),
    ]);
    const over = await assess('50.00', 'KES').catch((e: unknown) => e);
    expect(over).toBeInstanceOf(DomainException);
    expect(over).toMatchObject({
      code: ErrorCode.LIBRARY_FINE_HEADROOM_EXCEEDED,
    });
    // The obligation never blocks the return.
    const returned = await w.svc.borrowings.returnBook(
      loan.id,
      TENANT,
      LIBRARIAN,
    );
    expect(returned.returned_date).toEqual(expect.any(String));
    expect(w.rows('library_fines')).toHaveLength(1);
  });

  it('BP-LIBRARY-LICENCE-REGISTER-AC-001 a catalogue title or physical copy cannot imply digital use rights', async () => {
    const w = world();
    await w.publishHoldPolicy();
    const title = await w.createTitle();
    const copy = await w.registerCopy(title.id, 'C-001');
    const grant = async (licenceId: string, holderId: string) => {
      const dto = await body(GrantLicenceSeatDto, {
        holder_id: holderId,
        intent_id: intent(),
      });
      return w.svc.seats.grantSeat(
        licenceId,
        dto.holder_id,
        TENANT,
        LIBRARIAN,
        dto.intent_id,
      );
    };
    // A title with a physical copy but no licence grants no digital seat.
    await expect(grant(title.id, STUDENT_A)).rejects.toThrow(NotFoundException);
    await expect(grant(copy.id, STUDENT_A)).rejects.toThrow(NotFoundException);
    expect(w.rows('library_licence_seats')).toHaveLength(0);
    // A licence with two concurrent seats and an expiry date.
    const licence = await w.svc.licences.registerLicence(
      {
        ...(await body(RegisterLibraryLicenceDto, {
          intent_id: intent(),
          organization_id: S1,
          entitlement_ref: 'ent-atlas-digital',
          concurrency_limit: 2,
          expires_at: new Date(Date.now() + 10 * DAY).toISOString(),
        })),
        organization_id: S1,
      },
      TENANT,
      LIBRARIAN,
    );
    const first = await grant(licence.id, STUDENT_A);
    await grant(licence.id, STUDENT_B);
    // Exhausted capacity denies new access ...
    await expect(grant(licence.id, STUDENT_A)).rejects.toThrow(
      'Licence seats are exhausted',
    );
    await expect(w.reserve('licence', licence.id, STUDENT_A)).rejects.toThrow(
      ConflictException,
    );
    // ... and so does expiry, while the held seat can still be returned.
    w.rows('library_licences')[0].expires_at = new Date(Date.now() - DAY);
    await expect(grant(licence.id, STUDENT_A)).rejects.toThrow(
      'Licence is not active',
    );
    await expect(w.reserve('licence', licence.id, STUDENT_A)).rejects.toThrow(
      GoneException,
    );
    const released = await w.svc.seats.releaseSeat(
      first.id,
      TENANT,
      LIBRARIAN,
      intent(),
    );
    expect(released.released_at).toEqual(expect.any(Date));
    expect(w.rows('library_licence_seats')).toHaveLength(2);
  });

  it('BP-LIBRARY-LOAN-AC-001 concurrent checkout cannot loan the same copy twice', async () => {
    const w = world();
    await w.publishHoldPolicy();
    const title = await w.createTitle();
    const copy = await w.registerCopy(title.id, 'C-001');
    const intents = { [STUDENT_A]: intent(), [STUDENT_B]: intent() };
    // Two checkout terminals commit at the same custody version.
    const race = outcome(
      await Promise.allSettled([
        w.loan(copy.id, STUDENT_A, 1, { intent_id: intents[STUDENT_A] }),
        w.loan(copy.id, STUDENT_B, 1, { intent_id: intents[STUDENT_B] }),
      ]),
    );
    expect(race.won).toHaveLength(1);
    expect(race.lost[0].reason).toBeInstanceOf(ConflictException);
    expect(w.rows('library_borrowings')).toHaveLength(1);
    const winner = race.won[0].value;
    // A delayed acknowledgement of the winning terminal resolves the same loan.
    const replay = await w.loan(copy.id, winner.borrower_id, 1, {
      intent_id: intents[winner.borrower_id],
    });
    expect(replay.id).toBe(winner.id);
    expect(w.rows('library_borrowings')).toHaveLength(1);
    await w.svc.borrowings.returnBook(winner.id, TENANT, LIBRARIAN);
    // Wrong borrower school refuses.
    await expect(w.loan(copy.id, STUDENT_S2, 3)).rejects.toThrow(
      NotFoundException,
    );
    // A stale reservation refuses (410).
    const held = await w.reserve('copy', copy.id, STUDENT_A);
    const heldRow = w
      .rows('library_reservations')
      .find((r) => r.id === held.id);
    if (heldRow) heldRow.expiry_date = new Date(Date.now() - 1000);
    await expect(
      w.loan(copy.id, STUDENT_A, 3, { reservation_id: held.id }),
    ).rejects.toMatchObject({ status: 410 });
    // A licence allocation cannot be redeemed for a physical loan.
    const licence = await w.svc.licences.registerLicence(
      {
        ...(await body(RegisterLibraryLicenceDto, {
          intent_id: intent(),
          organization_id: S1,
          entitlement_ref: 'ent-loan-mismatch',
          concurrency_limit: 1,
          expires_at: new Date(Date.now() + 10 * DAY).toISOString(),
        })),
        organization_id: S1,
      },
      TENANT,
      LIBRARIAN,
    );
    const seatHold = await w.reserve('licence', licence.id, STUDENT_A);
    await expect(
      w.loan(copy.id, STUDENT_A, 3, { reservation_id: seatHold.id }),
    ).rejects.toMatchObject({
      response: expect.objectContaining({ code: ErrorCode.LICENCE_MISMATCH }),
    });
    expect(w.rows('library_borrowings')).toHaveLength(1);
    expect(w.rows('library_copies')[0].custody_version).toBe(3);
  });

  it('BP-LIBRARY-LOSS-AC-001 a due-date expiry or unrecorded return cannot automatically establish', async () => {
    const w = world();
    const title = await w.createTitle();
    const copy = await w.registerCopy(title.id, 'C-001');
    // An overdue loan: due two weeks ago, never returned.
    const loan = await w.loan(copy.id, STUDENT_A, 1, {
      due_date: new Date(Date.now() - 14 * DAY).toISOString().slice(0, 10),
    });
    expect(new Date(String(loan.due_date)).getTime()).toBeLessThan(Date.now());
    const loans = await w.svc.borrowings.findBorrowings(TENANT, LIBRARIAN);
    expect(JSON.stringify(loans)).not.toContain('"lost"');
    expect(w.rows('library_loss_facts')).toHaveLength(0);
    expect(w.rows('library_copies')[0].status).toBe('available');
    // The librarian explicitly records the loss at the current custody version.
    const recorded = await w.svc.losses.record(
      await body(RecordLossDto, {
        copy_id: copy.id,
        kind: 'lost',
        expected_version: 2,
        loan_id: loan.id,
        intent_id: intent(),
      }),
      TENANT,
      LIBRARIAN,
    );
    const review = async (actor: string, decision: string) =>
      w.svc.losses.review(
        recorded.loss_id as string,
        await body(ReviewLossDto, { decision, intent_id: intent() }),
        TENANT,
        actor,
      );
    // Culpability needs a distinct reviewer.
    await expect(review(LIBRARIAN, 'confirmed')).rejects.toThrow(
      ForbiddenException,
    );
    const reviewed = await review(REVIEWER, 'dismissed');
    expect(reviewed).toEqual(
      expect.objectContaining({ version: 2, decision: 'dismissed' }),
    );
    // Investigation preserves prior custody evidence and separate finance.
    expect(
      w.rows('library_loss_facts').map((f) => [f.version, f.event]),
    ).toEqual([
      [1, 'recorded'],
      [2, 'reviewed'],
    ]);
    expect(w.rows('library_copy_custody').map((c) => c.event)).toEqual([
      'registered',
      'loaned',
      'lost',
      'restored',
    ]);
    expect(w.rows('library_fines')).toHaveLength(0);
  });

  it('BP-LIBRARY-RESERVE-AC-001 two offline devices cannot both acquire the last reservation on sync', async () => {
    const w = world();
    await w.publishHoldPolicy();
    const title = await w.createTitle();
    const copy = await w.registerCopy(title.id, 'C-001');
    // Two devices queued a reservation of the last copy offline and now sync.
    const race = outcome(
      await Promise.allSettled([
        w.reserve('copy', copy.id, STUDENT_A),
        w.reserve('copy', copy.id, STUDENT_B),
      ]),
    );
    expect(race.won).toHaveLength(1);
    expect(race.lost[0].reason).toBeInstanceOf(ConflictException);
    expect(w.rows('library_intent_conflicts')).toEqual([
      expect.objectContaining({
        resource_id: copy.id,
        reason: 'copy_reserved',
      }),
    ]);
    // A reservation is not a loan or a physical handover.
    expect(w.rows('library_borrowings')).toHaveLength(0);
    expect(w.rows('library_copies')[0].custody_version).toBe(1);
    expect(w.rows('library_copy_custody').map((c) => c.event)).toEqual([
      'registered',
    ]);
    // A replayed cancel releases capacity once.
    const held = race.won[0].value;
    const cancelIntent = intent();
    const cancel = async (intentId: string) =>
      w.svc.reservations.cancel(
        held.id,
        await body(CancelAllocationDto, { intent_id: intentId }),
        TENANT,
        LIBRARIAN,
      );
    await cancel(cancelIntent);
    await expect(cancel(cancelIntent)).resolves.toEqual(
      expect.objectContaining({ status: 'cancelled' }),
    );
    await expect(cancel(intent())).rejects.toThrow(ConflictException);
    // A replayed expiry releases capacity once: the next claim expires it once.
    const next = await w.reserve('copy', copy.id, STUDENT_B);
    const nextRow = w
      .rows('library_reservations')
      .find((r) => r.id === next.id);
    if (nextRow) nextRow.expiry_date = new Date(Date.now() - 1000);
    await w.reserve('copy', copy.id, STUDENT_A);
    await expect(
      w.svc.reservations.cancel(
        next.id,
        await body(CancelAllocationDto, { intent_id: intent() }),
        TENANT,
        LIBRARIAN,
      ),
    ).rejects.toThrow(ConflictException);
    expect(
      w
        .rows('library_reservations')
        .map((r) => r.status)
        .sort(),
    ).toEqual(['active', 'cancelled', 'expired']);
  });

  it('BP-LIBRARY-RETURN-AC-001 an outstanding fine cannot block recording a physical return', async () => {
    const w = world();
    await w.publishFinePolicy();
    const title = await w.createTitle();
    const copy = await w.registerCopy(title.id, 'C-001');
    const loan = await w.loan(copy.id, STUDENT_A, 1);
    // An outstanding fine for the borrower.
    await w.svc.fines.assess(
      await body(AssessFineDto, {
        loan_id: loan.id,
        amount: '25.00',
        currency: 'KES',
        intent_id: intent(),
      }),
      TENANT,
      ASSESSOR,
    );
    // The physical return is recorded regardless, with disputed condition.
    const first = await w.svc.borrowings.returnBook(
      loan.id,
      TENANT,
      LIBRARIAN,
      true,
    );
    expect(first).toEqual(
      expect.objectContaining({ id: loan.id, conditionDisputed: true }),
    );
    expect(first).not.toHaveProperty('fine_amount');
    // A duplicate return releases availability once and keeps the loan history.
    const second = await w.svc.borrowings.returnBook(
      loan.id,
      TENANT,
      LIBRARIAN,
    );
    expect(second.returned_date).toBe(first.returned_date);
    expect(second.conditionDisputed).toBe(true);
    expect(w.rows('library_return_facts')).toHaveLength(1);
    expect(
      w.rows('library_copy_custody').filter((c) => c.event === 'returned'),
    ).toHaveLength(1);
    const view = await w.svc.titles.getTitle(title.id, TENANT, LIBRARIAN);
    expect(view).toEqual(
      expect.objectContaining({ copies_total: 1, copies_available: 1 }),
    );
    expect(w.rows('library_borrowings')).toHaveLength(1);
    expect(w.rows('library_fines')[0]).toEqual(
      expect.objectContaining({ status: 'pending' }),
    );
  });
});
