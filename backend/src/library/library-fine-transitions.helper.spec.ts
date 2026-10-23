import { libraryFakeClock } from '../../test/support/library-fake-clock';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import {
  ConflictException,
  Logger,
  NotFoundException,
  ServiceUnavailableException,
} from '@nestjs/common';
import {
  LIBRARY_LEDGER_LIMITS,
  LibraryLedgerTimeoutException,
  UnavailableLibraryFineLedger,
  assessLibraryFine,
  decideLibraryFineAppeal,
  fileLibraryFineAppeal,
} from './library-fine-transitions.helper';
import type { RecordLibraryLossDto } from './dto/library.dto';
import type { LibraryFineLedgerPort } from './library-fine-ledger.helper';
import { recordLibraryLoss, reviewLibraryLoss } from './library.helper';
import { recordLibraryReturn } from './library-return.helper';
import {
  createFakeLibraryDb,
  type FakeRow,
} from '../../test/support/library-fake-db';
import { viewAs } from '../../test/support/test-double';

// PENDING-MIGRATION-COVERAGE: library_titles @ 20261018030000_bpa_library.sql
// PENDING-MIGRATION-COVERAGE: library_copies @ 20261018030000_bpa_library.sql
// PENDING-MIGRATION-COVERAGE: library_licences @ 20261018030000_bpa_library.sql
// PENDING-MIGRATION-COVERAGE: library_custody_transitions @ 20261018030000_bpa_library.sql
// PENDING-MIGRATION-COVERAGE: library_loans @ 20261018030000_bpa_library.sql
// PENDING-MIGRATION-COVERAGE: library_losses @ 20261018030000_bpa_library.sql
// PENDING-MIGRATION-COVERAGE: library_loss_versions @ 20261018030000_bpa_library.sql
// PENDING-MIGRATION-COVERAGE: library_fine_policy_versions @ 20261018030000_bpa_library.sql
// PENDING-MIGRATION-COVERAGE: library_fine_obligations @ 20261018030000_bpa_library.sql
// PENDING-MIGRATION-COVERAGE: library_fine_appeals @ 20261018030000_bpa_library.sql
// PENDING-MIGRATION-COVERAGE: library_intents @ 20261018030000_bpa_library.sql

