import request from 'supertest';
import { readdirSync, readFileSync } from 'fs';
import { join } from 'path';
import {
  CanActivate,
  ExecutionContext,
  INestApplication,
  Logger,
  ServiceUnavailableException,
  UnauthorizedException,
  ValidationPipe,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { Test } from '@nestjs/testing';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { ParentChildGuard } from './guards/parent-child.guard';
import { ReleaseAdmissionGuard } from './guards/release-admission.guard';
import { LibraryController } from '../library/library.controller';
import { LibraryCirculationController } from '../library/library-circulation.controller';
import { LibraryStudentController } from '../library/library-student.controller';
import { LibraryFinesController } from '../library/library-fines.controller';
import { LibraryService } from '../library/library.service';
import { LibraryBooksService } from '../library/library-books.service';
import { LibraryCirculationService } from '../library/library-circulation.service';
import { LibraryBorrowingsService } from '../library/library-borrowings.service';
import {
  LIBRARY_FINE_LEDGER,
  UnavailableLibraryFineLedger,
} from '../library/library-fine-transitions.helper';
import { FeatureFlagsService } from '../feature-flags/feature-flags.service';
import {
  LIBRARY_OPERATIONS,
  isLibraryOperationAdmitted,
} from './graph-library-policy-helper';
import {
  FAKE_HOOKS,
  createFakeLibraryDb,
} from '../../test/support/library-fake-db';
import { libraryFakeClock } from '../../test/support/library-fake-clock';
import { double, present } from '../../test/support/test-double';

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

// ===========================================================================
// BPA-LIBRARY (feature 23) D5: acceptance. The real controllers, DTO pipe,
// RolesGuard, services and helpers run behind HTTP; only authentication (a
// header carrying the verified user) and the database (an in-memory stand-in
// with the migration's indexes) are substituted. Adverse cases are refused with
// the registered status and leave no partial effect; concurrency is exercised
// by genuinely interleaved requests, in stress loops.
// ===========================================================================
const TENANT = 'a0000000-0000-4000-8000-000000000001';
const S1 = 'a1000000-0000-4000-8000-000000000001';
const S2 = 'a2000000-0000-4000-8000-000000000001';
const LIBRARIAN = 'c1000000-0000-4000-8000-000000000001';
const LIBRARIAN_S2 = 'c1000000-0000-4000-8000-000000000009';
const DUAL = 'c1000000-0000-4000-8000-000000000002';
const HEAD = 'c2000000-0000-4000-8000-000000000001';
const LEARNER_USER = 'c3000000-0000-4000-8000-000000000001';
const TEACHER_USER = 'c4000000-0000-4000-8000-000000000001';
const LEARNERS = [1, 2, 3, 4].map(
  (n) => `51000000-0000-4000-8000-00000000000${n}`,
);
const LEARNER_S2 = '51000000-0000-4000-8000-000000000009';
const TEACHER = '52000000-0000-4000-8000-000000000001';
// A head and a borrower in the sibling school, tenant-wide callers (role rows with no
// school), and a second tenant with its own school, desk, head and borrower.
const HEAD_S2 = 'c2000000-0000-4000-8000-000000000009';
const LEARNER_S2_USER = 'c3000000-0000-4000-8000-000000000009';
const LIBRARIAN_TW = 'c1000000-0000-4000-8000-0000000000a1';
const HEAD_TW = 'c2000000-0000-4000-8000-0000000000a1';
const TENANT_B = 'b0000000-0000-4000-8000-000000000001';
const S_B = 'b1000000-0000-4000-8000-000000000001';
const LIBRARIAN_B = 'c1000000-0000-4000-8000-0000000000b1';
const ASSESSOR_B = 'c1000000-0000-4000-8000-0000000000b2';
const HEAD_B = 'c2000000-0000-4000-8000-0000000000b1';
const LEARNER_B_USER = 'c3000000-0000-4000-8000-0000000000b1';
const LEARNER_B = '51000000-0000-4000-8000-0000000000b1';
const START = new Date('2026-05-04T08:00:00.000Z');
const CLOCK = libraryFakeClock(START);

class AcceptanceAuthGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const http = context.switchToHttp().getRequest();
    const user = http.headers['x-test-user'];
    if (typeof user !== 'string') throw new UnauthorizedException();
    const tenant = http.headers['x-test-tenant'];
    http.user = {
      sub: user,
      userId: user,
      tenant_id: typeof tenant === 'string' ? tenant : TENANT,
    };
    return true;
  }
}

function makeLedger() {
  const refs = new Map<string, string>();
  return {
    postObligation: jest.fn(async (input: any) => {
      if (!refs.has(input.idempotencyKey))
        refs.set(input.idempotencyKey, `LED-${refs.size + 1}`);
      return { ledgerRef: refs.get(input.idempotencyKey) as string };
    }),
    holdCollection: jest.fn(async () => undefined),
    releaseHold: jest.fn(async () => undefined),
    reverseObligation: jest.fn(async (input: any) => ({
      correctionRef: `REV-${input.ledgerRef}`,
    })),
  };
}

function seedDatabase() {
  const role = (
    user_id: string,
    organization_id: string | null,
    r: string,
    tenant_id = TENANT,
  ) => ({ user_id, tenant_id, organization_id, role: r });
  return createFakeLibraryDb({
    tenants: [
      { id: TENANT, currency: 'KES', timezone: 'Africa/Nairobi' },
      { id: TENANT_B, currency: 'UGX', timezone: 'Africa/Kampala' },
    ],
    organizations: [
      { id: S1, tenant_id: TENANT, type: 'school' },
      { id: S2, tenant_id: TENANT, type: 'school' },
      { id: S_B, tenant_id: TENANT_B, type: 'school' },
    ],
    students: [
      ...LEARNERS.map((id, i) => ({
        id,
        tenant_id: TENANT,
        organization_id: S1,
        profile_id: i === 0 ? LEARNER_USER : null,
      })),
      {
        id: LEARNER_S2,
        tenant_id: TENANT,
        organization_id: S2,
        profile_id: LEARNER_S2_USER,
      },
      {
        id: LEARNER_B,
        tenant_id: TENANT_B,
        organization_id: S_B,
        profile_id: LEARNER_B_USER,
      },
    ],
    staff: [
      {
        id: TEACHER,
        tenant_id: TENANT,
        organization_id: S1,
        user_id: TEACHER_USER,
      },
    ],
    user_roles: [
      role(LIBRARIAN, S1, 'librarian'),
      role(LIBRARIAN_S2, S2, 'librarian'),
      role(DUAL, S1, 'librarian'),
      role(DUAL, S1, 'principal'),
      role(HEAD, S1, 'principal'),
      role(LEARNER_USER, S1, 'student'),
      role(TEACHER_USER, S1, 'teacher'),
      role(HEAD_S2, S2, 'principal'),
      role(LEARNER_S2_USER, S2, 'student'),
      role(LIBRARIAN_TW, null, 'librarian'),
      role(HEAD_TW, null, 'principal'),
      role(LIBRARIAN_B, S_B, 'librarian', TENANT_B),
      role(ASSESSOR_B, S_B, 'librarian', TENANT_B),
      role(HEAD_B, S_B, 'principal', TENANT_B),
      role(LEARNER_B_USER, S_B, 'student', TENANT_B),
    ],
    library_fine_policy_versions: [
      {
        tenant_id: TENANT,
        organization_id: S1,
        policy_version: '2026-T1',
        currency: 'KES',
        cap_minor: 50000,
        appeal_window_days: 7,
        late_appeal_rule: 'ACCEPT_FOR_REVIEW',
        approved_at: new Date('2026-01-05T08:00:00.000Z'),
        approved_by: HEAD,
      },
      {
        tenant_id: TENANT_B,
        organization_id: S_B,
        policy_version: '2026-T1',
        currency: 'UGX',
        cap_minor: 500000,
        appeal_window_days: 7,
        late_appeal_rule: 'ACCEPT_FOR_REVIEW',
        approved_at: new Date('2026-01-05T08:00:00.000Z'),
        approved_by: HEAD_B,
      },
    ],
  });
}

