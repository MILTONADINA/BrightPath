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
import { recordLibraryLoss, reviewLibraryLoss } from './library.helper';
import { recordLibraryReturn } from './library-return.helper';
import { createFakeLibraryDb } from '../../test/support/library-fake-db';

// PENDING-MIGRATION-COVERAGE: library_titles @ 20261009002300_bpa_library.sql
// PENDING-MIGRATION-COVERAGE: library_copies @ 20261009002300_bpa_library.sql
// PENDING-MIGRATION-COVERAGE: library_licences @ 20261009002300_bpa_library.sql
// PENDING-MIGRATION-COVERAGE: library_custody_transitions @ 20261009002300_bpa_library.sql
// PENDING-MIGRATION-COVERAGE: library_loans @ 20261009002300_bpa_library.sql
// PENDING-MIGRATION-COVERAGE: library_losses @ 20261009002300_bpa_library.sql
// PENDING-MIGRATION-COVERAGE: library_loss_versions @ 20261009002300_bpa_library.sql
// PENDING-MIGRATION-COVERAGE: library_fine_policy_versions @ 20261009002300_bpa_library.sql
// PENDING-MIGRATION-COVERAGE: library_fine_obligations @ 20261009002300_bpa_library.sql
// PENDING-MIGRATION-COVERAGE: library_fine_appeals @ 20261009002300_bpa_library.sql
// PENDING-MIGRATION-COVERAGE: library_intents @ 20261009002300_bpa_library.sql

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
  const librarian = { tenantId: TENANT, userId: LIBRARIAN };
  const dual = { tenantId: TENANT, userId: DUAL };
  const head = { tenantId: TENANT, userId: HEAD };
  const learner = { tenantId: TENANT, userId: LEARNER_USER };
  const teacher = { tenantId: TENANT, userId: TEACHER_USER };
  const START = new Date('2026-05-04T08:00:00.000Z');
  const CLOCK = {
    now: START,
    doNotFake: [
      'nextTick',
      'setImmediate',
      'clearImmediate',
      'setTimeout',
      'clearTimeout',
      'setInterval',
      'clearInterval',
      'queueMicrotask',
    ],
  } as const;

  let db: ReturnType<typeof createFakeLibraryDb>;
  let prisma: PrismaService;
  let ledger: ReturnType<typeof makeLedger>;
  let counter = 0;
  const intent = () =>
    `e0000000-0000-4000-8000-${String(++counter).padStart(12, '0')}`;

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

  let loan: any;
  let copy: any;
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
    jest.useFakeTimers(CLOCK as any);
    counter = 0;
    const role = (user_id: string, r: string) => ({
      user_id,
      tenant_id: TENANT,
      organization_id: S1,
      role: r,
    });
    db = createFakeLibraryDb({
      tenants: [{ id: TENANT, currency: 'KES', timezone: 'Africa/Nairobi' }],
      organizations: [{ id: S1, tenant_id: TENANT, type: 'school' }],
      students: [
        {
          id: LEARNER,
          tenant_id: TENANT,
          organization_id: S1,
          profile_id: LEARNER_USER,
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
      ],
      library_fine_policy_versions: [
        policyRow(),
        policyRow({ policy_version: '2026-R', late_appeal_rule: 'REFUSE' }),
      ],
    });
    prisma = db.prisma as unknown as PrismaService;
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

  const assess = (actor: any, extra: Record<string, unknown> = {}) =>
    assessLibraryFine(prisma, ledger as any, actor, {
      intent_id: intent(),
      source_kind: 'LOAN',
      source_id: loan.id,
      amount_minor: 3000,
      currency: 'KES',
      policy_version: '2026-T1',
      ...extra,
    } as any);
  const appeal = (
    actor: any,
    fineId: string,
    reasoning = 'I returned it on time',
  ) =>
    fileLibraryFineAppeal(prisma, ledger as any, actor, fineId, {
      intent_id: intent(),
      reasoning,
    } as any);
  const decide = (
    actor: any,
    fineId: string,
    decision: 'UPHOLD' | 'REVERSE',
    reasoning = 'Reviewed the desk record',
  ) =>
    decideLibraryFineAppeal(prisma, ledger as any, actor, fineId, {
      intent_id: intent(),
      decision,
      reasoning,
    } as any);
  const refusal = async (promise: Promise<unknown>) =>
    (await promise.then(
      () => null,
      (e) => e,
    )) as any;

  it('BP-LIBRARY-FINE-ASSESS-AC-001 a loss record cannot directly mutate balance', async () => {
    // Recording a loss is a custody fact: no obligation, no ledger call, no balance.
    const loss = await recordLibraryLoss(prisma, librarian, {
      intent_id: intent(),
      copy_id: copy.id,
      loan_id: loan.id,
      kind: 'LOST',
      notes: 'Borrower reports it lost',
    } as any);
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
    } as any);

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
      } as any),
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
    delegate[method] = async (...args: any[]) => {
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
      assessLibraryFine(prisma, closed as any, librarian, {
        intent_id: intent(),
        source_kind: 'LOAN',
        source_id: loan.id,
        amount_minor: 3000,
        currency: 'KES',
        policy_version: '2026-T1',
      } as any),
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
    } as any);
    await reviewLibraryLoss(prisma, head, loss.id, {
      intent_id: intent(),
      expected_version: 1,
      decision: 'CONFIRM',
      notes: 'Confirmed at the desk',
    } as any);
    const refused = await refusal(
      assess(librarian, { source_kind: 'LOSS', source_id: loss.id }),
    );
    expect(refused.getStatus()).toBe(422);
    expect(refused.response.code).toBe('LIBRARY.FINE.LOSS_HAS_NO_BORROWER');
    expect(rowsOf('library_fine_obligations')).toHaveLength(0);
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
      ledger as any,
      learner,
      fine.id,
      filing as any,
    );
    const filedAgain = await fileLibraryFineAppeal(
      prisma,
      ledger as any,
      learner,
      fine.id,
      filing as any,
    );
    expect(filedAgain.id).toBe(filed.id);
    expect(ledger.holdCollection).toHaveBeenCalledTimes(1);
    // The appeal window has long closed by the time the acknowledgement is retried.
    jest.setSystemTime(new Date('2026-07-30T08:00:00.000Z'));
    const filedLate = await fileLibraryFineAppeal(
      prisma,
      ledger as any,
      learner,
      fine.id,
      filing as any,
    );
    expect(filedLate.id).toBe(filed.id);
    jest.setSystemTime(START);

    const decision = {
      intent_id: intent(),
      decision: 'REVERSE',
      reasoning: 'The return was recorded on time',
    };
    const decided = await decideLibraryFineAppeal(
      prisma,
      ledger as any,
      head,
      fine.id,
      decision as any,
    );
    const decidedAgain = await decideLibraryFineAppeal(
      prisma,
      ledger as any,
      head,
      fine.id,
      decision as any,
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
      source_kind: 'LOAN',
      source_id: loan.id,
      amount_minor: 3000,
      currency: 'KES',
      policy_version: '2026-T1',
    } as any;
    const fine = await assessLibraryFine(
      prisma,
      ledger as any,
      librarian,
      assessment,
    );
    const filing = { intent_id: intent(), reasoning: 'I returned it on time' };
    await fileLibraryFineAppeal(
      prisma,
      ledger as any,
      learner,
      fine.id,
      filing as any,
    );

    rowsOf('library_fine_appeals').length = 0;
    await expect(
      fileLibraryFineAppeal(
        prisma,
        ledger as any,
        learner,
        fine.id,
        filing as any,
      ),
    ).rejects.toBeInstanceOf(NotFoundException);
    rowsOf('library_fine_obligations').length = 0;
    await expect(
      assessLibraryFine(prisma, ledger as any, librarian, assessment),
    ).rejects.toBeInstanceOf(NotFoundException);
  });

  it('a retried assessment returns the first obligation even though it consumed the whole headroom', async () => {
    const request = {
      intent_id: intent(),
      source_kind: 'LOAN',
      source_id: loan.id,
      amount_minor: 50000,
      currency: 'KES',
      policy_version: '2026-T1',
    } as any;
    const first = await assessLibraryFine(
      prisma,
      ledger as any,
      librarian,
      request,
    );
    // The cap is spent; a fresh request for any amount is now refused...
    expect(
      (await refusal(assess(librarian, { amount_minor: 1 }))).response.code,
    ).toBe('LIBRARY.FINE.NO_HEADROOM');
    // ...but the retry of the request that spent it still resolves to its obligation.
    const again = await assessLibraryFine(
      prisma,
      ledger as any,
      librarian,
      request,
    );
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
      ledger as any,
      learner,
      fine.id,
      filing as any,
    );
    jest.setSystemTime(new Date('2026-07-30T08:00:00.000Z'));
    // A new request is now refused by the policy's own rule...
    const fresh = await refusal(appeal(learner, fine.id));
    expect(fresh.response.code).toBe('LIBRARY.APPEAL.WINDOW_CLOSED');
    // ...yet the retry of the one that was filed in time resolves to it.
    const again = await fileLibraryFineAppeal(
      prisma,
      ledger as any,
      learner,
      fine.id,
      filing as any,
    );
    expect(again.id).toBe(filed.id);
    expect(rowsOf('library_fine_appeals')).toHaveLength(1);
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
          changes: {
            organization_id: S1,
            intent_id: intentId,
            effect: 'POST_OBLIGATION',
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
