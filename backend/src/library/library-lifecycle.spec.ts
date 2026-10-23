import type { ReviewLibraryLossDto } from './dto/library.dto';
import { libraryFakeClock } from '../../test/support/library-fake-clock';
import { Test, TestingModule } from '@nestjs/testing';
import {
  ConflictException,
  ForbiddenException,
  GoneException,
  Logger,
  NotFoundException,
  ServiceUnavailableException,
  UnprocessableEntityException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { LibraryService } from './library.service';
import { LibraryBooksService } from './library-books.service';
import { LibraryCirculationService } from './library-circulation.service';
import { LibraryBorrowingsService } from './library-borrowings.service';
import { LIBRARY_SYSTEM_ACTOR_ID } from './library.helper';
import * as kernel from '../common/graph-library-policy-helper';
// The barrel re-exports with read-only bindings, so a spy goes on the concern
// module that owns the decision; every consumer still reads through the barrel.
import * as lendingKernel from '../common/graph-library-policy-lending-helper';
import * as lossKernel from '../common/graph-library-policy-loss-helper';
import {
  FAKE_HOOKS,
  FAKE_STATS,
  createFakeLibraryDb,
} from '../../test/support/library-fake-db';

// PENDING-MIGRATION-COVERAGE: library_titles @ 20261018030000_bpa_library.sql
// PENDING-MIGRATION-COVERAGE: library_copies @ 20261018030000_bpa_library.sql
// PENDING-MIGRATION-COVERAGE: library_licences @ 20261018030000_bpa_library.sql
// PENDING-MIGRATION-COVERAGE: library_custody_transitions @ 20261018030000_bpa_library.sql
// PENDING-MIGRATION-COVERAGE: library_loans @ 20261018030000_bpa_library.sql
// PENDING-MIGRATION-COVERAGE: library_losses @ 20261018030000_bpa_library.sql
// PENDING-MIGRATION-COVERAGE: library_loss_versions @ 20261018030000_bpa_library.sql
// PENDING-MIGRATION-COVERAGE: library_intents @ 20261018030000_bpa_library.sql

/**
 * Supporting cases for the converge findings of feature 23 (BPA-LIBRARY), run over
 * the shared in-memory database (which refuses what Prisma refuses). They pin the
 * lifecycle rules the anchors do not name: a lapsed hold frees the copy without the
 * sweep, the sweep is per tenant, the hold ceiling, custody that follows a
 * corrected loss, a transaction re-run after a deadlock, and the redacted
 * denial / outcome signals.
 */
describe('[PENDING MIGRATION — NOT DEPLOYED: library_titles] [PENDING MIGRATION — NOT DEPLOYED: library_copies] [PENDING MIGRATION — NOT DEPLOYED: library_licences] [PENDING MIGRATION — NOT DEPLOYED: library_custody_transitions] [PENDING MIGRATION — NOT DEPLOYED: library_loans] [PENDING MIGRATION — NOT DEPLOYED: library_losses] [PENDING MIGRATION — NOT DEPLOYED: library_loss_versions] [PENDING MIGRATION — NOT DEPLOYED: library_intents] Library lifecycle', () => {
  const TENANT = 'a0000000-0000-4000-8000-000000000001';
  const TENANT2 = 'b0000000-0000-4000-8000-000000000001';
  const S1 = 'a1000000-0000-4000-8000-000000000001';
  const S2 = 'a2000000-0000-4000-8000-000000000001';
  const S3 = 'b1000000-0000-4000-8000-000000000001';
  const LIBRARIAN = 'c1000000-0000-4000-8000-000000000001';
  const LIBRARIAN_S2 = 'c1000000-0000-4000-8000-000000000009';
  const LIBRARIAN_T2 = 'c5000000-0000-4000-8000-000000000001';
  const HEAD = 'c2000000-0000-4000-8000-000000000001';
  const DUAL = 'c1000000-0000-4000-8000-000000000002';
  const LEARNER_USER = 'c3000000-0000-4000-8000-000000000001';
  const LEARNER2_USER = 'c3000000-0000-4000-8000-000000000002';
  const LEARNER_T2_USER = 'c3000000-0000-4000-8000-000000000009';
  const LEARNER = '51000000-0000-4000-8000-000000000001';
  const LEARNER2 = '51000000-0000-4000-8000-000000000002';
  const LEARNER_T2 = '51000000-0000-4000-8000-000000000009';
  const librarian = { tenantId: TENANT, userId: LIBRARIAN };
  const librarianS2 = { tenantId: TENANT, userId: LIBRARIAN_S2 };
  const librarianT2 = { tenantId: TENANT2, userId: LIBRARIAN_T2 };
  const head = { tenantId: TENANT, userId: HEAD };
  const dual = { tenantId: TENANT, userId: DUAL };
  const learner = { tenantId: TENANT, userId: LEARNER_USER };
  const learner2 = { tenantId: TENANT, userId: LEARNER2_USER };
  const learnerT2 = { tenantId: TENANT2, userId: LEARNER_T2_USER };
  const START = new Date('2026-05-04T08:00:00.000Z');
  const DAY = 86_400_000;
  const CLOCK = libraryFakeClock(START);
  const at = (ms: number) => new Date(START.getTime() + ms).toISOString();

  let db: ReturnType<typeof createFakeLibraryDb>;
  let service: LibraryService;
  let counter = 0;
  let warnings: string[];
  let lines: string[];
  const intent = () =>
    `e0000000-0000-4000-8000-${String(++counter).padStart(12, '0')}`;
  const rows = (
    table: keyof ReturnType<typeof createFakeLibraryDb>['tables'],
  ) => db.tables[table].rows;
  const whereTenant = (args: unknown): unknown => {
    const where: unknown =
      typeof args === 'object' && args !== null
        ? Reflect.get(args, 'where')
        : undefined;
    return typeof where === 'object' && where !== null
      ? Reflect.get(where, 'tenant_id')
      : undefined;
  };
  const missing = (what: string, id: string): never => {
    throw new Error(`${what} ${id} is not in the fake database`);
  };
  const copyRow = (id: string) =>
    rows('library_copies').find((row) => row.id === id) ?? missing('copy', id);
  const moves = (copyId: string) =>
    rows('library_custody_transitions').filter(
      (row) => row.target_id === copyId && row.outcome === 'COMMITTED',
    );

  beforeEach(async () => {
    jest.useFakeTimers(CLOCK);
    counter = 0;
    FAKE_HOOKS.yieldOps = false;
    FAKE_STATS.deadlocks = 0;
    warnings = [];
    lines = [];
    jest
      .spyOn(Logger.prototype, 'warn')
      .mockImplementation((message: unknown) => {
        warnings.push(String(message));
      });
    jest
      .spyOn(Logger.prototype, 'log')
      .mockImplementation((message: unknown) => {
        lines.push(String(message));
      });
    const role = (
      user_id: string,
      tenant_id: string,
      organization_id: string,
      r: string,
    ) => ({ user_id, tenant_id, organization_id, role: r });
    db = createFakeLibraryDb({
      tenants: [
        { id: TENANT, currency: 'KES', timezone: 'Africa/Nairobi' },
        { id: TENANT2, currency: 'UGX', timezone: 'Africa/Kampala' },
      ],
      organizations: [
        { id: S1, tenant_id: TENANT, type: 'school' },
        { id: S2, tenant_id: TENANT, type: 'school' },
        { id: S3, tenant_id: TENANT2, type: 'school' },
      ],
      students: [
        {
          id: LEARNER,
          tenant_id: TENANT,
          organization_id: S1,
          profile_id: LEARNER_USER,
        },
        {
          id: LEARNER2,
          tenant_id: TENANT,
          organization_id: S1,
          profile_id: LEARNER2_USER,
        },
        {
          id: LEARNER_T2,
          tenant_id: TENANT2,
          organization_id: S3,
          profile_id: LEARNER_T2_USER,
        },
      ],
      user_roles: [
        role(LIBRARIAN, TENANT, S1, 'librarian'),
        role(LIBRARIAN_S2, TENANT, S2, 'librarian'),
        role(LIBRARIAN_T2, TENANT2, S3, 'librarian'),
        role(HEAD, TENANT, S1, 'principal'),
        role(DUAL, TENANT, S1, 'librarian'),
        role(DUAL, TENANT, S1, 'principal'),
        role(LEARNER_USER, TENANT, S1, 'student'),
        role(LEARNER2_USER, TENANT, S1, 'student'),
        role(LEARNER_T2_USER, TENANT2, S3, 'student'),
      ],
    });
    const moduleRef: TestingModule = await Test.createTestingModule({
      providers: [
        LibraryService,
        LibraryBooksService,
        LibraryCirculationService,
        LibraryBorrowingsService,
        { provide: PrismaService, useValue: db.prisma },
      ],
    }).compile();
    service = moduleRef.get(LibraryService);
  });

  afterEach(() => {
    jest.restoreAllMocks();
    jest.useRealTimers();
    FAKE_HOOKS.yieldOps = false;
  });

  const newTitle = (actor = librarian) =>
    service.createTitle(actor, {
      intent_id: intent(),
      title: 'Things Fall Apart',
      category: 'fiction',
    });
  const newCopy = (titleId: string, identifier: string, actor = librarian) =>
    service.registerCopy(actor, {
      intent_id: intent(),
      title_id: titleId,
      copy_identifier: identifier,
    });
  const hold = (
    actor: any,
    targetKind: 'COPY' | 'LICENCE',
    targetId: string,
    extra: Record<string, unknown> = {},
  ) =>
    service.reserve(actor, {
      intent_id: intent(),
      target_kind: targetKind,
      target_id: targetId,
      expires_at: at(2 * DAY),
      ...extra,
    });
  const lend = (
    copyId: string,
    borrowerId = LEARNER,
    extra: Record<string, unknown> = {},
    actor: any = librarian,
  ) =>
    service.commitLoan(actor, {
      intent_id: intent(),
      copy_id: copyId,
      borrower_type: 'student',
      borrower_id: borrowerId,
      due_on: '2026-05-18',
      ...extra,
    });
  const refusalOf = async (work: Promise<unknown>): Promise<any> => {
    try {
      await work;
    } catch (error) {
      return error;
    }
    throw new Error('expected a refusal');
  };
  const denials = () =>
    warnings
      .filter((line) => line.startsWith('{'))
      .map((line) => JSON.parse(line))
      .filter((line) => line.event === 'library.access.denied');
  const operations = () =>
    lines
      .filter((line) => line.startsWith('{'))
      .map((line) => JSON.parse(line))
      .filter((line) => line.event === 'library.operation');

  // -------------------------------------------------------------------------
  describe('a lapsed hold frees the copy without waiting for the sweep (FR-019)', () => {
    it('shows the copy as available, lends it to another borrower, and releases the hold exactly once', async () => {
      const title = await newTitle();
      const copy = await newCopy(title.id, 'C-001');
      const reservation = await hold(learner, 'COPY', copy.id);
      const shelf = async () =>
        (await service.listTitles(librarian, {})).data[0].availability;
      expect(await shelf()).toMatchObject({ available: 0, reserved: 1 });

      jest.setSystemTime(START.getTime() + 3 * DAY); // the hold lapsed; no sweep ran

      // Read-side derivation: the catalogue stops showing the copy as reserved
      // and writes nothing.
      expect(await shelf()).toMatchObject({
        available: 1,
        reserved: 0,
        circulating: 1,
      });
      expect(copyRow(copy.id).custody_state).toBe('RESERVED');
      expect(rows('library_reservations')[0].status).toBe('active');

      // A desk loan to somebody else is no longer refused as "reserved for other".
      const loan = await lend(copy.id, LEARNER2);
      expect(loan).toMatchObject({ copy_id: copy.id, borrower_id: LEARNER2 });
      expect(copyRow(copy.id).custody_state).toBe('ON_LOAN');
      expect(
        rows('library_reservations').find((r) => r.id === reservation.id),
      ).toMatchObject({ status: 'expired' });
      // The release is a system act recorded once, then the loan.
      expect(moves(copy.id).map((m) => [m.event, m.to_state])).toEqual([
        ['REGISTER', 'AVAILABLE'],
        ['RESERVE', 'RESERVED'],
        ['RELEASE', 'AVAILABLE'],
        ['LOAN', 'ON_LOAN'],
      ]);
      expect(moves(copy.id).find((m) => m.event === 'RELEASE')?.actor_id).toBe(
        LIBRARY_SYSTEM_ACTOR_ID,
      );
      expect(
        rows('audit_logs').filter(
          (row) => row.action === 'library.reservation.expired',
        ),
      ).toHaveLength(1);
      // The sweep that runs afterwards finds nothing left to release.
      await expect(service.expireReservations()).resolves.toBe(0);
    });

    it("expires the holder's own lapsed hold before a fresh reservation of the same copy", async () => {
      const title = await newTitle();
      const copy = await newCopy(title.id, 'C-001');
      const stale = await hold(learner, 'COPY', copy.id);
      jest.setSystemTime(START.getTime() + 3 * DAY); // the hold lapsed; no sweep ran

      const fresh = await hold(learner, 'COPY', copy.id, {
        expires_at: at(5 * DAY),
      });

      expect(fresh.id).not.toBe(stale.id);
      const held = rows('library_reservations');
      expect(held.find((r) => r.id === stale.id)).toMatchObject({
        status: 'expired',
      });
      expect(held.find((r) => r.id === fresh.id)).toMatchObject({
        status: 'active',
      });
      expect(held.filter((r) => r.status === 'active')).toHaveLength(1);
      expect(moves(copy.id).map((m) => [m.event, m.to_state])).toEqual([
        ['REGISTER', 'AVAILABLE'],
        ['RESERVE', 'RESERVED'],
        ['RELEASE', 'AVAILABLE'],
        ['RESERVE', 'RESERVED'],
      ]);
    });

    it('re-reads the copy under the reservation transaction and refuses one that was lent meanwhile', async () => {
      const title = await newTitle();
      const copy = await newCopy(title.id, 'C-001');
      await lend(copy.id, LEARNER2);

      const refused = await refusalOf(hold(learner, 'COPY', copy.id));

      expect(refused.response.code).toBe('LIBRARY.CUSTODY.COPY_UNAVAILABLE');
      expect(copyRow(copy.id).custody_state).toBe('ON_LOAN');
      expect(rows('library_reservations')).toHaveLength(0);
    });

    it('refuses to hold a RETIRED copy and leaves it retired', async () => {
      const title = await newTitle();
      const copy = await newCopy(title.id, 'C-001');
      await service.retireCopy(librarian, copy.id, {
        intent_id: intent(),
        expected_version: 1,
        reason: 'Withdrawn from the shelf',
      });
      expect(copyRow(copy.id).custody_state).toBe('RETIRED');

      const refused = await refusalOf(hold(learner, 'COPY', copy.id));

      expect(refused.response.code).toBe('LIBRARY.CUSTODY.COPY_UNAVAILABLE');
      expect(copyRow(copy.id).custody_state).toBe('RETIRED');
      expect(rows('library_reservations')).toHaveLength(0);
    });

    /** `count` reserved copies of one title, the first and last by id holding a lapsed hold. */
    async function reservedShelf(count: number) {
      const title = await newTitle();
      const copies: string[] = [];
      for (let n = 0; n < count; n += 1) {
        const copy = await db.prisma.library_copies.create({
          data: {
            tenant_id: TENANT,
            organization_id: S1,
            title_id: title.id,
            copy_identifier: `P-${n}`,
            custody_state: 'RESERVED',
          },
        });
        copies.push(copy.id);
      }
      // The derivation reads the copies in id order, a page at a time.
      const ordered = [...copies].sort();
      const lapsedIds = new Set([ordered[0], ordered[ordered.length - 1]]);
      for (const id of copies) {
        await db.prisma.library_reservations.create({
          data: {
            tenant_id: TENANT,
            organization_id: S1,
            target_kind: 'COPY',
            target_id: id,
            status: 'active',
            expiry_date: new Date(
              START.getTime() + (lapsedIds.has(id) ? -DAY : DAY),
            ),
            intent_id: intent(),
          },
        });
      }
      return async () =>
        (await service.listTitles(librarian, {})).data[0].availability;
    }

    it('counts lapsed holds on every page when one title has more reserved copies than a page', async () => {
      // 501 copies: the lapsed holds sit on the first page and on the second.
      const shelf = await reservedShelf(501);
      expect(await shelf()).toMatchObject({ available: 2, reserved: 499 });
    });

    it('stops reading holds at the scan cap, so a copy beyond it stays reserved and is never shown available wrongly', async () => {
      // 5,001 copies: the page that would hold the last one is past the cap.
      const shelf = await reservedShelf(5001);
      expect(await shelf()).toMatchObject({ available: 1, reserved: 5000 });
    });

    it('refuses the lapsed holder a loan on the stale reservation, and the copy stays lendable', async () => {
      const title = await newTitle();
      const copy = await newCopy(title.id, 'C-001');
      const reservation = await hold(learner, 'COPY', copy.id);
      jest.setSystemTime(START.getTime() + 3 * DAY);

      const stale = await refusalOf(
        lend(copy.id, LEARNER, { reservation_id: reservation.id }),
      );
      expect(stale).toBeInstanceOf(GoneException);
      expect(stale.response.code).toBe('LIBRARY.RESERVATION.STALE');
      expect(rows('library_loans')).toHaveLength(0);

      // Without the stale reservation the same copy lends, to anyone.
      await expect(lend(copy.id, LEARNER)).resolves.toMatchObject({
        copy_id: copy.id,
      });
    });

    it('treats a legacy hold with no target as no claim, a not-found rather than a coerced empty id', async () => {
      const title = await newTitle();
      const copy = await newCopy(title.id, 'C-001');
      const reservation = await hold(learner, 'COPY', copy.id);
      const stored = rows('library_reservations').find(
        (r) => r.id === reservation.id,
      );
      if (!stored) throw new Error('reservation row missing');
      stored.target_id = null;

      const refused = await refusalOf(
        lend(copy.id, LEARNER, { reservation_id: reservation.id }),
      );
      expect(refused).toBeInstanceOf(NotFoundException);
      expect(rows('library_loans')).toHaveLength(0);
    });

    it('keeps a live hold for its holder: another borrower is still refused, and it still shows as reserved', async () => {
      const title = await newTitle();
      const copy = await newCopy(title.id, 'C-001');
      await hold(learner, 'COPY', copy.id);
      jest.setSystemTime(START.getTime() + DAY); // one day left of two

      const refused = await refusalOf(lend(copy.id, LEARNER2));
      expect(refused).toBeInstanceOf(ConflictException);
      expect(refused.response.code).toBe('LIBRARY.CUSTODY.RESERVED_FOR_OTHER');
      expect(
        (await service.listTitles(librarian, {})).data[0].availability,
      ).toMatchObject({ available: 0, reserved: 1 });
    });

    it('rejects a student withdrawn after the pre-transaction check and writes no hold', async () => {
      const title = await newTitle();
      const copy = await newCopy(title.id, 'W-001');
      const original = lendingKernel.planReservationTerms;
      // planReservationTerms runs after the borrower pre-check and before the
      // reservation transaction: the withdrawal commits in exactly that gap.
      jest
        .spyOn(lendingKernel, 'planReservationTerms')
        .mockImplementation((input) => {
          const student = rows('students').find((r) => r.id === LEARNER);
          if (!student) throw new Error('learner row missing');
          student.deleted_at = new Date(START.getTime());
          return original(input);
        });

      await expect(hold(learner, 'COPY', copy.id)).rejects.toBeInstanceOf(
        NotFoundException,
      );
      expect(rows('library_reservations')).toHaveLength(0);
      expect(copyRow(copy.id).custody_state).toBe('AVAILABLE');
    });

    it('leaves one consistent winner when a cancel and a loan race for the same hold', async () => {
      FAKE_HOOKS.yieldOps = true;
      const title = await newTitle();
      const states = new Set<string>();
      for (let round = 0; round < 30; round += 1) {
        const copy = await newCopy(title.id, `R-${round}`);
        const reservation = await hold(learner, 'COPY', copy.id);
        const settled = await Promise.allSettled([
          service.cancelReservation(learner, reservation.id, intent()),
          lend(copy.id, LEARNER, { reservation_id: reservation.id }),
        ]);
        const openLoans = rows('library_loans').filter(
          (loan) => loan.copy_id === copy.id && loan.returned_at === null,
        );
        const reservationNow = rows('library_reservations').find(
          (r) => r.id === reservation.id,
        );
        const state = copyRow(copy.id).custody_state;
        states.add(`${state}/${reservationNow?.status}/${openLoans.length}`);
        // Either the cancel won (copy free, nothing lent) or the loan won.
        expect(['AVAILABLE/cancelled/0', 'ON_LOAN/fulfilled/1']).toContain(
          `${state}/${reservationNow?.status}/${openLoans.length}`,
        );
        expect(settled.some((r) => r.status === 'fulfilled')).toBe(true);
      }
      expect(states.size).toBeGreaterThan(0);
      // Both paths take the reservation row before the copy row, so the database
      // never has to break a deadlock (the retry would hide one; this counts it).
      expect(FAKE_STATS.deadlocks).toBe(0);
    });
  });

  // -------------------------------------------------------------------------
  describe('the expiry sweep is per tenant, bounded and idempotent', () => {
    it('releases the lapsed holds of every tenant, naming the tenant on each read, and replays release nothing', async () => {
      const t1 = await newTitle();
      const c1 = await newCopy(t1.id, 'C-001');
      const t2 = await newTitle(librarianT2);
      const c2 = await newCopy(t2.id, 'C-001', librarianT2);
      await hold(learner, 'COPY', c1.id);
      await hold(learnerT2, 'COPY', c2.id);
      jest.setSystemTime(START.getTime() + 3 * DAY);

      const groupBy = jest.spyOn(db.prisma.library_reservations, 'groupBy');
      const findMany = jest.spyOn(db.prisma.library_reservations, 'findMany');
      await expect(service.expireReservations()).resolves.toBe(2);

      // Cross-tenant: one id-only discovery; every other read names its tenant.
      expect(groupBy).toHaveBeenCalledTimes(1);
      expect(groupBy.mock.calls[0][0]).toMatchObject({ by: ['tenant_id'] });
      expect(findMany.mock.calls.length).toBeGreaterThanOrEqual(2);
      for (const [args] of findMany.mock.calls) {
        expect([TENANT, TENANT2]).toContain(whereTenant(args));
      }
      expect(copyRow(c1.id).custody_state).toBe('AVAILABLE');
      expect(copyRow(c2.id).custody_state).toBe('AVAILABLE');
      expect(
        operations().filter(
          (line) => line.signal === 'library.reservation.expired',
        ),
      ).toHaveLength(2);
      await expect(service.expireReservations()).resolves.toBe(0);
      expect(
        rows('audit_logs').filter(
          (row) => row.action === 'library.reservation.expired',
        ),
      ).toHaveLength(2);
    });

    it('bounds one run per tenant and finishes the rest on the next', async () => {
      const title = await newTitle();
      for (const n of [1, 2, 3]) {
        const copy = await newCopy(title.id, `C-00${n}`);
        await hold(learner, 'COPY', copy.id);
      }
      jest.setSystemTime(START.getTime() + 3 * DAY);
      await expect(service.expireReservations(undefined, 2)).resolves.toBe(2);
      await expect(service.expireReservations(undefined, 2)).resolves.toBe(1);
      await expect(service.expireReservations(undefined, 2)).resolves.toBe(0);
    });
  });

  // -------------------------------------------------------------------------
  describe('a hold may not end arbitrarily far ahead', () => {
    const refuse = (
      days: number,
      actor: any,
      targetId: string,
      extra: Record<string, unknown> = {},
    ) =>
      refusalOf(
        service.reserve(actor, {
          intent_id: intent(),
          target_kind: 'COPY',
          target_id: targetId,
          expires_at: at(days * DAY),
          ...extra,
        }),
      );

    it('applies the self-service ceiling to a borrower holding for themselves', async () => {
      const title = await newTitle();
      const copy = await newCopy(title.id, 'C-001');
      const ceiling = kernel.LIBRARY_HOLD_CEILING_DAYS.SELF_SERVICE;
      const tooFar = await refuse(ceiling + 1, learner, copy.id);
      expect(tooFar).toBeInstanceOf(UnprocessableEntityException);
      expect(tooFar.response.code).toBe('LIBRARY.RESERVATION.EXPIRY_TOO_FAR');
      expect(rows('library_reservations')).toHaveLength(0);
      expect(copyRow(copy.id).custody_state).toBe('AVAILABLE');
      await expect(
        service.reserve(learner, {
          intent_id: intent(),
          target_kind: 'COPY',
          target_id: copy.id,
          expires_at: at(ceiling * DAY),
        }),
      ).resolves.toMatchObject({ status: 'active' });
    });

    it('lets a desk role hold for a borrower longer, but still not without end', async () => {
      const title = await newTitle();
      const copy = await newCopy(title.id, 'C-001');
      const other = await newCopy(title.id, 'C-002');
      const forLearner = {
        borrower_type: 'student' as const,
        borrower_id: LEARNER,
      };
      const desk = kernel.LIBRARY_HOLD_CEILING_DAYS.DESK;
      await expect(
        service.reserve(librarian, {
          intent_id: intent(),
          target_kind: 'COPY',
          target_id: copy.id,
          expires_at: at(desk * DAY),
          ...forLearner,
        }),
      ).resolves.toMatchObject({ status: 'active' });
      const tooFar = await refuse(desk + 1, librarian, other.id, forLearner);
      expect(tooFar.response.code).toBe('LIBRARY.RESERVATION.EXPIRY_TOO_FAR');
      expect(copyRow(other.id).custody_state).toBe('AVAILABLE');
    });
  });

  // -------------------------------------------------------------------------
  describe('custody follows a corrected loss (FR-018)', () => {
    const record = (copyId: string, extra: Record<string, unknown> = {}) =>
      service.recordLoss(librarian, {
        intent_id: intent(),
        copy_id: copyId,
        kind: 'LOST',
        notes: 'Missing at the stock check',
        ...extra,
      });
    const review = (
      lossId: string,
      extra: Pick<ReviewLibraryLossDto, 'decision'> &
        Partial<ReviewLibraryLossDto>,
    ) =>
      service.reviewLoss(head, lossId, {
        intent_id: intent(),
        expected_version: 1,
        notes: 'Investigated',
        ...extra,
      });

    it('returns a shelf copy to circulation when the loss is corrected to damage', async () => {
      const title = await newTitle();
      const copy = await newCopy(title.id, 'C-001');
      const loss = await record(copy.id);
      expect(copyRow(copy.id).custody_state).toBe('LOST');

      const corrected = await review(loss.id, {
        decision: 'CORRECT',
        corrected_kind: 'DAMAGED',
      });
      expect(corrected).toMatchObject({
        state: 'CORRECTED',
        latest_version: 2,
      });
      expect(corrected.versions.map((v: any) => v.kind)).toEqual([
        'LOST',
        'DAMAGED',
      ]);
      // Custody followed the fact, through the same compare-and-set.
      expect(copyRow(copy.id).custody_state).toBe('AVAILABLE');
      expect(moves(copy.id).map((m) => m.event)).toEqual([
        'REGISTER',
        'LOSS',
        'CORRECTION',
      ]);
      // The prior custody evidence survived the correction.
      expect(
        rows('library_loss_versions').find((v) => v.version === 2)
          ?.custody_evidence.prior,
      ).toMatchObject({ copy_state: 'AVAILABLE' });
      await expect(lend(copy.id)).resolves.toMatchObject({ copy_id: copy.id });
    });

    it('still records the correction when the copy row can no longer be read', async () => {
      // Not reachable in production (a copy is never deleted and the composite key
      // keeps it): the correction is a fact about the report and must still stand,
      // with custody simply left alone.
      const title = await newTitle();
      const copy = await newCopy(title.id, 'C-001');
      const loss = await record(copy.id);
      rows('library_copies').length = 0;
      await expect(
        review(loss.id, { decision: 'CORRECT', corrected_kind: 'DAMAGED' }),
      ).resolves.toMatchObject({ state: 'CORRECTED', latest_version: 2 });
      expect(moves(copy.id).map((m) => m.event)).toEqual(['REGISTER', 'LOSS']);
    });

    it('does not move a copy that is still out on loan; its return releases it', async () => {
      const title = await newTitle();
      const copy = await newCopy(title.id, 'C-001');
      const loan = await lend(copy.id);
      const loss = await record(copy.id, { loan_id: loan.id });
      expect(copyRow(copy.id).custody_state).toBe('LOST');

      await review(loss.id, { decision: 'CORRECT', corrected_kind: 'DAMAGED' });
      expect(copyRow(copy.id).custody_state).toBe('LOST');
      expect(moves(copy.id).map((m) => m.event)).not.toContain('CORRECTION');

      await service.recordReturn(librarian, loan.id, {
        intent_id: intent(),
      });
      expect(copyRow(copy.id).custody_state).toBe('AVAILABLE');
    });

    it('marks a damaged copy lost when the report is corrected to a loss', async () => {
      const title = await newTitle();
      const copy = await newCopy(title.id, 'C-001');
      const damage = await record(copy.id, { kind: 'DAMAGED' });
      expect(copyRow(copy.id).custody_state).toBe('AVAILABLE');

      await review(damage.id, { decision: 'CORRECT', corrected_kind: 'LOST' });
      expect(copyRow(copy.id).custody_state).toBe('LOST');
      expect(moves(copy.id).map((m) => m.event)).toEqual(['REGISTER', 'LOSS']);
    });

    it('refuses the correction, and keeps the old version, when the copy can no longer be marked lost', async () => {
      const title = await newTitle();
      const copy = await newCopy(title.id, 'C-001');
      const damage = await record(copy.id, { kind: 'DAMAGED' });
      await hold(learner, 'COPY', copy.id); // the copy is reserved now

      const refused = await refusalOf(
        review(damage.id, { decision: 'CORRECT', corrected_kind: 'LOST' }),
      );
      expect(refused).toBeInstanceOf(ConflictException);
      expect(refused.response.code).toBe('LIBRARY.LOSS.COPY_NOT_LOSSABLE');
      expect(rows('library_loss_versions')).toHaveLength(1);
      expect(rows('library_losses')[0]).toMatchObject({
        latest_version: 1,
        state: 'RECORDED',
      });
      expect(copyRow(copy.id).custody_state).toBe('RESERVED');
    });

    it('changes nothing for a confirmation, and retirement stays the exit for a copy that is gone', async () => {
      const title = await newTitle();
      const copy = await newCopy(title.id, 'C-001');
      const loss = await record(copy.id);
      await review(loss.id, { decision: 'CONFIRM' });
      expect(copyRow(copy.id).custody_state).toBe('LOST');
      expect(moves(copy.id).map((m) => m.event)).toEqual(['REGISTER', 'LOSS']);
      const retired = await service.retireCopy(librarian, copy.id, {
        intent_id: intent(),
        expected_version: 2,
        reason: 'Confirmed lost',
      });
      expect(retired).toMatchObject({ custody_state: 'RETIRED' });
    });
  });

  // -------------------------------------------------------------------------
  describe('the kernel is the gate, not a comment', () => {
    it('refuses a loss the kernel does not accept as a human act, and records nothing', async () => {
      const title = await newTitle();
      const copy = await newCopy(title.id, 'C-001');
      jest.spyOn(lossKernel, 'planLossRecord').mockReturnValueOnce({
        ok: false,
        reason: 'AUTOMATIC_LOSS_FORBIDDEN',
      });
      const refused = await refusalOf(
        service.recordLoss(librarian, {
          intent_id: intent(),
          copy_id: copy.id,
          kind: 'LOST',
          notes: 'x',
        }),
      );
      expect(refused).toBeInstanceOf(ForbiddenException);
      expect(refused.response.code).toBe(
        'LIBRARY.LOSS.AUTOMATIC_LOSS_FORBIDDEN',
      );
      expect(rows('library_losses')).toHaveLength(0);
      expect(copyRow(copy.id).custody_state).toBe('AVAILABLE');
    });

    it('releases nothing when the kernel says a reservation is no longer releasable', async () => {
      const title = await newTitle();
      const copy = await newCopy(title.id, 'C-001');
      const reservation = await hold(learner, 'COPY', copy.id);
      jest.spyOn(lendingKernel, 'planReservationRelease').mockReturnValueOnce({
        apply: false,
        createsLoan: false,
        physicalHandover: false,
      });
      const result = await service.cancelReservation(
        learner,
        reservation.id,
        intent(),
      );
      expect(result.status).toBe('active');
      expect(copyRow(copy.id).custody_state).toBe('RESERVED');
    });
  });

  // -------------------------------------------------------------------------
  describe('a transaction PostgreSQL aborts as a deadlock victim is re-run once', () => {
    const deadlock = () =>
      Object.assign(new Error('deadlock detected'), {
        code: 'P2010',
        meta: { driverAdapterError: { cause: { originalCode: '40P01' } } },
      });
    const failTransactions = (times: number, error: () => Error) => {
      const original = db.prisma.$transaction;
      let remaining = times;
      let calls = 0;
      db.prisma.$transaction = (fn: (tx: unknown) => Promise<unknown>) => {
        calls += 1;
        if (remaining-- > 0) return Promise.reject(error());
        return original(fn);
      };
      return () => calls;
    };

    it('succeeds on the second attempt with exactly one effect and one intent', async () => {
      const attempts = failTransactions(1, deadlock);
      const title = await newTitle();
      expect(title).toMatchObject({ title: 'Things Fall Apart' });
      expect(attempts()).toBe(2);
      expect(rows('library_titles')).toHaveLength(1);
      expect(rows('library_intents')).toHaveLength(1);
      expect(operations().some((line) => line.outcome === 'retried')).toBe(
        true,
      );
    });

    it('surfaces a retryable 503 after the second abort, with nothing recorded', async () => {
      const attempts = failTransactions(5, deadlock);
      const refused = await refusalOf(newTitle());
      expect(refused).toBeInstanceOf(ServiceUnavailableException);
      expect(refused.response.code).toBe('LIBRARY.TRANSACTION.RETRY');
      expect(attempts()).toBe(2);
      expect(rows('library_titles')).toHaveLength(0);
      expect(
        operations().some((line) => line.outcome === 'retry_exhausted'),
      ).toBe(true);
    });

    it('does not re-run on any other fault', async () => {
      const attempts = failTransactions(1, () => new Error('connection reset'));
      await expect(newTitle()).rejects.toThrow('connection reset');
      expect(attempts()).toBe(1);
    });
  });

  // -------------------------------------------------------------------------
  describe('denials and outcomes are signalled without a request id (FR-001, Observability)', () => {
    it('counts a missing capability, naming the capability and the tenant only', async () => {
      const title = await newTitle();
      const copy = await newCopy(title.id, 'C-001');
      await expect(lend(copy.id, LEARNER, {}, learner)).rejects.toBeInstanceOf(
        ForbiddenException,
      );
      expect(denials()).toEqual([
        {
          event: 'library.access.denied',
          operation: 'library.loan.commit',
          reason: 'CAPABILITY_MISS',
          tenant: TENANT,
          school: null,
        },
      ]);
      const text = warnings.join('\n');
      for (const id of [copy.id, LEARNER, LEARNER_USER, title.id]) {
        expect(text).not.toContain(id);
      }
    });

    it('counts a sibling-school id as a scope miss and answers the same not-found as an unknown id', async () => {
      const title = await newTitle();
      const copy = await newCopy(title.id, 'C-001');
      const retire = (actor: any, id: string) =>
        refusalOf(
          service.retireCopy(actor, id, {
            intent_id: intent(),
            expected_version: 1,
            reason: 'x',
          }),
        );
      const sibling = await retire(librarianS2, copy.id);
      const unknown = await retire(
        librarianS2,
        'ffffffff-ffff-4fff-8fff-ffffffffffff',
      );
      expect(sibling).toBeInstanceOf(NotFoundException);
      expect(sibling.message).toBe(unknown.message);
      expect(denials().map((d) => [d.operation, d.reason])).toEqual([
        ['library.copy.retire', 'SCOPE_MISS'],
        ['library.copy.retire', 'SCOPE_MISS'],
      ]);
      expect(warnings.join('\n')).not.toContain(copy.id);
      expect(copyRow(copy.id).custody_state).toBe('AVAILABLE');
    });

    it('counts a borrower who tries to cancel another borrower’s hold as a standing miss', async () => {
      const title = await newTitle();
      const copy = await newCopy(title.id, 'C-001');
      const reservation = await hold(learner, 'COPY', copy.id);
      await expect(
        service.cancelReservation(learner2, reservation.id, intent()),
      ).rejects.toBeInstanceOf(NotFoundException);
      expect(denials()).toEqual([
        expect.objectContaining({
          operation: 'library.reservation.cancel',
          reason: 'STANDING_MISS',
        }),
      ]);
      expect(rows('library_reservations')[0].status).toBe('active');
    });

    it('counts a reviewer who recorded the loss as a separation-of-duties denial', async () => {
      const title = await newTitle();
      const copy = await newCopy(title.id, 'C-001');
      // One person holds both capabilities (librarian and principal), which is
      // exactly the person who must not review their own report.
      const loss = await service.recordLoss(dual, {
        intent_id: intent(),
        copy_id: copy.id,
        kind: 'DAMAGED',
        notes: 'x',
      });
      const refused = await refusalOf(
        service.reviewLoss(dual, loss.id, {
          intent_id: intent(),
          expected_version: 1,
          decision: 'CONFIRM',
          notes: 'x',
        }),
      );
      expect(refused).toBeInstanceOf(ForbiddenException);
      expect(refused.response.code).toBe('LIBRARY.LOSS.REVIEWER_CONFLICT');
      expect(denials()).toEqual([
        {
          event: 'library.access.denied',
          operation: 'library.loss.review',
          reason: 'SEPARATION_OF_DUTIES',
          tenant: TENANT,
          school: S1,
        },
      ]);
      expect(rows('library_loss_versions')).toHaveLength(1);
    });

    it('emits the spec counters for commit, conflict, duplicate return and creation', async () => {
      const title = await newTitle();
      const copy = await newCopy(title.id, 'C-001');
      const loan = await lend(copy.id, LEARNER, { expected_version: 1 });
      await expect(
        lend(copy.id, LEARNER2, { expected_version: 1 }),
      ).rejects.toBeInstanceOf(ConflictException);
      await service.recordReturn(librarian, loan.id, {
        intent_id: intent(),
      });
      await service.recordReturn(librarian, loan.id, {
        intent_id: intent(),
      });
      await hold(learner, 'COPY', copy.id);

      const signals = operations()
        .map((line) => line.signal)
        .filter(Boolean);
      expect(signals).toEqual(
        expect.arrayContaining([
          'library.loan.committed',
          'library.loan.conflicted',
          'library.return.recorded',
          'library.return.duplicate',
          'library.reservation.created',
        ]),
      );
      for (const line of operations()) {
        expect(JSON.stringify(line)).not.toContain(copy.id);
        expect(line).toMatchObject({ tenant: TENANT, school: S1 });
      }
    });
  });
});