// ===========================================================================
// BPA-LIBRARY (feature 23) D4: fine obligations and appeals composed with the
// loss and loan primitives, over the in-memory database.
// ===========================================================================
describe('Library D4 joined journey', () => {
  const TENANT = 'a0000000-0000-4000-8000-000000000001';
  const S1 = 'a1000000-0000-4000-8000-000000000001';
  const LIBRARIAN = 'c1000000-0000-4000-8000-000000000001';
  const DUAL = 'c1000000-0000-4000-8000-000000000002';
  const HEAD = 'c2000000-0000-4000-8000-000000000001';
  const LEARNER_USER = 'c3000000-0000-4000-8000-000000000001';
  const TEACHER_USER = 'c4000000-0000-4000-8000-000000000001';
  const LEARNER = '51000000-0000-4000-8000-000000000001';
  const TEACHER = '52000000-0000-4000-8000-000000000001';
  // A sibling school of the same tenant, tenant-wide callers (role rows with no
  // school) and a second tenant with its own school, desk, head and borrower.
  const S2 = 'a2000000-0000-4000-8000-000000000001';
  const LIBRARIAN_S2 = 'c1000000-0000-4000-8000-000000000009';
  const HEAD_S2 = 'c2000000-0000-4000-8000-000000000009';
  const LEARNER_S2_USER = 'c3000000-0000-4000-8000-000000000009';
  const LEARNER_S2 = '51000000-0000-4000-8000-000000000009';
  const LIBRARIAN_TW = 'c1000000-0000-4000-8000-0000000000a1';
  const HEAD_TW = 'c2000000-0000-4000-8000-0000000000a1';
  const TENANT_B = 'b0000000-0000-4000-8000-000000000001';
  const S_B = 'b1000000-0000-4000-8000-000000000001';
  const LIBRARIAN_B = 'c1000000-0000-4000-8000-0000000000b1';
  const HEAD_B = 'c2000000-0000-4000-8000-0000000000b1';
  const LEARNER_B_USER = 'c3000000-0000-4000-8000-0000000000b1';
  const LEARNER_B = '51000000-0000-4000-8000-0000000000b1';
  const librarian = { tenantId: TENANT, userId: LIBRARIAN };
  const dual = { tenantId: TENANT, userId: DUAL };
  const head = { tenantId: TENANT, userId: HEAD };
  const learner = { tenantId: TENANT, userId: LEARNER_USER };
  const teacher = { tenantId: TENANT, userId: TEACHER_USER };
  const librarianS2 = { tenantId: TENANT, userId: LIBRARIAN_S2 };
  const headS2 = { tenantId: TENANT, userId: HEAD_S2 };
  const learnerS2 = { tenantId: TENANT, userId: LEARNER_S2_USER };
  const librarianTW = { tenantId: TENANT, userId: LIBRARIAN_TW };
  const headTW = { tenantId: TENANT, userId: HEAD_TW };
  const librarianB = { tenantId: TENANT_B, userId: LIBRARIAN_B };
  const headB = { tenantId: TENANT_B, userId: HEAD_B };
  const learnerB = { tenantId: TENANT_B, userId: LEARNER_B_USER };
  const START = new Date('2026-05-04T08:00:00.000Z');
  const CLOCK = libraryFakeClock(START);

  let db: ReturnType<typeof createFakeLibraryDb>;
  let prisma: PrismaService;
  let ledger: ReturnType<typeof makeLedger>;
  let counter = 0;
  const intent = () =>
    `e0000000-0000-4000-8000-${String(++counter).padStart(12, '0')}`;

  type LedgerPostInput = Parameters<LibraryFineLedgerPort['postObligation']>[0];
  type LedgerReverseInput = Parameters<
    LibraryFineLedgerPort['reverseObligation']
  >[0];

  type Actor = { tenantId: string; userId: string };
  // What a refused operation rejects with: an HttpException-shaped error.
  type Refusal = Error & {
    response: { code?: string };
    getStatus: () => number;
  };
  const isRefusal = (value: unknown): value is Refusal =>
    value instanceof Error;

  function makeLedger() {
    const refs = new Map<string, string>();
    return {
      postObligation: jest.fn(async (input: LedgerPostInput) => {
        if (!refs.has(input.idempotencyKey))
          refs.set(input.idempotencyKey, `LED-${refs.size + 1}`);
        return { ledgerRef: refs.get(input.idempotencyKey) as string };
      }),
      holdCollection: jest.fn(async () => undefined),
      releaseHold: jest.fn(async () => undefined),
      reverseObligation: jest.fn(async (input: LedgerReverseInput) => ({
        correctionRef: `REV-${input.ledgerRef}`,
      })),
    };
  }

  let loan: FakeRow;
  let copy: FakeRow;
  const policyRow = (overrides: Record<string, unknown> = {}) => ({
    tenant_id: TENANT,
    organization_id: S1,
    policy_version: '2026-T1',
    currency: 'KES',
    cap_minor: 50000,
    appeal_window_days: 7,
    late_appeal_rule: 'ACCEPT_FOR_REVIEW',
    approved_at: new Date('2026-01-05T08:00:00.000Z'),
    approved_by: HEAD,
    ...overrides,
  });
  const rowsOf = (
    table: keyof ReturnType<typeof createFakeLibraryDb>['tables'],
  ) => db.tables[table].rows;

  beforeEach(async () => {
    jest.useFakeTimers(CLOCK);
    counter = 0;
    const role = (
      user_id: string,
      r: string,
      organization_id: string | null = S1,
      tenant_id = TENANT,
    ) => ({ user_id, tenant_id, organization_id, role: r });
    db = createFakeLibraryDb({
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
        {
          id: LEARNER,
          tenant_id: TENANT,
          organization_id: S1,
          profile_id: LEARNER_USER,
        },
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
        role(LIBRARIAN, 'librarian'),
        role(DUAL, 'librarian'),
        role(DUAL, 'principal'),
        role(HEAD, 'principal'),
        role(LEARNER_USER, 'student'),
        role(TEACHER_USER, 'teacher'),
        role(LIBRARIAN_S2, 'librarian', S2),
        role(HEAD_S2, 'principal', S2),
        role(LEARNER_S2_USER, 'student', S2),
        role(LIBRARIAN_TW, 'librarian', null),
        role(HEAD_TW, 'principal', null),
        role(LIBRARIAN_B, 'librarian', S_B, TENANT_B),
        role(HEAD_B, 'principal', S_B, TENANT_B),
        role(LEARNER_B_USER, 'student', S_B, TENANT_B),
      ],
      library_fine_policy_versions: [
        policyRow(),
        policyRow({ policy_version: '2026-R', late_appeal_rule: 'REFUSE' }),
        policyRow({
          tenant_id: TENANT_B,
          organization_id: S_B,
          currency: 'UGX',
          approved_by: HEAD_B,
        }),
      ],
    });
    prisma = viewAs<PrismaService>(db.prisma);
    ledger = makeLedger();
    const title = await db.prisma.library_titles.create({
      data: {
        tenant_id: TENANT,
        organization_id: S1,
        title: 'Things Fall Apart',
        category: 'fiction',
      },
    });
    copy = await db.prisma.library_copies.create({
      data: {
        tenant_id: TENANT,
        organization_id: S1,
        title_id: title.id,
        copy_identifier: 'C-001',
        custody_state: 'ON_LOAN',
        version: 2,
      },
    });
    loan = await db.prisma.library_loans.create({
      data: {
        tenant_id: TENANT,
        organization_id: S1,
        copy_id: copy.id,
        borrower_type: 'student',
        borrower_id: LEARNER,
        due_on: new Date('2026-04-20'),
        loaned_by: LIBRARIAN,
        intent_id: intent(),
      },
    });
  });

  afterEach(() => jest.useRealTimers());

  const assess = (actor: Actor, extra: Record<string, unknown> = {}) =>
    assessLibraryFine(prisma, ledger, actor, {
      intent_id: intent(),
      source_kind: 'LOAN' as const,
      source_id: loan.id,
      amount_minor: 3000,
      currency: 'KES',
      policy_version: '2026-T1',
      ...extra,
    });
  const appeal = (
    actor: Actor,
    fineId: string,
    reasoning = 'I returned it on time',
  ) =>
    fileLibraryFineAppeal(prisma, ledger, actor, fineId, {
      intent_id: intent(),
      reasoning,
    });
  const decide = (
    actor: Actor,
    fineId: string,
    decision: 'UPHOLD' | 'REVERSE',
    reasoning = 'Reviewed the desk record',
  ) =>
    decideLibraryFineAppeal(prisma, ledger, actor, fineId, {
      intent_id: intent(),
      decision,
      reasoning,
    });
  const refusal = async (promise: Promise<unknown>): Promise<Refusal> => {
    const outcome = await promise.then(
      () => null,
      (e: unknown) => e,
    );
    if (!isRefusal(outcome))
      throw new Error('expected the operation to be refused');
    return outcome;
  };

  it('BP-LIBRARY-FINE-ASSESS-AC-001 a loss record cannot directly mutate balance', async () => {
    // Recording a loss is a custody fact: no obligation, no ledger call, no balance.
    const loss = await recordLibraryLoss(prisma, librarian, {
      intent_id: intent(),
      copy_id: copy.id,
      loan_id: loan.id,
      kind: 'LOST',
      notes: 'Borrower reports it lost',
    });
    expect(rowsOf('library_fine_obligations')).toHaveLength(0);
    expect(ledger.postObligation).not.toHaveBeenCalled();

    // An unreviewed loss is not an eligible source.
    let refused = await refusal(
      assess(librarian, { source_kind: 'LOSS', source_id: loss.id }),
    );
    expect(refused.response.code).toBe('LIBRARY.FINE.SOURCE_NOT_ELIGIBLE');
    await reviewLibraryLoss(prisma, head, loss.id, {
      intent_id: intent(),
      expected_version: 1,
      decision: 'CONFIRM',
      notes: 'Confirmed at the desk',
    });

    // No approved policy version, a currency mismatch and no headroom all refuse (422).
    for (const [extra, code] of [
      [
        { source_kind: 'LOSS', source_id: loss.id, policy_version: '2025-T9' },
        'LIBRARY.FINE.NO_APPROVED_POLICY_VERSION',
      ],
      [
        { source_kind: 'LOSS', source_id: loss.id, currency: 'USD' },
        'LIBRARY.FINE.CURRENCY_MISMATCH',
      ],
      [
        { source_kind: 'LOSS', source_id: loss.id, amount_minor: 50001 },
        'LIBRARY.FINE.NO_HEADROOM',
      ],
    ] as const) {
      refused = await refusal(assess(librarian, extra));
      expect(refused.getStatus()).toBe(422);
      expect(refused.response.code).toBe(code);
    }
    expect(rowsOf('library_fine_obligations')).toHaveLength(0);
    expect(ledger.postObligation).not.toHaveBeenCalled();

    // The obligation is created through the ledger, bound to currency, policy and source.
    const intentId = intent();
    const fine = await assess(librarian, {
      intent_id: intentId,
      source_kind: 'LOSS',
      source_id: loss.id,
    });
    expect(fine).toMatchObject({
      amount: '30.00',
      amount_minor: 3000,
      currency: 'KES',
      policy_version: '2026-T1',
      ledger_ref: 'LED-1',
      state: 'ASSESSED',
      source_kind: 'LOSS',
    });
    expect(ledger.postObligation).toHaveBeenCalledWith(
      expect.objectContaining({
        currency: 'KES',
        amountMinor: 3000,
        policyVersion: '2026-T1',
        sourceRef: `LOSS:${loss.id}`,
        idempotencyKey: intentId,
      }),
    );
    // A retry returns the same obligation and posts nothing twice.
    const replay = await assess(librarian, {
      intent_id: intentId,
      source_kind: 'LOSS',
      source_id: loss.id,
    });
    expect(replay.id).toBe(fine.id);
    expect(ledger.postObligation).toHaveBeenCalledTimes(1);
    expect(rowsOf('library_fine_obligations')).toHaveLength(1);

    // Headroom is shared by every assessment on the source.
    refused = await refusal(
      assess(librarian, {
        source_kind: 'LOSS',
        source_id: loss.id,
        amount_minor: 47001,
      }),
    );
    expect(refused.response.code).toBe('LIBRARY.FINE.NO_HEADROOM');
    await expect(
      assess(librarian, {
        source_kind: 'LOSS',
        source_id: loss.id,
        amount_minor: 47000,
      }),
    ).resolves.toMatchObject({ amount_minor: 47000 });
    // The fine never blocks the return of the copy.
    await expect(
      recordLibraryReturn(prisma, librarian, loan.id, {
        intent_id: intent(),
      }),
    ).resolves.toMatchObject({ returned_at: expect.any(String) });
  });

  it('BP-LIBRARY-FINE-APPEAL-AC-001 a timely appeal preserves disputed value', async () => {
    const fine = await assess(dual);
    const day = (n: number) => new Date(START.getTime() + n * 86_400_000);

    // The borrower appeals inside the window; the value is preserved and held.
    jest.setSystemTime(day(6));
    const filed = await appeal(learner, fine.id);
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
    expect(ledger.holdCollection).toHaveBeenCalledWith(
      expect.objectContaining({ ledgerRef: 'LED-1' }),
    );
    // Only the borrower has standing; a second appeal is refused while one is open.
    expect((await refusal(appeal(teacher, fine.id))).getStatus()).toBe(404);
    expect((await refusal(appeal(learner, fine.id))).response.code).toBe(
      'LIBRARY.APPEAL.NOT_APPEALABLE',
    );

    // A role label cannot decide; the assessor cannot decide even holding the capability.
    expect(
      (await refusal(decide(librarian, fine.id, 'REVERSE'))).getStatus(),
    ).toBe(403);
    expect(
      (await refusal(decide(dual, fine.id, 'REVERSE'))).response.code,
    ).toBe('LIBRARY.APPEAL.ASSESSOR_CANNOT_DECIDE');
    expect(rowsOf('library_fine_appeals')[0].state).toBe('OPEN');

    // A distinct authorised reviewer reverses: a correction is APPENDED, nothing is rewritten.
    const decided = await decide(
      head,
      fine.id,
      'REVERSE',
      'The return was recorded on time',
    );
    expect(decided).toMatchObject({
      state: 'DECIDED',
      decision: 'REVERSED',
      decision_reasoning: 'The return was recorded on time',
      disputed_amount: '30.00',
    });
    expect(ledger.reverseObligation).toHaveBeenCalledTimes(1);
    expect(rowsOf('library_fine_appeals')[0]).toMatchObject({
      disputed_amount_minor: 3000,
      correction_ledger_ref: 'REV-LED-1',
      decided_by: HEAD,
    });
    expect(rowsOf('library_fine_obligations')[0]).toMatchObject({
      state: 'REVERSED',
      amount_minor: 3000,
      ledger_ref: 'LED-1',
    });
    expect(rowsOf('audit_logs').map((a) => a.action)).toEqual(
      expect.arrayContaining([
        'library.fine.assessed',
        'library.appeal.filed',
        'library.appeal.decided',
        'library.appeal.reversed',
      ]),
    );

    // Upholding releases the hold and keeps the amount.
    const second = await assess(dual, { amount_minor: 1000 });
    await appeal(learner, second.id);
    await decide(head, second.id, 'UPHOLD');
    expect(ledger.releaseHold).toHaveBeenCalledTimes(1);
    expect(
      rowsOf('library_fine_obligations').find((o) => o.id === second.id),
    ).toMatchObject({ state: 'ASSESSED', amount_minor: 1000 });

    // After the window the policy's own late-appeal rule applies, never a code default.
    const late = await assess(dual, { amount_minor: 500 });
    const refusedFine = await assess(dual, {
      amount_minor: 400,
      policy_version: '2026-R',
    });
    jest.setSystemTime(day(20));
    expect(await appeal(learner, late.id)).toMatchObject({
      late: true,
      state: 'OPEN',
    });
    expect((await refusal(appeal(learner, refusedFine.id))).response.code).toBe(
      'LIBRARY.APPEAL.WINDOW_CLOSED',
    );
  });

  it('shows a caller with no role in the fine school the same not-found as an unknown fine', async () => {
    const fine = await assess(librarian);
    // A school-B learner (same tenant) holds a role only in another school.
    const outsiderUser = 'c5000000-0000-4000-8000-000000000001';
    db.tables.user_roles.rows.push({
      user_id: outsiderUser,
      tenant_id: TENANT,
      organization_id: 'b2000000-0000-4000-8000-000000000002',
      role: 'student',
    });
    const outsider = { tenantId: TENANT, userId: outsiderUser };
    const foreign = await refusal(appeal(outsider, fine.id));
    const unknown = await refusal(
      appeal(outsider, 'ffffffff-ffff-4fff-8fff-ffffffffffff'),
    );
    expect(foreign.getStatus()).toBe(404);
    expect(foreign.response).toEqual(unknown.response);
    expect(rowsOf('library_fine_appeals')).toHaveLength(0);
    expect(rowsOf('library_fine_obligations')[0].state).toBe('ASSESSED');
  });

  it('refuses an assessment for a school with no configured currency', async () => {
    db.tables.tenants.rows[0].currency = null;
    const refused = await refusal(assess(librarian));
    expect(refused.getStatus()).toBe(404);
    expect(rowsOf('library_fine_obligations')).toHaveLength(0);
    expect(ledger.postObligation).not.toHaveBeenCalled();
  });

  // -------------------------------------------------------------------------
  // Supporting cases: one refusal, replay or race branch each. "Between the
  // check and the transaction" is modelled by a hook that lets a competing
  // writer commit exactly there, which the real database serialises with row
  // locks and the in-memory stand-in cannot.
  // -------------------------------------------------------------------------
  const NO_SUCH_ID = 'f0000000-0000-4000-8000-0000000000aa';
  // Patches the root client's delegate: the pre-checks read through it.
  const afterFirstRead = (
    tableName: string,
    method: string,
    competing: () => void,
  ) => {
    const delegate = db.prisma[tableName];
    const original = delegate[method];
    let fired = false;
    delegate[method] = async (...args: unknown[]) => {
      const seen = await original(...args);
      if (!fired) {
        fired = true;
        competing();
      }
      return seen;
    };
    return () => {
      delegate[method] = original;
    };
  };

  it('the unbound ledger fails closed and leaves no obligation or intent behind', async () => {
    const closed = new UnavailableLibraryFineLedger();
    const refused = await refusal(
      assessLibraryFine(prisma, closed, librarian, {
        intent_id: intent(),
        source_kind: 'LOAN',
        source_id: loan.id,
        amount_minor: 3000,
        currency: 'KES',
        policy_version: '2026-T1',
      }),
    );
    expect(refused).toBeInstanceOf(ServiceUnavailableException);
    expect(refused.response.code).toBe('LIBRARY.FINE.LEDGER_UNAVAILABLE');
    expect(rowsOf('library_fine_obligations')).toHaveLength(0);
    expect(rowsOf('library_intents')).toHaveLength(0);
    const calls = [
      () => closed.postObligation(),
      () => closed.holdCollection(),
      () => closed.releaseHold(),
      () => closed.reverseObligation(),
    ];
    for (const call of calls) {
      await expect(call()).rejects.toBeInstanceOf(ServiceUnavailableException);
    }
  });

  it('an unknown loss is not found, and a loss with no loan has no borrower to charge', async () => {
    expect(
      await refusal(
        assess(librarian, { source_kind: 'LOSS', source_id: NO_SUCH_ID }),
      ),
    ).toBeInstanceOf(NotFoundException);
    const loss = await recordLibraryLoss(prisma, librarian, {
      intent_id: intent(),
      copy_id: copy.id,
      kind: 'LOST',
      notes: 'Reported missing at inventory',
    });
    await reviewLibraryLoss(prisma, head, loss.id, {
      intent_id: intent(),
      expected_version: 1,
      decision: 'CONFIRM',
      notes: 'Confirmed at the desk',
    });
    const refused = await refusal(
      assess(librarian, { source_kind: 'LOSS', source_id: loss.id }),
    );
    expect(refused.getStatus()).toBe(422);
    expect(refused.response.code).toBe('LIBRARY.FINE.LOSS_HAS_NO_BORROWER');
    expect(rowsOf('library_fine_obligations')).toHaveLength(0);
  });

  it('a loss version row filed under another school does not count as the loss review', async () => {
    const loss = await recordLibraryLoss(prisma, librarian, {
      intent_id: intent(),
      copy_id: copy.id,
      loan_id: loan.id,
      kind: 'LOST',
      notes: 'Borrower reports it lost',
    });
    await reviewLibraryLoss(prisma, head, loss.id, {
      intent_id: intent(),
      expected_version: 1,
      decision: 'CONFIRM',
      notes: 'Confirmed at the desk',
    });
    for (const version of rowsOf('library_loss_versions')) {
      if (version.loss_id === loss.id) version.organization_id = S2;
    }
    const refused = await refusal(
      assess(librarian, { source_kind: 'LOSS', source_id: loss.id }),
    );
    expect(refused.response.code).toBe('LIBRARY.FINE.SOURCE_NOT_ELIGIBLE');
    expect(ledger.postObligation).not.toHaveBeenCalled();
  });

  it('headroom spent by a competing assessor before the transaction posts nothing to the ledger', async () => {
    const restore = afterFirstRead(
      'library_fine_obligations',
      'aggregate',
      () =>
        rowsOf('library_fine_obligations').push({
          id: 'f1000000-0000-4000-8000-000000000001',
          tenant_id: TENANT,
          organization_id: S1,
          source_kind: 'LOAN',
          source_id: loan.id,
          borrower_type: 'student',
          borrower_id: LEARNER,
          amount_minor: 30000,
          currency: 'KES',
          policy_version: '2026-T1',
          ledger_ref: 'LED-OTHER',
          state: 'ASSESSED',
          version: 1,
          assessed_by: DUAL,
          assessed_at: START,
          intent_id: intent(),
        }),
    );
    const refused = await refusal(
      assess(librarian, { amount_minor: 30000 }),
    ).finally(restore);
    expect(refused.getStatus()).toBe(409);
    expect(refused.response.code).toBe('LIBRARY.FINE.NO_HEADROOM');
    expect(rowsOf('library_fine_obligations')).toHaveLength(1);
    expect(ledger.postObligation).not.toHaveBeenCalled();
  });

  it('an appeal, and its decision, answer a retry with the first result', async () => {
    const fine = await assess(librarian);
    const filing = { intent_id: intent(), reasoning: 'I returned it on time' };
    const filed = await fileLibraryFineAppeal(
      prisma,
      ledger,
      learner,
      fine.id,
      filing,
    );
    const filedAgain = await fileLibraryFineAppeal(
      prisma,
      ledger,
      learner,
      fine.id,
      filing,
    );
    expect(filedAgain.id).toBe(filed.id);
    expect(ledger.holdCollection).toHaveBeenCalledTimes(1);
    // The appeal window has long closed by the time the acknowledgement is retried.
    jest.setSystemTime(new Date('2026-07-30T08:00:00.000Z'));
    const filedLate = await fileLibraryFineAppeal(
      prisma,
      ledger,
      learner,
      fine.id,
      filing,
    );
    expect(filedLate.id).toBe(filed.id);
    jest.setSystemTime(START);

    const decision = {
      intent_id: intent(),
      decision: 'REVERSE' as const,
      reasoning: 'The return was recorded on time',
    };
    const decided = await decideLibraryFineAppeal(
      prisma,
      ledger,
      head,
      fine.id,
      decision,
    );
    const decidedAgain = await decideLibraryFineAppeal(
      prisma,
      ledger,
      head,
      fine.id,
      decision,
    );
    expect(decidedAgain).toEqual(decided);
    expect(ledger.reverseObligation).toHaveBeenCalledTimes(1);
    expect(rowsOf('library_fine_appeals')).toHaveLength(1);
  });

  it('an appeal needs the approved policy version its window comes from', async () => {
    const fine = await assess(librarian);
    rowsOf('library_fine_policy_versions').length = 0;
    const refused = await refusal(appeal(learner, fine.id));
    expect(refused.getStatus()).toBe(422);
    expect(refused.response.code).toBe(
      'LIBRARY.FINE.NO_APPROVED_POLICY_VERSION',
    );
    expect(rowsOf('library_fine_appeals')).toHaveLength(0);
    expect(rowsOf('library_fine_obligations')[0].state).toBe('ASSESSED');
  });

  it('there is nothing to decide until an appeal is open', async () => {
    const fine = await assess(librarian);
    const refused = await refusal(decide(head, fine.id, 'UPHOLD'));
    expect(refused).toBeInstanceOf(ConflictException);
    expect(refused.response.code).toBe('LIBRARY.APPEAL.NONE_OPEN');
    expect(ledger.releaseHold).not.toHaveBeenCalled();
    expect(ledger.reverseObligation).not.toHaveBeenCalled();
  });

  it('an appeal decided by someone else first is not decided twice', async () => {
    const fine = await assess(librarian);
    await appeal(learner, fine.id);
    const restore = afterFirstRead('library_fine_appeals', 'findFirst', () => {
      rowsOf('library_fine_appeals')[0].state = 'DECIDED';
    });
    const refused = await refusal(decide(head, fine.id, 'REVERSE')).finally(
      restore,
    );
    expect(refused).toBeInstanceOf(ConflictException);
    expect(refused.response.code).toBe('LIBRARY.APPEAL.ALREADY_DECIDED');
    expect(ledger.reverseObligation).not.toHaveBeenCalled();
    expect(rowsOf('library_fine_obligations')[0].state).toBe('DISPUTED');
  });

  it('a reversal is written as ONE decision that already names its correction (the database CHECK needs both together)', async () => {
    const fine = await assess(librarian);
    await appeal(learner, fine.id);
    const stateWhenLedgerCalled: string[] = [];
    ledger.reverseObligation.mockImplementationOnce(
      async (input: LedgerReverseInput) => {
        stateWhenLedgerCalled.push(rowsOf('library_fine_appeals')[0].state);
        return { correctionRef: `REV-${input.ledgerRef}` };
      },
    );
    await decide(head, fine.id, 'REVERSE');
    // The ledger is called while the appeal is still OPEN under its row lock;
    // DECIDED is then written once, with the correction reference in it.
    expect(stateWhenLedgerCalled).toEqual(['OPEN']);
    expect(rowsOf('library_fine_appeals')[0]).toMatchObject({
      state: 'DECIDED',
      decision: 'REVERSED',
      correction_ledger_ref: 'REV-LED-1',
    });
  });

  it('an upheld appeal names no correction', async () => {
    const fine = await assess(librarian);
    await appeal(learner, fine.id);
    await decide(head, fine.id, 'UPHOLD');
    expect(rowsOf('library_fine_appeals')[0]).toMatchObject({
      state: 'DECIDED',
      decision: 'UPHELD',
    });
    expect(
      rowsOf('library_fine_appeals')[0].correction_ledger_ref ?? null,
    ).toBe(null);
  });

  it('a failure of the role store is not disguised as a missing fine', async () => {
    const fine = await assess(librarian);
    const outage = new Error('role store unavailable');
    const spy = jest
      .spyOn(db.prisma.user_roles, 'findMany')
      .mockRejectedValueOnce(outage);
    try {
      await expect(appeal(learner, fine.id)).rejects.toBe(outage);
    } finally {
      spy.mockRestore();
    }
    expect(rowsOf('library_fine_appeals')).toHaveLength(0);
  });

  it('a retried assessment or appeal whose result has since disappeared is a not-found, never a server error', async () => {
    const assessment = {
      intent_id: intent(),
      source_kind: 'LOAN' as const,
      source_id: loan.id,
      amount_minor: 3000,
      currency: 'KES',
      policy_version: '2026-T1',
    };
    const fine = await assessLibraryFine(prisma, ledger, librarian, assessment);
    const filing = { intent_id: intent(), reasoning: 'I returned it on time' };
    await fileLibraryFineAppeal(prisma, ledger, learner, fine.id, filing);

    rowsOf('library_fine_appeals').length = 0;
    await expect(
      fileLibraryFineAppeal(prisma, ledger, learner, fine.id, filing),
    ).rejects.toBeInstanceOf(NotFoundException);
    rowsOf('library_fine_obligations').length = 0;
    await expect(
      assessLibraryFine(prisma, ledger, librarian, assessment),
    ).rejects.toBeInstanceOf(NotFoundException);
  });

  it('a retried assessment returns the first obligation even though it consumed the whole headroom', async () => {
    const request = {
      intent_id: intent(),
      source_kind: 'LOAN' as const,
      source_id: loan.id,
      amount_minor: 50000,
      currency: 'KES',
      policy_version: '2026-T1',
    };
    const first = await assessLibraryFine(prisma, ledger, librarian, request);
    // The cap is spent; a fresh request for any amount is now refused...
    expect(
      (await refusal(assess(librarian, { amount_minor: 1 }))).response.code,
    ).toBe('LIBRARY.FINE.NO_HEADROOM');
    // ...but the retry of the request that spent it still resolves to its obligation.
    const again = await assessLibraryFine(prisma, ledger, librarian, request);
    expect(again.id).toBe(first.id);
    expect(rowsOf('library_fine_obligations')).toHaveLength(1);
    expect(ledger.postObligation).toHaveBeenCalledTimes(1);
  });

  it('a retried appeal returns the first appeal even after a refusing policy window has closed', async () => {
    const fine = await assess(librarian, {
      amount_minor: 1000,
      policy_version: '2026-R',
    });
    const filing = { intent_id: intent(), reasoning: 'I returned it on time' };
    const filed = await fileLibraryFineAppeal(
      prisma,
      ledger,
      learner,
      fine.id,
      filing,
    );
    jest.setSystemTime(new Date('2026-07-30T08:00:00.000Z'));
    // A new request is now refused by the policy's own rule...
    const fresh = await refusal(appeal(learner, fine.id));
    expect(fresh.response.code).toBe('LIBRARY.APPEAL.WINDOW_CLOSED');
    // ...yet the retry of the one that was filed in time resolves to it.
    const again = await fileLibraryFineAppeal(
      prisma,
      ledger,
      learner,
      fine.id,
      filing,
    );
    expect(again.id).toBe(filed.id);
    expect(rowsOf('library_fine_appeals')).toHaveLength(1);
  });

  // -------------------------------------------------------------------------
  // Mutation-pinned isolation (BP-GLOBAL-AC-012). scripts/library-mutation-proof.mjs
  // removes each school scope and tenant predicate below from the production
  // helpers one at a time; every removal must fail one of these tests.
  // -------------------------------------------------------------------------
  describe('isolation: sibling school and foreign tenant', () => {
    interface FineWorld {
      loanId: string;
      lossId: string;
      freshLossId: string;
      fineId: string;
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
    let warn: jest.SpyInstance;
    let own: FineWorld;
    let foreign: FineWorld;

    /** An open appeal on a fine assessed from a reviewed loss, plus a loss nobody has reviewed. */
    async function world(
      desk: { tenantId: string; userId: string },
      reviewer: { tenantId: string; userId: string },
      borrower: { tenantId: string; userId: string },
      loanRow: FakeRow,
      currency: string,
      organizationId: string,
    ): Promise<FineWorld> {
      const record = (
        extra: Pick<RecordLibraryLossDto, 'copy_id'> &
          Partial<RecordLibraryLossDto>,
      ) =>
        recordLibraryLoss(prisma, desk, {
          intent_id: intent(),
          kind: 'LOST' as const,
          notes: 'Borrower reports it lost',
          ...extra,
        });
      const reviewed = await record({
        copy_id: loanRow.copy_id,
        loan_id: loanRow.id,
      });
      await reviewLibraryLoss(prisma, reviewer, reviewed.id, {
        intent_id: intent(),
        expected_version: 1,
        decision: 'CONFIRM',
        notes: 'Confirmed at the desk',
      });
      // A second copy on loan whose loss is still waiting for review.
      const spare = await db.prisma.library_copies.create({
        data: {
          tenant_id: desk.tenantId,
          organization_id: organizationId,
          title_id: copy.title_id,
          copy_identifier: `SPARE-${organizationId.slice(0, 2)}`,
          custody_state: 'ON_LOAN',
          version: 2,
        },
      });
      const fresh = await record({ copy_id: spare.id });
      const fine = await assessLibraryFine(prisma, ledger, desk, {
        intent_id: intent(),
        source_kind: 'LOSS',
        source_id: reviewed.id,
        amount_minor: 3000,
        currency,
        policy_version: '2026-T1',
      });
      await fileLibraryFineAppeal(prisma, ledger, borrower, fine.id, {
        intent_id: intent(),
        reasoning: 'I returned it on time',
      });
      return {
        loanId: loanRow.id,
        lossId: reviewed.id,
        freshLossId: fresh.id,
        fineId: fine.id,
      };
    }

    beforeEach(async () => {
      warn = jest
        .spyOn(Logger.prototype, 'warn')
        .mockImplementation(() => undefined);
      // The school-one world uses the fixture's loan; the foreign tenant gets its own.
      own = await world(dual, head, learner, loan, 'KES', S1);
      const titleB = await db.prisma.library_titles.create({
        data: {
          tenant_id: TENANT_B,
          organization_id: S_B,
          title: 'Foreign',
          category: 'fiction',
        },
      });
      const copyB = await db.prisma.library_copies.create({
        data: {
          tenant_id: TENANT_B,
          organization_id: S_B,
          title_id: titleB.id,
          copy_identifier: 'B-001',
          custody_state: 'ON_LOAN',
          version: 2,
        },
      });
      const loanB = await db.prisma.library_loans.create({
        data: {
          tenant_id: TENANT_B,
          organization_id: S_B,
          copy_id: copyB.id,
          borrower_type: 'student',
          borrower_id: LEARNER_B,
          due_on: new Date('2026-04-20'),
          loaned_by: LIBRARIAN_B,
          intent_id: intent(),
        },
      });
      foreign = await world(librarianB, headB, learnerB, loanB, 'UGX', S_B);
    });
    afterEach(() => warn.mockRestore());

    const denials = () =>
      warn.mock.calls
        .map(([line]) => {
          try {
            return JSON.parse(String(line));
          } catch {
            return null;
          }
        })
        .filter((entry) => entry?.event === 'library.access.denied');

    /**
     * A request that resolved to nothing the caller may see names no school. A denial
     * that does name one was reached only after the record had been found, i.e. an
     * earlier scope check let it through. (The borrower-standing resolver names the
     * fine's school by design: it runs after the fine was read.)
     */
    const expectUnnamedSchools = () => {
      for (const entry of denials()) {
        if (entry.operation === 'library.borrower.resolve') continue;
        expect([entry.operation, entry.school]).toEqual([
          entry.operation,
          null,
        ]);
      }
    };

    const attacks = (
      who: { desk: Actor; head: Actor; borrower: Actor },
      ids: FineWorld,
      currency: string,
    ): Record<string, [() => Promise<unknown>, string]> => ({
      'assess a fine on a loan': [
        () =>
          assessLibraryFine(prisma, ledger, who.desk, {
            intent_id: intent(),
            source_kind: 'LOAN',
            source_id: ids.loanId,
            amount_minor: 1000,
            currency,
            policy_version: '2026-T1',
          }),
        'library.fine.assess',
      ],
      'assess a fine on a reviewed loss': [
        () =>
          assessLibraryFine(prisma, ledger, who.desk, {
            intent_id: intent(),
            source_kind: 'LOSS',
            source_id: ids.lossId,
            amount_minor: 1000,
            currency,
            policy_version: '2026-T1',
          }),
        'library.fine.assess',
      ],
      'review a loss': [
        () =>
          reviewLibraryLoss(prisma, who.head, ids.freshLossId, {
            intent_id: intent(),
            expected_version: 1,
            decision: 'CONFIRM',
            notes: 'Confirmed at the desk',
          }),
        'library.loss.review',
      ],
      'decide an appeal': [
        () =>
          decideLibraryFineAppeal(prisma, ledger, who.head, ids.fineId, {
            intent_id: intent(),
            decision: 'REVERSE' as const,
            reasoning: 'Reviewed the desk record',
          }),
        'library.appeal.decide',
      ],
    });

    const refuseAll = async (
      list: Record<string, [() => Promise<unknown>, string]>,
    ) => {
      const calls = ledger.postObligation.mock.calls.length;
      for (const [name, [attempt]] of Object.entries(list)) {
        const before = snapshot();
        const refused = await refusal(attempt());
        expect([name, refused?.constructor?.name]).toEqual([
          name,
          'NotFoundException',
        ]);
        expect([name, snapshot()]).toEqual([name, before]);
      }
      // The money side was never reached.
      expect(ledger.postObligation.mock.calls).toHaveLength(calls);
      expect(ledger.reverseObligation).not.toHaveBeenCalled();
    };

    it('a desk, head and borrower of ANOTHER SCHOOL of the same tenant are refused every fine operation', async () => {
      const outsider = {
        desk: librarianS2,
        head: headS2,
        borrower: learnerS2,
      };
      await refuseAll({
        ...attacks(outsider, own, 'KES'),
        'file an appeal on a fine': [
          () =>
            fileLibraryFineAppeal(prisma, ledger, learnerS2, own.fineId, {
              intent_id: intent(),
              reasoning: 'It was mine',
            }),
          'library.appeal.file',
        ],
      });
      expectUnnamedSchools();
      const reasons = denials().map((d) => [d.operation, d.reason]);
      expect(reasons).toEqual([
        ['library.fine.assess', 'SCOPE_MISS'],
        ['library.fine.assess', 'SCOPE_MISS'],
        ['library.loss.review', 'SCOPE_MISS'],
        ['library.appeal.decide', 'SCOPE_MISS'],
        // The fine lookup itself carries the caller's own borrower predicate, so
        // another borrower's fine is never loaded: a plain scope miss, with no
        // borrower resolution against the fine's school.
        ['library.appeal.file', 'SCOPE_MISS'],
      ]);
    });

    it('a TENANT-WIDE desk and head of another tenant, and its borrower, are refused every fine operation', async () => {
      const outsider = { desk: librarianTW, head: headTW, borrower: learner };
      await refuseAll({
        ...attacks(outsider, foreign, 'UGX'),
        'file an appeal on a fine': [
          () =>
            fileLibraryFineAppeal(prisma, ledger, learner, foreign.fineId, {
              intent_id: intent(),
              reasoning: 'It was mine',
            }),
          'library.appeal.file',
        ],
      });
      expectUnnamedSchools();
      const reasons = denials().map((d) => [d.operation, d.reason]);
      expect(reasons).toEqual([
        ['library.fine.assess', 'SCOPE_MISS'],
        ['library.fine.assess', 'SCOPE_MISS'],
        ['library.loss.review', 'SCOPE_MISS'],
        ['library.appeal.decide', 'SCOPE_MISS'],
        // A fine of another tenant is not found at all, before any standing is judged.
        ['library.appeal.file', 'SCOPE_MISS'],
      ]);
    });

    it("does not load another tenant's fine even when its borrower id equals the caller's own", async () => {
      const source = rowsOf('library_fine_obligations').find(
        (row) => row.id === foreign.fineId,
      );
      const planted = await db.prisma.library_fine_obligations.create({
        data: {
          ...source,
          id: 'f0000000-0000-4000-8000-0000000000f1',
          intent_id: intent(),
          tenant_id: TENANT_B,
          organization_id: S1,
          borrower_type: 'student',
          borrower_id: LEARNER,
        },
      });
      const before = snapshot();

      const refused = await refusal(appeal(learner, planted.id));

      expect(refused?.constructor?.name).toBe('NotFoundException');
      expect(snapshot()).toEqual(before);
    });
  });

  // -------------------------------------------------------------------------
  // The finance ledger is called INSIDE the transaction that holds the source
  // lock. Each call is journaled before it is made, bounded shorter than the
  // transaction, and keyed by the intent so a retry converges (FR-003).
  // -------------------------------------------------------------------------
  describe('finance-ledger calls are journaled, bounded and replayable', () => {
    const facts = (action: string) =>
      rowsOf('audit_logs').filter((row) => row.action === action);
    const never = () => new Promise<never>(() => undefined);
    let shortened: number;
    beforeEach(() => {
      shortened = LIBRARY_LEDGER_LIMITS.callTimeoutMs;
      LIBRARY_LEDGER_LIMITS.callTimeoutMs = 20;
    });
    afterEach(() => {
      LIBRARY_LEDGER_LIMITS.callTimeoutMs = shortened;
      jest.restoreAllMocks();
    });

    it('writes one pending fact before the call and one assessed fact with the effect', async () => {
      const intentId = intent();
      const fine = await assess(librarian, { intent_id: intentId });
      expect(facts('library.ledger.pending')).toEqual([
        expect.objectContaining({
          status: 'pending',
          resource_type: 'library_ledger_effect',
          user_id: LIBRARIAN,
          resource_id: intentId,
          changes: {
            organization_id: S1,
            intent_id: intentId,
            effect: 'POST_OBLIGATION',
            binding_digest: expect.stringMatching(/^[0-9a-f]{64}$/),
            source_kind: 'LOAN',
            source_id: loan.id,
            amount_minor: 3000,
            currency: 'KES',
            policy_version: '2026-T1',
            borrower_ref: `student:${LEARNER}`,
          },
        }),
      ]);
      expect(facts('library.ledger.refused')).toHaveLength(0);
      expect(facts('library.fine.assessed')).toHaveLength(1);
      expect(ledger.postObligation).toHaveBeenCalledWith(
        expect.objectContaining({ idempotencyKey: intentId }),
      );
      expect(fine.state).toBe('ASSESSED');
    });

    it('fails a ledger that does not answer in time cleanly, keeps the effect visibly pending, and converges on retry', async () => {
      const error = jest
        .spyOn(Logger.prototype, 'error')
        .mockImplementation(() => undefined);
      const intentId = intent();
      ledger.postObligation.mockImplementationOnce(never);
      const refused = await refusal(assess(librarian, { intent_id: intentId }));
      expect(refused).toBeInstanceOf(LibraryLedgerTimeoutException);
      expect(refused.getStatus()).toBe(503);
      expect(refused.response.code).toBe('LIBRARY.FINE.LEDGER_TIMEOUT');
      // Nothing was committed here ...
      expect(rowsOf('library_fine_obligations')).toHaveLength(0);
      expect(rowsOf('library_intents')).toHaveLength(0);
      // ... but the unknown outcome is not lost: it is pending, and logged.
      expect(facts('library.ledger.pending')).toHaveLength(1);
      expect(facts('library.ledger.refused')).toHaveLength(0);
      expect(String(error.mock.calls[0][0])).toContain(
        'library.ledger.indeterminate',
      );
      expect(String(error.mock.calls[0][0])).not.toContain(intentId);

      // The retry uses the same key, so the ledger answers with the same effect.
      const fine = await assess(librarian, { intent_id: intentId });
      expect(rowsOf('library_fine_obligations')).toHaveLength(1);
      expect(ledger.postObligation).toHaveBeenCalledTimes(2);
      expect(
        ledger.postObligation.mock.calls.map((call) => call[0].idempotencyKey),
      ).toEqual([intentId, intentId]);
      expect(fine.ledger_ref).toBe('LED-1');
      expect(facts('library.ledger.pending')).toHaveLength(2);
    });

    it('closes the fact as refused when the ledger itself refuses, and never calls an unrecorded effect', async () => {
      const error = jest
        .spyOn(Logger.prototype, 'error')
        .mockImplementation(() => undefined);
      ledger.postObligation.mockRejectedValueOnce(
        new ConflictException({ code: 'LEDGER.PERIOD_CLOSED' }),
      );
      const refused = await refusal(assess(librarian));
      expect(refused).toBeInstanceOf(ConflictException);
      expect(facts('library.ledger.pending')).toHaveLength(1);
      expect(facts('library.ledger.refused')).toHaveLength(1);
      expect(error).not.toHaveBeenCalled();
      expect(rowsOf('library_fine_obligations')).toHaveLength(0);
    });

    it("still answers with the ledger's own refusal when the refused fact cannot be written", async () => {
      const create = db.prisma.audit_logs.create.bind(db.prisma.audit_logs);
      jest
        .spyOn(db.prisma.audit_logs, 'create')
        .mockImplementation(((args: { data: { action: string } }) =>
          args.data.action === 'library.ledger.refused'
            ? Promise.reject(new Error('audit store down'))
            : create(args)) as never);
      ledger.postObligation.mockRejectedValueOnce(
        new ConflictException({ code: 'LEDGER.PERIOD_CLOSED' }),
      );
      const refused = await refusal(assess(librarian));
      // The caller learns the real reason; the lost journal write masks nothing.
      expect(refused).toBeInstanceOf(ConflictException);
      expect(refused.response.code).toBe('LEDGER.PERIOD_CLOSED');
      expect(facts('library.ledger.pending')).toHaveLength(1);
      expect(facts('library.ledger.refused')).toHaveLength(0);
      expect(rowsOf('library_fine_obligations')).toHaveLength(0);
    });

    it('keeps an unknown failure pending and logs it as indeterminate', async () => {
      const error = jest
        .spyOn(Logger.prototype, 'error')
        .mockImplementation(() => undefined);
      ledger.postObligation.mockRejectedValueOnce(new Error('socket hang up'));
      await expect(assess(librarian)).rejects.toThrow('socket hang up');
      expect(facts('library.ledger.pending')).toHaveLength(1);
      expect(facts('library.ledger.refused')).toHaveLength(0);
      expect(String(error.mock.calls[0][0])).toContain(
        'library.ledger.indeterminate',
      );
    });

    it('refuses a changed retry of an intent whose first effect has an unknown outcome, and still converges for the same content', async () => {
      jest.spyOn(Logger.prototype, 'error').mockImplementation(() => undefined);
      const intentId = intent();
      ledger.postObligation.mockImplementationOnce(never);
      await refusal(
        assess(librarian, { intent_id: intentId, amount_minor: 1000 }),
      );
      // The transaction (and the intent digest) rolled back; the ledger may hold 1000.
      expect(rowsOf('library_intents')).toHaveLength(0);

      const changed = await refusal(
        assess(librarian, { intent_id: intentId, amount_minor: 2000 }),
      );
      expect(changed.getStatus()).toBe(409);
      expect(changed.response.code).toBe('LIBRARY.INTENT.REUSED');
      expect(ledger.postObligation).toHaveBeenCalledTimes(1);
      expect(rowsOf('library_fine_obligations')).toHaveLength(0);

      const same = await assess(librarian, {
        intent_id: intentId,
        amount_minor: 1000,
      });
      expect(same.amount_minor).toBe(1000);
      expect(ledger.postObligation).toHaveBeenCalledTimes(2);
    });

    it.each(['actor', 'reason', 'actor and reason'])(
      'preserves the original assessment %s after a lost ledger acknowledgement',
      async (change) => {
        jest
          .spyOn(Logger.prototype, 'error')
          .mockImplementation(() => undefined);
        const request = {
          intent_id: intent(),
          reason: 'Original assessment reason',
        };
        ledger.postObligation.mockRejectedValueOnce(
          new Error('lost acknowledgement'),
        );
        await expect(assess(dual, request)).rejects.toThrow(
          'lost acknowledgement',
        );
        expect(rowsOf('library_intents')).toHaveLength(0);
        expect(facts('library.ledger.pending')).toHaveLength(1);

        await expect(
          assess(change.includes('actor') ? librarian : dual, {
            ...request,
            reason: change.includes('reason')
              ? 'Replacement reason'
              : request.reason,
          }),
        ).rejects.toMatchObject({
          response: { code: 'LIBRARY.INTENT.REUSED' },
        });
        expect(rowsOf('library_fine_obligations')).toHaveLength(0);
        expect(ledger.postObligation).toHaveBeenCalledTimes(1);

        const fine = await assess(dual, request);
        expect(rowsOf('library_fine_obligations')[0]).toMatchObject({
          assessed_by: DUAL,
          reason: request.reason,
        });
        await appeal(learner, fine.id);
        await expect(decide(dual, fine.id, 'UPHOLD')).rejects.toMatchObject({
          response: { code: 'LIBRARY.APPEAL.ASSESSOR_CANNOT_DECIDE' },
        });
      },
    );

    it('preserves appeal reasoning across an unknown hold outcome', async () => {
      jest.spyOn(Logger.prototype, 'error').mockImplementation(() => undefined);
      const fine = await assess(librarian);
      const request = {
        intent_id: intent(),
        reasoning: 'Original borrower statement',
      };
      ledger.holdCollection.mockRejectedValueOnce(
        new Error('lost hold acknowledgement'),
      );
      await expect(
        fileLibraryFineAppeal(prisma, ledger, learner, fine.id, request),
      ).rejects.toThrow('lost hold acknowledgement');
      expect(rowsOf('library_fine_appeals')).toHaveLength(0);
      await expect(
        fileLibraryFineAppeal(prisma, ledger, learner, fine.id, {
          ...request,
          reasoning: 'Replacement borrower statement',
        }),
      ).rejects.toMatchObject({ response: { code: 'LIBRARY.INTENT.REUSED' } });
      expect(rowsOf('library_fine_appeals')).toHaveLength(0);
      await fileLibraryFineAppeal(prisma, ledger, learner, fine.id, request);
      expect(rowsOf('library_fine_appeals')[0]).toMatchObject({
        filed_by: LEARNER_USER,
        reasoning: request.reasoning,
      });
    });

    it.each(['UPHOLD', 'REVERSE'] as const)(
      'preserves the decider and reasoning across an unknown %s outcome',
      async (decision) => {
        jest
          .spyOn(Logger.prototype, 'error')
          .mockImplementation(() => undefined);
        const fine = await assess(librarian);
        await appeal(learner, fine.id);
        const request = {
          intent_id: intent(),
          decision,
          reasoning: 'Original decision reasoning',
        };
        const effect =
          decision === 'UPHOLD' ? ledger.releaseHold : ledger.reverseObligation;
        effect.mockRejectedValueOnce(
          new Error('lost decision acknowledgement'),
        );
        await expect(
          decideLibraryFineAppeal(prisma, ledger, head, fine.id, request),
        ).rejects.toThrow('lost decision acknowledgement');
        for (const [reviewer, reasoning] of [
          [dual, request.reasoning],
          [head, 'Replacement decision reasoning'],
        ] as const) {
          await expect(
            decideLibraryFineAppeal(prisma, ledger, reviewer, fine.id, {
              ...request,
              reasoning,
            }),
          ).rejects.toMatchObject({
            response: { code: 'LIBRARY.INTENT.REUSED' },
          });
          expect(rowsOf('library_fine_appeals')[0].state).toBe('OPEN');
        }
        await decideLibraryFineAppeal(prisma, ledger, head, fine.id, request);
        expect(rowsOf('library_fine_appeals')[0]).toMatchObject({
          state: 'DECIDED',
          decided_by: HEAD,
          decision_reasoning: request.reasoning,
        });
      },
    );

    it('allows changed content once the ledger itself refused the first attempt', async () => {
      const intentId = intent();
      ledger.postObligation.mockRejectedValueOnce(
        new ConflictException({ code: 'LEDGER.PERIOD_CLOSED' }),
      );
      await refusal(
        assess(librarian, { intent_id: intentId, amount_minor: 1000 }),
      );
      const fine = await assess(librarian, {
        intent_id: intentId,
        amount_minor: 2000,
      });
      expect(fine.amount_minor).toBe(2000);
    });

    it('keeps an unresolved ledger effect reserved against the headroom until it resolves', async () => {
      jest.spyOn(Logger.prototype, 'error').mockImplementation(() => undefined);
      const lost = intent();
      ledger.postObligation.mockImplementationOnce(never);
      await refusal(
        assess(librarian, { intent_id: lost, amount_minor: 30000 }),
      );
      // cap 50000: 30000 may already be posted, so another 30000 does not fit ...
      const other = await refusal(assess(librarian, { amount_minor: 30000 }));
      expect(other.getStatus()).toBe(422);
      expect(other.response.code).toBe('LIBRARY.FINE.NO_HEADROOM');
      expect(ledger.postObligation).toHaveBeenCalledTimes(1);
      // ... an amount that fits beside it does, ...
      await assess(librarian, { amount_minor: 20000 });
      // ... and the original intent is not blocked by its own reservation.
      const fine = await assess(librarian, {
        intent_id: lost,
        amount_minor: 30000,
      });
      expect(fine.amount_minor).toBe(30000);
      expect(rowsOf('library_fine_obligations')).toHaveLength(2);
    });

    it('releases the reservation when the ledger definitively refused the effect', async () => {
      ledger.postObligation.mockRejectedValueOnce(
        new ConflictException({ code: 'LEDGER.PERIOD_CLOSED' }),
      );
      await refusal(assess(librarian, { amount_minor: 30000 }));
      const fine = await assess(librarian, { amount_minor: 30000 });
      expect(fine.amount_minor).toBe(30000);
    });

    it('revalidates the borrower under a lock inside the transaction', async () => {
      const restore = afterFirstRead(
        'library_fine_obligations',
        'aggregate',
        () => {
          const student = rowsOf('students').find((r) => r.id === LEARNER);
          if (!student) throw new Error('missing learner row');
          student.deleted_at = START;
        },
      );
      const refused = await refusal(assess(librarian)).finally(restore);
      expect(refused.getStatus()).toBe(409);
      expect(refused.response.code).toBe('LIBRARY.FINE.SCOPE_MISMATCH');
      expect(ledger.postObligation).not.toHaveBeenCalled();
      expect(rowsOf('library_fine_obligations')).toHaveLength(0);
    });

    it('sends nothing when the pending fact cannot be written', async () => {
      jest
        .spyOn(db.prisma.audit_logs, 'create')
        .mockRejectedValueOnce(new Error('audit store down'));
      const refused = await refusal(assess(librarian));
      expect(refused).toBeInstanceOf(ServiceUnavailableException);
      expect(refused.response.code).toBe('LIBRARY.FINE.LEDGER_UNAVAILABLE');
      expect(ledger.postObligation).not.toHaveBeenCalled();
      expect(rowsOf('library_fine_obligations')).toHaveLength(0);
    });

    it('journals the hold, the reversal and the release, and rolls an appeal back when the hold times out', async () => {
      const fine = await assess(librarian);
      ledger.holdCollection.mockImplementationOnce(never);
      const timedOut = await refusal(appeal(learner, fine.id));
      expect(timedOut.response.code).toBe('LIBRARY.FINE.LEDGER_TIMEOUT');
      // The appeal did not happen and the fine is exactly as it was.
      expect(rowsOf('library_fine_appeals')).toHaveLength(0);
      expect(rowsOf('library_fine_obligations')[0].state).toBe('ASSESSED');

      await appeal(learner, fine.id);
      await decide(head, fine.id, 'REVERSE');
      const effects = facts('library.ledger.pending').map(
        (row) => row.changes.effect,
      );
      expect(effects).toEqual([
        'POST_OBLIGATION',
        'HOLD_COLLECTION',
        'HOLD_COLLECTION',
        'REVERSE_OBLIGATION',
      ]);

      const other = await assess(librarian, { amount_minor: 1000 });
      await appeal(learner, other.id);
      await decide(head, other.id, 'UPHOLD');
      expect(
        facts('library.ledger.pending').map((row) => row.changes.effect),
      ).toContain('RELEASE_HOLD');
    });

    it('counts the assessed, appealed and reversed facts as spec signals without any id', async () => {
      const lines: string[] = [];
      jest
        .spyOn(Logger.prototype, 'log')
        .mockImplementation((message: unknown) => {
          lines.push(String(message));
        });
      const fine = await assess(librarian);
      await appeal(learner, fine.id);
      await decide(head, fine.id, 'REVERSE');
      const signals = lines
        .filter((line) => line.startsWith('{'))
        .map((line) => JSON.parse(line).signal)
        .filter(Boolean);
      expect(signals).toEqual([
        'library.fine.assessed',
        'library.fine.appealed',
        'library.fine.reversed',
      ]);
      expect(lines.join('\n')).not.toContain(fine.id);
    });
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