type LegacyBorrowResult = Awaited<
  ReturnType<LibraryBorrowingsService['borrowBook']>
>;
type LegacyReturnResult = Awaited<
  ReturnType<LibraryBorrowingsService['returnBook']>
>;

describe('Library acceptance', () => {
  let app: INestApplication;
  let db: ReturnType<typeof createFakeLibraryDb>;
  let ledger: ReturnType<typeof makeLedger>;
  let flags: { isEnabled: jest.Mock };
  let counter = 0;
  const intent = () =>
    `e0000000-0000-4000-8000-${String(++counter).padStart(12, '0')}`;

  async function boot(ledgerProvider: unknown = undefined) {
    // Custody mode (library.custody ON) is where the custody routes under test
    // are writable; the legacy-mode test below switches it OFF explicitly.
    flags = { isEnabled: jest.fn().mockResolvedValue(true) };
    ledger = makeLedger();
    db = seedDatabase();
    const moduleRef = await Test.createTestingModule({
      controllers: [
        LibraryController,
        LibraryCirculationController,
        LibraryStudentController,
        LibraryFinesController,
      ],
      providers: [
        LibraryService,
        LibraryBooksService,
        LibraryCirculationService,
        LibraryBorrowingsService,
        { provide: PrismaService, useValue: db.prisma },
        { provide: LIBRARY_FINE_LEDGER, useValue: ledgerProvider ?? ledger },
        // The tenant's rollout flags (library.custody). Default ON: custody mode.
        { provide: FeatureFlagsService, useValue: flags },
      ],
    })
      .overrideGuard(SupabaseGuard)
      .useClass(AcceptanceAuthGuard)
      .overrideGuard(ParentChildGuard)
      .useValue({ canActivate: () => true })
      .compile();
    app = moduleRef.createNestApplication();
    app.useGlobalPipes(
      new ValidationPipe({
        whitelist: true,
        forbidNonWhitelisted: true,
        transform: true,
      }),
    );
    await app.init();
    // Listen once up front so concurrent requests share one bound server.
    await app.listen(0);
  }

  beforeEach(async () => {
    jest.spyOn(Logger.prototype, 'log').mockImplementation(() => undefined);
    jest.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined);
    jest.useFakeTimers(CLOCK);
    counter = 0;
    FAKE_HOOKS.yieldOps = false;
    await boot();
  });

  afterEach(async () => {
    FAKE_HOOKS.yieldOps = false;
    jest.useRealTimers();
    jest.restoreAllMocks();
    await app.close();
  });

  const as = (user: string, tenant: string = TENANT) => {
    const server = () => request(app.getHttpServer());
    const caller = (call: request.Test) =>
      call.set('x-test-user', user).set('x-test-tenant', tenant);
    return {
      get: (url: string) => caller(server().get(url)),
      post: (url: string, body?: object) =>
        caller(server().post(url)).send(body),
      patch: (url: string, body?: object) =>
        caller(server().patch(url)).send(body),
      delete: (url: string) => caller(server().delete(url)),
    };
  };
  const rowsOf = (
    table: keyof ReturnType<typeof createFakeLibraryDb>['tables'],
  ) => db.tables[table].rows;
  const ok = (res: request.Response, status: number) => {
    expect({ status: res.status, body: res.body }).toMatchObject({ status });
    return res.body;
  };
  const refused = (res: request.Response, status: number, code?: string) => {
    expect({ status: res.status, code: res.body?.code }).toEqual({
      status,
      code: code ?? res.body?.code,
    });
    return res.body;
  };
  const makeTitle = async (user = LIBRARIAN, extra: object = {}) =>
    ok(
      await as(user).post('/library/titles', {
        intent_id: intent(),
        title: 'Things Fall Apart',
        category: 'fiction',
        ...extra,
      }),
      201,
    );
  const makeCopy = async (
    titleId: string,
    identifier: string,
    user = LIBRARIAN,
  ) =>
    ok(
      await as(user).post('/library/copies', {
        intent_id: intent(),
        title_id: titleId,
        copy_identifier: identifier,
      }),
      201,
    );
  const lendBody = (
    copyId: string,
    borrowerId = LEARNERS[0],
    extra: object = {},
  ) => ({
    intent_id: intent(),
    copy_id: copyId,
    borrower_type: 'student',
    borrower_id: borrowerId,
    due_on: '2026-05-18',
    ...extra,
  });
  const lend = async (
    copyId: string,
    borrowerId = LEARNERS[0],
    extra: object = {},
  ) =>
    ok(
      await as(LIBRARIAN).post(
        '/library/loans',
        lendBody(copyId, borrowerId, extra),
      ),
      201,
    );
  const shelf = async (user = LIBRARIAN) =>
    ok(await as(user).get('/library/titles'), 200).data;
  const copyRow = (id: string) =>
    present(
      rowsOf('library_copies').find((r) => r.id === id),
      `copy ${id}`,
    );
  const moves = (targetId: string, outcome = 'COMMITTED') =>
    rowsOf('library_custody_transitions').filter(
      (r) => r.target_id === targetId && r.outcome === outcome,
    );

  it('BP-LIBRARY-CATALOGUE-AC-001 changing bibliographic metadata creates no available physical copy', async () => {
    const title = await makeTitle();
    const first = await makeCopy(title.id, 'C-001');
    const second = await makeCopy(title.id, 'C-002');
    const loan = await lend(first.id);
    const hold = ok(
      await as(LIBRARIAN).post('/library/reservations', {
        intent_id: intent(),
        target_kind: 'COPY',
        target_id: second.id,
        borrower_type: 'student',
        borrower_id: LEARNERS[1],
        expires_at: '2026-05-06T08:00:00.000Z',
      }),
      201,
    );
    const before = (await shelf())[0].availability;
    expect(before).toMatchObject({
      available: 0,
      reserved: 1,
      on_loan: 1,
      circulating: 2,
    });
    const snapshot = JSON.stringify([
      rowsOf('library_copies'),
      rowsOf('library_licences'),
      rowsOf('library_loans'),
      rowsOf('library_reservations'),
      rowsOf('library_custody_transitions'),
    ]);

    const revise = (user: string, body: object, id = title.id) =>
      as(user).patch(`/library/titles/${id}`, body);
    const intentId = intent();
    const revised = ok(
      await revise(LIBRARIAN, {
        intent_id: intentId,
        expected_version: 1,
        title: 'Things Fall Apart (2nd ed.)',
      }),
      200,
    );
    expect(revised).toMatchObject({
      version: 2,
      title: 'Things Fall Apart (2nd ed.)',
    });
    // Copies, licences, loans, reservations and custody history are byte-for-byte untouched.
    expect(
      JSON.stringify([
        rowsOf('library_copies'),
        rowsOf('library_licences'),
        rowsOf('library_loans'),
        rowsOf('library_reservations'),
        rowsOf('library_custody_transitions'),
      ]),
    ).toBe(snapshot);
    expect((await shelf())[0].availability).toEqual(before);
    expect(rowsOf('library_loans')[0]).toMatchObject({
      id: loan.id,
      copy_id: first.id,
    });
    expect(rowsOf('library_reservations')[0]).toMatchObject({
      id: hold.id,
      target_id: second.id,
    });

    // A retry of the same request returns the same title and does not bump the version again.
    expect(
      ok(
        await revise(LIBRARIAN, {
          intent_id: intentId,
          expected_version: 1,
          title: 'Things Fall Apart (2nd ed.)',
        }),
        200,
      ),
    ).toMatchObject({ version: 2 });
    // Adverse: a stock field (400), a student (403), a sibling-school librarian (404), a stale edit (409).
    refused(
      await revise(LIBRARIAN, {
        intent_id: intent(),
        expected_version: 2,
        available_copies: 9,
      }),
      400,
    );
    refused(
      await revise(LEARNER_USER, {
        intent_id: intent(),
        expected_version: 2,
        title: 'x',
      }),
      403,
    );
    refused(
      await revise(LIBRARIAN_S2, {
        intent_id: intent(),
        expected_version: 2,
        title: 'x',
      }),
      404,
    );
    refused(
      await revise(LIBRARIAN, {
        intent_id: intent(),
        expected_version: 1,
        title: 'stale',
      }),
      409,
      'LIBRARY.TITLE.VERSION_STALE',
    );
    expect(rowsOf('library_titles')[0]).toMatchObject({
      title: 'Things Fall Apart (2nd ed.)',
      version: 2,
    });
    expect(rowsOf('library_copies')).toHaveLength(2);
  });

  it('BP-LIBRARY-COPY-REGISTER-AC-001 duplicated copy identifiers or wrong-school acquisition cannot', async () => {
    const title = await makeTitle();
    const foreign = await makeTitle(LIBRARIAN_S2, { title: 'Foreign' });
    const copy = await makeCopy(title.id, 'C-001');
    const register = (user: string, body: object) =>
      as(user).post('/library/copies', { intent_id: intent(), ...body });
    refused(
      await register(LIBRARIAN, {
        title_id: title.id,
        copy_identifier: 'c-001',
      }),
      409,
      'LIBRARY.COPY.DUPLICATE_IDENTIFIER',
    );
    // Wrong school: naming S2, or acquiring against an S2 title, is refused; the answer for a foreign id is uniform.
    refused(
      await register(LIBRARIAN, {
        title_id: title.id,
        copy_identifier: 'C-002',
        organization_id: S2,
      }),
      403,
    );
    expect(
      refused(
        await register(LIBRARIAN, {
          title_id: foreign.id,
          copy_identifier: 'C-003',
        }),
        404,
      ),
    ).toMatchObject({ message: 'Title not found' });
    // An identifier is unique per school, so S2 may use C-001 for itself.
    ok(
      await register(LIBRARIAN_S2, {
        title_id: foreign.id,
        copy_identifier: 'C-001',
      }),
      201,
    );
    expect(rowsOf('library_copies')).toHaveLength(2);
    expect((await shelf())[0].availability).toMatchObject({ available: 1 });

    // Twelve desks register the same identifier at once: exactly one copy exists afterwards.
    FAKE_HOOKS.yieldOps = true;
    const race = await Promise.all(
      Array.from({ length: 12 }, () =>
        register(LIBRARIAN, { title_id: title.id, copy_identifier: 'RACE-1' }),
      ),
    );
    FAKE_HOOKS.yieldOps = false;
    expect(race.filter((r) => r.status === 201)).toHaveLength(1);
    expect(race.filter((r) => r.status === 409)).toHaveLength(11);
    expect(
      rowsOf('library_copies').filter((c) => c.copy_identifier === 'RACE-1'),
    ).toHaveLength(1);

    // Retiring a copy that is on loan is refused and the loan stays open.
    const loan = await lend(copy.id);
    refused(
      await as(LIBRARIAN).post(`/library/copies/${copy.id}/retire`, {
        intent_id: intent(),
        expected_version: 2,
        reason: 'worn out',
      }),
      409,
      'LIBRARY.COPY.OPEN_LOAN',
    );
    expect(rowsOf('library_loans').find((l) => l.id === loan.id)).toMatchObject(
      { returned_at: null },
    );
    expect(copyRow(copy.id).custody_state).toBe('ON_LOAN');
  });

  it('BP-LIBRARY-CUSTODY-AC-001 two offline borrowers claim the same copy/licence: reconciliation', async () => {
    const title = await makeTitle();
    FAKE_HOOKS.yieldOps = true;
    // Thirty rounds of 2-4 devices syncing claims made against the same custody version.
    for (let round = 0; round < 30; round += 1) {
      FAKE_HOOKS.yieldOps = false;
      const copy = await makeCopy(title.id, `S-${round}`);
      FAKE_HOOKS.yieldOps = true;
      const claimants = LEARNERS.slice(0, 2 + (round % 3));
      const responses = await Promise.all(
        claimants.map((borrower) =>
          as(LIBRARIAN).post(
            '/library/loans',
            lendBody(copy.id, borrower, { expected_version: 1 }),
          ),
        ),
      );
      const winners = responses.filter((r) => r.status === 201);
      expect(winners).toHaveLength(1);
      expect(responses.filter((r) => r.status === 409)).toHaveLength(
        claimants.length - 1,
      );
      expect(
        rowsOf('library_loans').filter((l) => l.copy_id === copy.id),
      ).toHaveLength(1);
      expect(moves(copy.id).filter((m) => m.event === 'LOAN')).toHaveLength(1);
      expect(moves(copy.id, 'CONFLICTED')).toHaveLength(claimants.length - 1);
      // The conflict never becomes a fine, a loss or a block: the return still works.
      FAKE_HOOKS.yieldOps = false;
      ok(
        await as(LIBRARIAN).post(
          `/library/loans/${winners[0].body.id}/return`,
          { intent_id: intent() },
        ),
        201,
      );
      expect(copyRow(copy.id).custody_state).toBe('AVAILABLE');
    }
    expect(rowsOf('library_fine_obligations')).toHaveLength(0);
    expect(rowsOf('library_losses')).toHaveLength(0);

    // The last licence seat is arbitrated the same way.
    FAKE_HOOKS.yieldOps = false;
    const licence = ok(
      await as(LIBRARIAN).post('/library/licences', {
        intent_id: intent(),
        title_id: title.id,
        entitlement_ref: 'pub-1',
        concurrency_limit: 1,
        expires_at: '2026-12-31T00:00:00.000Z',
      }),
      201,
    );
    FAKE_HOOKS.yieldOps = true;
    const seats = await Promise.all(
      LEARNERS.slice(0, 3).map((borrower) =>
        as(LIBRARIAN).post('/library/reservations', {
          intent_id: intent(),
          target_kind: 'LICENCE',
          target_id: licence.id,
          borrower_type: 'student',
          borrower_id: borrower,
          expires_at: '2026-05-06T08:00:00.000Z',
          expected_version: 1,
        }),
      ),
    );
    FAKE_HOOKS.yieldOps = false;
    expect(seats.filter((r) => r.status === 201)).toHaveLength(1);
    expect(
      rowsOf('library_reservations').filter(
        (r) => r.target_kind === 'LICENCE' && r.status === 'active',
      ),
    ).toHaveLength(1);
    expect(moves(licence.id, 'CONFLICTED')).toHaveLength(2);
  }, 30_000);

  it('BP-LIBRARY-FINE-APPEAL-AC-001 a timely appeal preserves disputed value', async () => {
    const title = await makeTitle();
    const copy = await makeCopy(title.id, 'C-001');
    const loan = await lend(copy.id);
    const fine = ok(
      await as(DUAL).post('/library/fines', {
        intent_id: intent(),
        source_kind: 'LOAN',
        source_id: loan.id,
        amount_minor: 3000,
        currency: 'KES',
        policy_version: '2026-T1',
      }),
      201,
    );
    const day = (n: number) => new Date(START.getTime() + n * 86_400_000);

    jest.setSystemTime(day(6));
    const appealUrl = `/library/fines/${fine.id}/appeal`;
    // Only the borrower has standing.
    refused(
      await as(TEACHER_USER).post(appealUrl, {
        intent_id: intent(),
        reasoning: 'not mine',
      }),
      404,
    );
    const filed = ok(
      await as(LEARNER_USER).post(appealUrl, {
        intent_id: intent(),
        reasoning: 'I returned it on time',
      }),
      201,
    );
    expect(filed).toMatchObject({
      state: 'OPEN',
      late: false,
      disputed_amount: '30.00',
      currency: 'KES',
    });
    expect(rowsOf('library_fine_obligations')[0]).toMatchObject({
      state: 'DISPUTED',
      amount_minor: 3000,
    });
    refused(
      await as(LEARNER_USER).post(appealUrl, {
        intent_id: intent(),
        reasoning: 'again',
      }),
      409,
      'LIBRARY.APPEAL.NOT_APPEALABLE',
    );

    // A role label cannot decide, and the assessor cannot decide even with the capability.
    const decideUrl = `${appealUrl}/decision`;
    const decision = (decide = 'REVERSE') => ({
      intent_id: intent(),
      decision: decide,
      reasoning: 'Reviewed against the desk register',
    });
    refused(await as(LIBRARIAN).post(decideUrl, decision()), 403);
    refused(await as(LEARNER_USER).post(decideUrl, decision()), 403);
    refused(
      await as(DUAL).post(decideUrl, decision()),
      403,
      'LIBRARY.APPEAL.ASSESSOR_CANNOT_DECIDE',
    );
    expect(rowsOf('library_fine_appeals')[0].state).toBe('OPEN');
    // A reasoned decision by a distinct authorised reviewer appends a reversal.
    const decided = ok(await as(HEAD).post(decideUrl, decision()), 201);
    expect(decided).toMatchObject({
      state: 'DECIDED',
      decision: 'REVERSED',
      disputed_amount: '30.00',
    });
    expect(ledger.reverseObligation).toHaveBeenCalledTimes(1);
    expect(rowsOf('library_fine_obligations')[0]).toMatchObject({
      state: 'REVERSED',
      amount_minor: 3000,
      ledger_ref: 'LED-1',
    });
    expect(rowsOf('library_fine_appeals')[0]).toMatchObject({
      disputed_amount_minor: 3000,
      correction_ledger_ref: 'REV-LED-1',
      decided_by: HEAD,
    });
    // A late appeal follows the policy's own rule (accepted for review here), never a default.
    const late = ok(
      await as(DUAL).post('/library/fines', {
        intent_id: intent(),
        source_kind: 'LOAN',
        source_id: loan.id,
        amount_minor: 500,
        currency: 'KES',
        policy_version: '2026-T1',
      }),
      201,
    );
    jest.setSystemTime(day(30));
    expect(
      ok(
        await as(LEARNER_USER).post(`/library/fines/${late.id}/appeal`, {
          intent_id: intent(),
          reasoning: 'late',
        }),
        201,
      ),
    ).toMatchObject({ late: true });
  });

  it('BP-LIBRARY-FINE-ASSESS-AC-001 a loss record cannot directly mutate balance', async () => {
    const title = await makeTitle();
    const copy = await makeCopy(title.id, 'C-001');
    const loan = await lend(copy.id);
    const loss = ok(
      await as(LIBRARIAN).post('/library/losses', {
        intent_id: intent(),
        copy_id: copy.id,
        loan_id: loan.id,
        kind: 'LOST',
        notes: 'Reported lost',
      }),
      201,
    );
    expect(rowsOf('library_fine_obligations')).toHaveLength(0);
    expect(ledger.postObligation).not.toHaveBeenCalled();

    const assess = (body: object, user = LIBRARIAN) =>
      as(user).post('/library/fines', {
        intent_id: intent(),
        source_kind: 'LOSS',
        source_id: loss.id,
        amount_minor: 3000,
        currency: 'KES',
        policy_version: '2026-T1',
        ...body,
      });
    refused(await assess({}), 422, 'LIBRARY.FINE.SOURCE_NOT_ELIGIBLE');
    ok(
      await as(HEAD).post(`/library/losses/${loss.id}/review`, {
        intent_id: intent(),
        expected_version: 1,
        decision: 'CONFIRM',
        notes: 'Confirmed',
      }),
      201,
    );
    // 422 with no obligation: no approved policy, mixed currency, no headroom.
    refused(
      await assess({ policy_version: '2025-T9' }),
      422,
      'LIBRARY.FINE.NO_APPROVED_POLICY_VERSION',
    );
    refused(
      await assess({ currency: 'USD' }),
      422,
      'LIBRARY.FINE.CURRENCY_MISMATCH',
    );
    refused(
      await assess({ amount_minor: 50001 }),
      422,
      'LIBRARY.FINE.NO_HEADROOM',
    );
    // Not exact integer minor units, or a role without the capability: refused at the edge.
    refused(await assess({ amount_minor: 12.5 }), 400);
    refused(await assess({}, LEARNER_USER), 403);
    expect(rowsOf('library_fine_obligations')).toHaveLength(0);
    expect(ledger.postObligation).not.toHaveBeenCalled();

    const fine = ok(await assess({}), 201);
    expect(fine).toMatchObject({
      amount: '30.00',
      amount_minor: 3000,
      currency: 'KES',
      policy_version: '2026-T1',
      state: 'ASSESSED',
      ledger_ref: 'LED-1',
    });
    // Money is never a JSON number outside the integer minor units; the return is unaffected.
    expect(typeof fine.amount).toBe('string');
    ok(
      await as(LIBRARIAN).post(`/library/loans/${loan.id}/return`, {
        intent_id: intent(),
      }),
      201,
    );
    // Payment and waiver are no longer library routes.
    refused(await as(LIBRARIAN).post(`/library/fines/${fine.id}/pay`, {}), 404);
    refused(
      await as(LIBRARIAN).post(`/library/fines/${fine.id}/waive`, {
        reason: 'x',
      }),
      404,
    );
    // With no finance ledger bound the module fails closed: 503 and no obligation.
    await app.close();
    await boot(new UnavailableLibraryFineLedger());
    const t2 = await makeTitle();
    const c2 = await makeCopy(t2.id, 'C-001');
    const l2 = await lend(c2.id);
    const down = await as(LIBRARIAN).post('/library/fines', {
      intent_id: intent(),
      source_kind: 'LOAN',
      source_id: l2.id,
      amount_minor: 3000,
      currency: 'KES',
      policy_version: '2026-T1',
    });
    refused(down, 503, 'LIBRARY.FINE.LEDGER_UNAVAILABLE');
    expect(rowsOf('library_fine_obligations')).toHaveLength(0);
  });

  it('BP-LIBRARY-LICENCE-REGISTER-AC-001 a catalogue title or physical copy cannot imply digital use rights', async () => {
    const title = await makeTitle();
    const copy = await makeCopy(title.id, 'C-001');
    const seat = (user: string, extra: object = {}) =>
      as(user).post('/library/reservations', {
        intent_id: intent(),
        target_kind: 'LICENCE',
        target_id: copy.id,
        expires_at: '2026-05-06T08:00:00.000Z',
        ...extra,
      });
    // A title and a copy exist; a licence seat cannot be taken from either.
    refused(await seat(LEARNER_USER), 404);
    refused(await seat(LEARNER_USER, { target_id: title.id }), 404);
    expect(rowsOf('library_reservations')).toHaveLength(0);

    const register = (body: object) =>
      as(LIBRARIAN).post('/library/licences', {
        intent_id: intent(),
        title_id: title.id,
        entitlement_ref: 'pub-123',
        concurrency_limit: 2,
        expires_at: '2026-06-01T00:00:00.000Z',
        ...body,
      });
    refused(await register({ concurrency_limit: 0 }), 400);
    refused(
      await register({ expires_at: '2026-01-01T00:00:00.000Z' }),
      422,
      'LIBRARY.LICENCE.EXPIRY_NOT_FUTURE',
    );
    const licence = ok(await register({}), 201);
    const taken = (user: string, extra: object = {}) =>
      seat(user, { target_id: licence.id, ...extra });
    const first = ok(await taken(LEARNER_USER), 201);
    ok(await taken(TEACHER_USER), 201);
    // The third use is denied, the attempt is kept, and nothing is granted.
    refused(
      await taken(LIBRARIAN, {
        borrower_type: 'student',
        borrower_id: LEARNERS[1],
      }),
      409,
      'LIBRARY.LICENCE.EXHAUSTED',
    );
    expect(
      rowsOf('library_reservations').filter((r) => r.status === 'active'),
    ).toHaveLength(2);
    expect(moves(licence.id, 'CONFLICTED')).toHaveLength(1);
    // Past expiry new access is denied (410) while an open seat still reconciles.
    jest.setSystemTime(new Date('2026-06-02T08:00:00.000Z'));
    refused(
      await taken(LEARNER_USER, { expires_at: '2026-06-03T08:00:00.000Z' }),
      410,
      'LIBRARY.LICENCE.EXPIRED',
    );
    expect(
      ok(
        await as(LEARNER_USER).delete(
          `/library/reservations/${first.id}?intent_id=${intent()}`,
        ),
        200,
      ),
    ).toMatchObject({ status: 'cancelled' });
  });

  it('BP-LIBRARY-LOAN-AC-001 concurrent checkout cannot loan the same copy twice', async () => {
    const title = await makeTitle();
    // Twenty-five rounds of three terminals checking out the same copy at once.
    for (let round = 0; round < 25; round += 1) {
      const copy = await makeCopy(title.id, `L-${round}`);
      FAKE_HOOKS.yieldOps = true;
      const responses = await Promise.all(
        LEARNERS.slice(0, 3).map((borrower) =>
          as(LIBRARIAN).post('/library/loans', lendBody(copy.id, borrower)),
        ),
      );
      FAKE_HOOKS.yieldOps = false;
      expect(responses.filter((r) => r.status === 201)).toHaveLength(1);
      expect(responses.filter((r) => r.status === 409)).toHaveLength(2);
      expect(
        rowsOf('library_loans').filter((l) => l.copy_id === copy.id),
      ).toHaveLength(1);
      expect(moves(copy.id, 'CONFLICTED')).toHaveLength(2);
      // A delayed acknowledgement of the winning request resolves the same loan identity.
      const stored = present(
        rowsOf('library_loans').find((l) => l.copy_id === copy.id),
        'loan row',
      );
      const again = await as(LIBRARIAN).post(
        '/library/loans',
        lendBody(copy.id, stored.borrower_id, { intent_id: stored.intent_id }),
      );
      expect(ok(again, 201).id).toBe(stored.id);
    }
    // Wrong-school borrower, stale reservation and licence mismatch are refused.
    const copy = await makeCopy(title.id, 'X-1');
    refused(
      await as(LIBRARIAN).post('/library/loans', lendBody(copy.id, LEARNER_S2)),
      404,
    );
    const hold = ok(
      await as(LEARNER_USER).post('/library/reservations', {
        intent_id: intent(),
        target_kind: 'COPY',
        target_id: copy.id,
        expires_at: '2026-05-06T08:00:00.000Z',
      }),
      201,
    );
    ok(
      await as(LEARNER_USER).delete(
        `/library/reservations/${hold.id}?intent_id=${intent()}`,
      ),
      200,
    );
    refused(
      await as(LIBRARIAN).post(
        '/library/loans',
        lendBody(copy.id, LEARNERS[0], { reservation_id: hold.id }),
      ),
      410,
      'LIBRARY.RESERVATION.STALE',
    );
    const licence = ok(
      await as(LIBRARIAN).post('/library/licences', {
        intent_id: intent(),
        title_id: title.id,
        entitlement_ref: 'pub-1',
        concurrency_limit: 1,
        expires_at: '2026-12-31T00:00:00.000Z',
      }),
      201,
    );
    const seat = ok(
      await as(LEARNER_USER).post('/library/reservations', {
        intent_id: intent(),
        target_kind: 'LICENCE',
        target_id: licence.id,
        expires_at: '2026-05-06T08:00:00.000Z',
      }),
      201,
    );
    refused(
      await as(LIBRARIAN).post(
        '/library/loans',
        lendBody(copy.id, LEARNERS[0], { reservation_id: seat.id }),
      ),
      422,
      'LIBRARY.LOAN.LICENCE_MISMATCH',
    );
    expect(
      rowsOf('library_loans').filter((l) => l.copy_id === copy.id),
    ).toHaveLength(0);
  }, 30_000);

  it('BP-LIBRARY-LOSS-AC-001 a due-date expiry or unrecorded return cannot automatically establish', async () => {
    const title = await makeTitle();
    const copy = await makeCopy(title.id, 'C-001');
    const loan = await lend(copy.id, LEARNERS[0], { due_on: '2026-05-11' });
    // Two months past the due date, every expiry job run: no loss, fine or block appears.
    jest.setSystemTime(new Date('2026-07-04T08:00:00.000Z'));
    await app.get(LibraryService).expireReservations();
    expect(rowsOf('library_losses')).toHaveLength(0);
    expect(rowsOf('library_fine_obligations')).toHaveLength(0);
    expect(copyRow(copy.id).custody_state).toBe('ON_LOAN');
    expect(ledger.postObligation).not.toHaveBeenCalled();
    ok(
      await as(LIBRARIAN).post(`/library/loans/${loan.id}/return`, {
        intent_id: intent(),
      }),
      201,
    );

    // A person records a loss; the recorder never reviews their own record.
    const copy2 = await makeCopy(title.id, 'C-002');
    const loan2 = await lend(copy2.id, LEARNERS[1], { due_on: '2026-07-11' });
    const lossBody = {
      intent_id: intent(),
      copy_id: copy2.id,
      loan_id: loan2.id,
      kind: 'LOST',
      notes: 'Reported lost',
    };
    const loss = ok(await as(DUAL).post('/library/losses', lossBody), 201);
    const review = (user: string, body: object) =>
      as(user).post(`/library/losses/${loss.id}/review`, {
        intent_id: intent(),
        expected_version: 1,
        notes: 'reviewed',
        ...body,
      });
    refused(
      await review(DUAL, { decision: 'CONFIRM' }),
      403,
      'LIBRARY.LOSS.REVIEWER_CONFLICT',
    );
    refused(await review(LIBRARIAN, { decision: 'CONFIRM' }), 403);
    // A distinct reviewer corrects it; both versions and the earlier evidence remain.
    const corrected = ok(
      await review(HEAD, { decision: 'CORRECT', corrected_kind: 'DAMAGED' }),
      201,
    );
    expect(corrected.versions.map((v: any) => [v.version, v.kind])).toEqual([
      [1, 'LOST'],
      [2, 'DAMAGED'],
    ]);
    expect(rowsOf('library_loss_versions')).toHaveLength(2);
    expect(rowsOf('library_loss_versions')[0]).toMatchObject({
      version: 1,
      kind: 'LOST',
      custody_evidence: { copy_state: 'ON_LOAN', loan_open: true },
    });
    expect(rowsOf('library_fine_obligations')).toHaveLength(0);
    // A replayed loss report returns the first record rather than a second one.
    expect(ok(await as(DUAL).post('/library/losses', lossBody), 201).id).toBe(
      loss.id,
    );
    expect(rowsOf('library_losses')).toHaveLength(1);
  });

  it('BP-LIBRARY-RESERVE-AC-001 two offline devices cannot both acquire the last reservation on sync', async () => {
    const title = await makeTitle();
    for (let round = 0; round < 20; round += 1) {
      const copy = await makeCopy(title.id, `R-${round}`);
      FAKE_HOOKS.yieldOps = true;
      const claim = (user: string) =>
        as(user).post('/library/reservations', {
          intent_id: intent(),
          target_kind: 'COPY',
          target_id: copy.id,
          expires_at: '2026-05-06T08:00:00.000Z',
          expected_version: 1,
        });
      const responses = await Promise.all([
        claim(LEARNER_USER),
        claim(TEACHER_USER),
      ]);
      FAKE_HOOKS.yieldOps = false;
      expect(responses.filter((r) => r.status === 201)).toHaveLength(1);
      expect(responses.filter((r) => r.status === 409)).toHaveLength(1);
      expect(copyRow(copy.id).custody_state).toBe('RESERVED');
      expect(moves(copy.id, 'CONFLICTED')).toHaveLength(1);
    }
    expect(rowsOf('library_loans')).toHaveLength(0);

    // Cancel replayed twice releases the copy once; the second answer is the same reservation.
    const copy = await makeCopy(title.id, 'R-X');
    const hold = ok(
      await as(LEARNER_USER).post('/library/reservations', {
        intent_id: intent(),
        target_kind: 'COPY',
        target_id: copy.id,
        expires_at: '2026-05-04T09:00:00.000Z',
      }),
      201,
    );
    const cancel = () =>
      as(LEARNER_USER).delete(
        `/library/reservations/${hold.id}?intent_id=${intent()}`,
      );
    expect(ok(await cancel(), 200)).toMatchObject({
      id: hold.id,
      status: 'cancelled',
    });
    expect(ok(await cancel(), 200)).toMatchObject({
      id: hold.id,
      status: 'cancelled',
    });
    expect(moves(copy.id).filter((m) => m.event === 'RELEASE')).toHaveLength(1);
    // Expiry replayed (a job that runs twice) also releases once.
    const held = ok(
      await as(LEARNER_USER).post('/library/reservations', {
        intent_id: intent(),
        target_kind: 'COPY',
        target_id: copy.id,
        expires_at: '2026-05-04T09:00:00.000Z',
      }),
      201,
    );
    jest.setSystemTime(new Date('2026-05-04T10:00:00.000Z'));
    const library = app.get(LibraryService);
    expect(await library.expireReservations()).toBe(1);
    expect(await library.expireReservations()).toBe(0);
    expect(
      rowsOf('library_reservations').find((r) => r.id === held.id),
    ).toMatchObject({ status: 'expired' });
    expect(copyRow(copy.id).custody_state).toBe('AVAILABLE');
    expect(moves(copy.id).filter((m) => m.event === 'RELEASE')).toHaveLength(2);
  });

  it('BP-LIBRARY-RETURN-AC-001 an outstanding fine cannot block recording a physical return', async () => {
    const title = await makeTitle();
    const copy = await makeCopy(title.id, 'C-001');
    const loan = await lend(copy.id);
    const fine = ok(
      await as(LIBRARIAN).post('/library/fines', {
        intent_id: intent(),
        source_kind: 'LOAN',
        source_id: loan.id,
        amount_minor: 9000,
        currency: 'KES',
        policy_version: '2026-T1',
      }),
      201,
    );
    expect(fine).toMatchObject({ state: 'ASSESSED', amount: '90.00' });
    db.tables.library_fine_obligations.calls.length = 0;

    const returned = ok(
      await as(LIBRARIAN).post(`/library/loans/${loan.id}/return`, {
        intent_id: intent(),
        condition: 'fair',
        condition_disputed: true,
        condition_note: 'cover torn',
      }),
      201,
    );
    expect(returned).toMatchObject({
      returned_at: expect.any(String),
      condition_disputed: true,
      return_condition: 'fair',
      duplicate: false,
    });
    // No fine or debt state was read or written, and the fine stays exactly as assessed.
    expect(db.tables.library_fine_obligations.calls).toEqual([]);
    expect(rowsOf('library_fine_obligations')[0]).toMatchObject({
      state: 'ASSESSED',
      amount_minor: 9000,
    });
    expect((await shelf())[0].availability).toMatchObject({
      available: 1,
      on_loan: 0,
    });
    // A double scan answers with the first result and releases availability once.
    expect(
      ok(
        await as(LIBRARIAN).post(`/library/loans/${loan.id}/return`, {
          intent_id: intent(),
        }),
        201,
      ),
    ).toMatchObject({ id: loan.id, duplicate: true, condition_disputed: true });
    expect(moves(copy.id).filter((m) => m.event === 'RETURN')).toHaveLength(1);
    // The returned loan stays in history, and the same copy can be lent again.
    expect(rowsOf('library_loans')).toHaveLength(1);
    await lend(copy.id, LEARNERS[1]);
    expect(rowsOf('library_loans')).toHaveLength(2);
  });

  it('refuses the legacy counter-based circulation once the tenant runs on custody transitions', async () => {
    const borrowBook = jest
      .spyOn(LibraryBorrowingsService.prototype, 'borrowBook')
      .mockResolvedValue(
        double<LegacyBorrowResult>({ id: 'legacy-borrowing' }),
      );
    const returnBook = jest
      .spyOn(LibraryBorrowingsService.prototype, 'returnBook')
      .mockResolvedValue(
        double<LegacyReturnResult>({ id: 'legacy-borrowing' }),
      );
    const legacyBody = {
      bookId: LEARNERS[1],
      borrowerId: LEARNERS[0],
      borrowerType: 'student',
      dueDate: '2026-05-18',
    };
    const borrow = () => as(LIBRARIAN).post('/library/borrow', legacyBody);
    const giveBack = () => as(LIBRARIAN).post(`/library/return/${LEARNERS[2]}`);

    // OFF (the rollout flag is server-evaluated per tenant): legacy mode. The
    // custody writes answer the same disabled response, so the two systems are
    // never both writable over the same stock.
    flags.isEnabled.mockResolvedValue(false);
    ok(await borrow(), 201);
    ok(await giveBack(), 201);
    expect(flags.isEnabled).toHaveBeenCalledWith('library.custody', TENANT);
    for (const res of [
      await as(LIBRARIAN).post('/library/loans', {}),
      await as(LIBRARIAN).post(`/library/loans/${LEARNERS[2]}/return`, {}),
    ]) {
      refused(res, 404, 'RELEASE.OPERATION.DISABLED');
    }

    // ON: the custody transitions are the source of truth; the legacy writes
    // answer the single disabled-operation response and touch nothing.
    flags.isEnabled.mockResolvedValue(true);
    for (const res of [await borrow(), await giveBack()]) {
      expect(refused(res, 404, 'RELEASE.OPERATION.DISABLED')).toMatchObject({
        message: 'This operation is not available.',
      });
    }
    expect(borrowBook).toHaveBeenCalledTimes(1);
    expect(returnBook).toHaveBeenCalledTimes(1);
    // The custody routes are writable in this mode (validation answers, not 404).
    expect((await as(LIBRARIAN).post('/library/loans', {})).status).toBe(400);

    // Cannot read the mode: fail closed rather than write to the wrong source of truth.
    flags.isEnabled.mockRejectedValue(new Error('flag store down'));
    refused(await borrow(), 503, 'LIBRARY.CIRCULATION_MODE.UNAVAILABLE');
    refused(await giveBack(), 503, 'LIBRARY.CIRCULATION_MODE.UNAVAILABLE');
    expect(borrowBook).toHaveBeenCalledTimes(1);
    expect(returnBook).toHaveBeenCalledTimes(1);
  });

  // -------------------------------------------------------------------------
  // Mutation-pinned isolation (BP-GLOBAL-AC-012), through the real controllers,
  // DTO pipe and guards. scripts/library-mutation-proof.mjs removes each school
  // scope and tenant predicate of the production helpers one at a time; every
  // removal must fail a test in this file or in the D4 suites.
  // -------------------------------------------------------------------------
  describe('isolation: sibling school and foreign tenant', () => {
    interface Stock {
      title: string;
      freeCopy: string;
      loanedCopy: string;
      loan: string;
      heldCopy: string;
      reservation: string;
      licence: string;
      loss: string;
      freshLoss: string;
      fine: string;
      borrower: string;
    }
    const snapshot = () =>
      JSON.parse(
        JSON.stringify(
          Object.fromEntries(
            Object.entries(db.tables).map(([name, table]) => [
              name,
              table.rows,
            ]),
          ),
        ),
      );

    /** One school's stock built through the API: every record an outsider might name. */
    async function stock(
      tenant: string,
      who: {
        desk: string;
        assessor: string;
        holder: string;
        borrower: string;
        borrowerUser: string;
        currency: string;
      },
    ): Promise<Stock> {
      const call = (user: string) => as(user, tenant);
      const post = async (user: string, url: string, body: object) =>
        ok(await call(user).post(url, body), 201);
      const title = await post(who.desk, '/library/titles', {
        intent_id: intent(),
        title: 'Things Fall Apart',
        category: 'fiction',
      });
      const copy = (identifier: string) =>
        post(who.desk, '/library/copies', {
          intent_id: intent(),
          title_id: title.id,
          copy_identifier: identifier,
        });
      const [free, loaned, held, spare] = [
        await copy('F-1'),
        await copy('L-1'),
        await copy('H-1'),
        await copy('S-1'),
      ];
      const loan = await post(who.desk, '/library/loans', {
        ...lendBody(loaned.id, who.borrower),
      });
      const spareLoan = await post(who.desk, '/library/loans', {
        ...lendBody(spare.id, who.borrower),
      });
      const reservation = await post(who.holder, '/library/reservations', {
        intent_id: intent(),
        target_kind: 'COPY',
        target_id: held.id,
        expires_at: '2026-05-06T08:00:00.000Z',
      });
      const licence = await post(who.desk, '/library/licences', {
        intent_id: intent(),
        title_id: title.id,
        entitlement_ref: 'pub-1',
        concurrency_limit: 2,
        expires_at: '2026-12-31T00:00:00.000Z',
      });
      const loss = await post(who.desk, '/library/losses', {
        intent_id: intent(),
        copy_id: loaned.id,
        loan_id: loan.id,
        kind: 'LOST',
        notes: 'Borrower reports it lost',
      });
      const freshLoss = await post(who.desk, '/library/losses', {
        intent_id: intent(),
        copy_id: spare.id,
        loan_id: spareLoan.id,
        kind: 'LOST',
        notes: 'Borrower reports it lost',
      });
      const fine = await post(who.assessor, '/library/fines', {
        intent_id: intent(),
        source_kind: 'LOAN',
        source_id: loan.id,
        amount_minor: 3000,
        currency: who.currency,
        policy_version: '2026-T1',
      });
      await post(who.borrowerUser, `/library/fines/${fine.id}/appeal`, {
        intent_id: intent(),
        reasoning: 'I returned it on time',
      });
      return {
        title: title.id,
        freeCopy: free.id,
        loanedCopy: loaned.id,
        loan: loan.id,
        heldCopy: held.id,
        reservation: reservation.id,
        licence: licence.id,
        loss: loss.id,
        freshLoss: freshLoss.id,
        fine: fine.id,
        borrower: who.borrower,
      };
    }

    type Attempt = () => Promise<request.Response>;
    const routes = (
      ids: Stock,
      outsider: { desk: string; head: string; school?: string },
      learner: string,
      currency: string,
    ): Record<string, Attempt> => {
      const desk = as(outsider.desk);
      const head = as(outsider.head);
      const named = outsider.school ? { organization_id: outsider.school } : {};
      return {
        'PATCH /library/titles/:id': () =>
          desk.patch(`/library/titles/${ids.title}`, {
            intent_id: intent(),
            expected_version: 1,
            title: 'Hijacked',
          }),
        'POST /library/copies': () =>
          desk.post('/library/copies', {
            intent_id: intent(),
            title_id: ids.title,
            copy_identifier: 'X-1',
            ...named,
          }),
        'POST /library/copies/:id/retire': () =>
          desk.post(`/library/copies/${ids.freeCopy}/retire`, {
            intent_id: intent(),
            expected_version: 1,
            reason: 'worn out',
          }),
        'POST /library/loans': () =>
          desk.post('/library/loans', lendBody(ids.freeCopy, ids.borrower)),
        'POST /library/loans/:id/return': () =>
          desk.post(`/library/loans/${ids.loan}/return`, {
            intent_id: intent(),
          }),
        'POST /library/licences': () =>
          desk.post('/library/licences', {
            intent_id: intent(),
            title_id: ids.title,
            entitlement_ref: 'pub-2',
            concurrency_limit: 1,
            expires_at: '2026-12-31T00:00:00.000Z',
            ...named,
          }),
        'PATCH /library/licences/:id': () =>
          desk.patch(`/library/licences/${ids.licence}`, {
            intent_id: intent(),
            expected_version: 1,
            concurrency_limit: 99,
          }),
        'POST /library/reservations (copy)': () =>
          desk.post('/library/reservations', {
            intent_id: intent(),
            target_kind: 'COPY',
            target_id: ids.freeCopy,
            borrower_type: 'student',
            borrower_id: ids.borrower,
            expires_at: '2026-05-06T08:00:00.000Z',
          }),
        'POST /library/reservations (licence)': () =>
          desk.post('/library/reservations', {
            intent_id: intent(),
            target_kind: 'LICENCE',
            target_id: ids.licence,
            borrower_type: 'student',
            borrower_id: ids.borrower,
            expires_at: '2026-05-06T08:00:00.000Z',
          }),
        'DELETE /library/reservations/:id': () =>
          desk.delete(
            `/library/reservations/${ids.reservation}?intent_id=${intent()}`,
          ),
        'POST /library/losses': () =>
          desk.post('/library/losses', {
            intent_id: intent(),
            copy_id: ids.freeCopy,
            kind: 'LOST',
            notes: 'Reported missing',
          }),
        'POST /library/losses/:id/review': () =>
          head.post(`/library/losses/${ids.freshLoss}/review`, {
            intent_id: intent(),
            expected_version: 1,
            decision: 'CONFIRM',
            notes: 'Confirmed at the desk',
          }),
        'POST /library/fines (loan)': () =>
          desk.post('/library/fines', {
            intent_id: intent(),
            source_kind: 'LOAN',
            source_id: ids.loan,
            amount_minor: 1000,
            currency,
            policy_version: '2026-T1',
          }),
        'POST /library/fines (loss)': () =>
          desk.post('/library/fines', {
            intent_id: intent(),
            source_kind: 'LOSS',
            source_id: ids.loss,
            amount_minor: 1000,
            currency,
            policy_version: '2026-T1',
          }),
        'POST /library/fines/:id/appeal': () =>
          as(learner).post(`/library/fines/${ids.fine}/appeal`, {
            intent_id: intent(),
            reasoning: 'It was mine',
          }),
        'POST /library/fines/:id/appeal/decision': () =>
          head.post(`/library/fines/${ids.fine}/appeal/decision`, {
            intent_id: intent(),
            decision: 'REVERSE',
            reasoning: 'Reviewed the desk record',
          }),
      };
    };

    const refuseEverywhere = async (list: Record<string, Attempt>) => {
      for (const [route, attempt] of Object.entries(list)) {
        const before = snapshot();
        const res = await attempt();
        // The registered uniform answer, whatever the route, and no effect at all.
        expect([route, res.status]).toEqual([route, 404]);
        expect([route, snapshot()]).toEqual([route, before]);
      }
      expect(ledger.reverseObligation).not.toHaveBeenCalled();
    };

    it('a desk, head and borrower of ANOTHER SCHOOL of the same tenant get a 404 from every write route', async () => {
      const own = await stock(TENANT, {
        desk: LIBRARIAN,
        assessor: DUAL,
        holder: LEARNER_USER,
        borrower: LEARNERS[0],
        borrowerUser: LEARNER_USER,
        currency: 'KES',
      });
      await refuseEverywhere(
        routes(
          own,
          { desk: LIBRARIAN_S2, head: HEAD_S2 },
          LEARNER_S2_USER,
          'KES',
        ),
      );
    });

    it('a TENANT-WIDE desk and head of another tenant, and its borrower, get a 404 from every write route', async () => {
      const foreign = await stock(TENANT_B, {
        desk: LIBRARIAN_B,
        assessor: ASSESSOR_B,
        holder: LEARNER_B_USER,
        borrower: LEARNER_B,
        borrowerUser: LEARNER_B_USER,
        currency: 'UGX',
      });
      // The tenant-wide caller names its OWN school when it files a new record.
      await refuseEverywhere(
        routes(
          foreign,
          { desk: LIBRARIAN_TW, head: HEAD_TW, school: S1 },
          LEARNER_USER,
          'UGX',
        ),
      );
    });
  });
});

describe('Library acceptance gates', () => {
  const libraryDir = join(__dirname, '..', 'library');
  const sources = readdirSync(libraryDir)
    .filter((name) => name.endsWith('.ts') && !name.endsWith('.spec.ts'))
    .map((name) => ({
      name,
      text: readFileSync(join(libraryDir, name), 'utf8'),
    }));
  const code = (text: string) =>
    text.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');

  it('keeps every legacy fine and stock-counter route out of the success path', () => {
    const handlers = (controller: { prototype: object }) =>
      Object.getOwnPropertyNames(controller.prototype);
    expect(handlers(LibraryFinesController)).not.toEqual(
      expect.arrayContaining(['payFine']),
    );
    expect(handlers(LibraryFinesController)).not.toEqual(
      expect.arrayContaining(['waiveFine']),
    );
    expect(handlers(LibraryCirculationController)).not.toEqual(
      expect.arrayContaining(['createReservation']),
    );
    // The unconditional daily fine constant and any fine formula are gone from the module.
    for (const { name, text } of sources) {
      expect(code(text)).not.toMatch(/DAILY_OVERDUE_FINE/);
      expect(code(text)).not.toMatch(/\*\s*50\b/);
      expect(code(text)).not.toMatch(/library_fines\.create/);
      expect(code(text)).not.toMatch(/data:\s*\{[^}]*fine_amount/);
      expect([name, code(text).includes('markLibraryFinePaid')]).toEqual([
        name,
        false,
      ]);
    }
  });

  it('writes no stored availability counter outside the legacy dual-read paths', () => {
    const newCode = [
      'library.helper.ts',
      'library-reservation-cancel.helper.ts',
      'library-fine-transitions.helper.ts',
    ];
    for (const { name, text } of sources.filter((s) =>
      newCode.includes(s.name),
    )) {
      expect([name, /available_copies|total_copies/.test(code(text))]).toEqual([
        name,
        false,
      ]);
    }
    // The return helper mentions the counter only inside the legacy borrowing return.
    const returns = code(
      sources.find((s) => s.name === 'library-return.helper.ts')!.text,
    );
    const [bpaPart] = returns.split('export async function returnLibraryBook');
    expect(/available_copies|library_fine/.test(bpaPart)).toBe(false);
  });

  it('is unreachable until a release profile names each operation', async () => {
    for (const operation of LIBRARY_OPERATIONS) {
      expect(isLibraryOperationAdmitted(undefined, operation.id)).toBe(false);
      expect(
        isLibraryOperationAdmitted({ admitted_operations: [] }, operation.id),
      ).toBe(false);
    }
    // The global ReleaseAdmissionGuard refuses a library handler in a deployed runtime.
    const guard = new ReleaseAdmissionGuard(new Reflector());
    const context = double<ExecutionContext>({
      getHandler: () => LibraryCirculationController.prototype.commitLoan,
      getClass: () => LibraryCirculationController,
    });
    const saved = { ...process.env };
    process.env.VERCEL = '1';
    try {
      expect(() => guard.canActivate(context)).toThrow(
        ServiceUnavailableException,
      );
    } finally {
      process.env = saved;
    }
  });

  it('logs outcomes with opaque tenant and school ids only', async () => {
    const lines: string[] = [];
    jest
      .spyOn(Logger.prototype, 'log')
      .mockImplementation((message: unknown) => {
        lines.push(String(message));
      });
    jest.useFakeTimers(CLOCK);
    const db = seedDatabase();
    const moduleRef = await Test.createTestingModule({
      providers: [
        LibraryService,
        LibraryBooksService,
        LibraryCirculationService,
        LibraryBorrowingsService,
        { provide: PrismaService, useValue: db.prisma },
      ],
    }).compile();
    const library = moduleRef.get(LibraryService);
    const librarian = { tenantId: TENANT, userId: LIBRARIAN };
    const title = await library.createTitle(librarian, {
      intent_id: 'e0000000-0000-4000-8000-0000000000f1',
      title: 'Secret reading history',
      category: 'fiction',
    });
    const copy = await library.registerCopy(librarian, {
      intent_id: 'e0000000-0000-4000-8000-0000000000f2',
      title_id: title.id,
      copy_identifier: 'C-1',
    });
    await library.commitLoan(librarian, {
      intent_id: 'e0000000-0000-4000-8000-0000000000f3',
      copy_id: copy.id,
      borrower_type: 'student',
      borrower_id: LEARNERS[0],
      due_on: '2026-05-18',
    });
    jest.useRealTimers();
    const operational = lines.filter((line) => line.startsWith('{'));
    expect(operational.length).toBeGreaterThanOrEqual(3);
    for (const line of operational) {
      expect(line).not.toContain(LIBRARIAN);
      expect(line).not.toContain(LEARNERS[0]);
      expect(line).not.toContain('Secret reading history');
      expect(JSON.parse(line)).toMatchObject({
        event: 'library.operation',
        tenant: TENANT,
        school: S1,
      });
    }
  });
});

describe('BPA-LIBRARY pending-migration fixtures', () => {
  it('[PENDING MIGRATION — NOT DEPLOYED: library_titles] [PENDING MIGRATION — NOT DEPLOYED: library_copies] [PENDING MIGRATION — NOT DEPLOYED: library_licences] [PENDING MIGRATION — NOT DEPLOYED: library_custody_transitions] [PENDING MIGRATION — NOT DEPLOYED: library_loans] [PENDING MIGRATION — NOT DEPLOYED: library_losses] [PENDING MIGRATION — NOT DEPLOYED: library_loss_versions] [PENDING MIGRATION — NOT DEPLOYED: library_fine_policy_versions] [PENDING MIGRATION — NOT DEPLOYED: library_fine_obligations] [PENDING MIGRATION — NOT DEPLOYED: library_fine_appeals] [PENDING MIGRATION — NOT DEPLOYED: library_intents] every table this fixture models is a real Prisma model', () => {
    const models = Object.values(Prisma.ModelName) as string[];
    for (const name of Object.keys(createFakeLibraryDb().tables)) {
      expect(models).toContain(name);
    }
  });
});
