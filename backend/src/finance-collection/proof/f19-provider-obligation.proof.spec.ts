/**
 * Feature 19 proof rows FR-011, FR-012, FR-017 and FR-019. The provider rows
 * run the real intent, callback and admission services on the sandbox adapter
 * (no network, no live key); the obligation rows run the real batch helpers.
 */
import 'reflect-metadata';
import { NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { DomainException } from '../../common/errors/domain.exception';
import { ErrorCode } from '../../common/errors/error-codes';
import {
  evaluateDuePolicy,
  missingDecisions,
  type FinanceDueEvaluationInput,
  type FinanceDuePolicyDecisions,
} from '../due-policy/finance-due-policy-evaluator';
import { FinanceObligationBatchCreateDto } from '../obligations/finance-obligation-batch.dto';
import {
  computeDueDate,
  itemIntentId,
  loadPublishedVersion,
  type PublishedVersion,
} from '../obligations/finance-obligation-capture.helper';
import {
  decideBatchItem,
  type IssueContext,
} from '../obligations/finance-obligation-issue.helper';
import { decidePayer } from '../obligations/finance-obligation-payer.helper';
import {
  PROVIDER_OPERATION_ADMISSIONS,
  findAdmission,
  isAdmissible,
} from '../provider/provider-admission.register';
import {
  containsCardNumber,
  holdsCardOrCredential,
  redactForLog,
  refuseCardOrCredential,
} from '../provider/provider-sensitive-data.helper';
import {
  ACCOUNT,
  ACTOR,
  OPERATION,
  SCHOOL,
  TENANT,
  admission,
  harness,
  intentDto,
  signedCallback,
  successEvent,
} from '../provider/provider.spec-harness';

const CARD = '4012888888881881'; // Luhn-valid published sandbox PAN

describe('BP-CAND-0261 FR-011 every provider operation is admitted separately and proven', () => {
  it('BP-CAND-0261 FR-011 an entry missing any named country, currency, product, version, account, mode, custody, approval, runbook or alert is not admissible', () => {
    expect(isAdmissible(admission())).toBe(true);
    for (const field of [
      'country',
      'currency',
      'product',
      'version',
      'merchant_account_ref',
      'credential_custody_ref',
      'approval_ref',
      'runbook_ref',
      'alert_ref',
    ] as const) {
      expect({ field, ok: isAdmissible(admission({ [field]: '' })) }).toEqual({
        field,
        ok: false,
      });
    }
    expect(isAdmissible(admission({ mode: 'staging' as 'live' }))).toBe(false);
    expect(PROVIDER_OPERATION_ADMISSIONS).toHaveLength(0);
  });

  it('BP-CAND-0261 FR-011 the admission is per operation: a second operation id on the same account is not admitted by the first', () => {
    const register = [admission()];
    expect(
      findAdmission(register, OPERATION, 'inbound_collection'),
    ).toBeDefined();
    expect(
      findAdmission(register, 'sandbox.ke.collect.v2', 'inbound_collection'),
    ).toBeUndefined();
    expect(
      findAdmission(
        [admission({ mode: 'live' })],
        OPERATION,
        'inbound_collection',
      )?.mode,
    ).toBe('live');
  });

  it('BP-CAND-0261 FR-011 a live admission is never served by the sandbox adapter, so no request leaves the process', async () => {
    const h = harness({ register: [admission({ mode: 'live' })] });
    await expect(
      h.intents.initiate(TENANT, h.scope, ACTOR, 'key-proof-0111', intentDto()),
    ).rejects.toBeInstanceOf(DomainException);
    expect(h.initiateSpy).not.toHaveBeenCalled();
    expect(h.db.provider_intents.rows).toHaveLength(0);
  });

  it('BP-CAND-0261 FR-011 the adapter receives only the server-derived effect, amount, currency and the registered account', async () => {
    const h = harness();
    await h.intents.initiate(
      TENANT,
      h.scope,
      ACTOR,
      'key-proof-0112',
      intentDto(),
    );
    const sent = h.initiateSpy.mock.calls[0][0];
    expect(sent).toMatchObject({ amount: '1500.00', currency: 'KES' });
    expect(sent.effect_id).toBe(h.db.provider_intents.rows[0].effect_id);
    expect(sent.admission.merchant_account_ref).toBe(ACCOUNT);
    expect(Object.keys(sent).sort()).toEqual([
      'admission',
      'amount',
      'currency',
      'effect_id',
    ]);
  });

  it('BP-CAND-0261 FR-011 a callback is trusted only by signature over the raw bytes, account and exact reserved amount', async () => {
    const settledRows = async (key: string, over: Record<string, unknown>) => {
      const h = harness();
      const res = await h.intents.initiate(
        TENANT,
        h.scope,
        ACTOR,
        key,
        intentDto(),
      );
      const cb = signedCallback(successEvent(res.effect_id, over));
      await h.callbacks.receive(OPERATION, cb.raw, cb.headers);
      return h.db.provider_settlements.rows;
    };
    expect(
      await settledRows('key-proof-0113', { amount: '1.00' }),
    ).toHaveLength(0);
    expect(
      await settledRows('key-proof-0114', { currency: 'UGX' }),
    ).toHaveLength(0);
    expect(
      await settledRows('key-proof-0115', { account_ref: 'acct-other' }),
    ).toHaveLength(0);
    const exact = await settledRows('key-proof-0116', {});
    expect(exact).toHaveLength(1);
    expect(exact[0]).toMatchObject({
      tenant_id: TENANT,
      organization_id: SCHOOL,
    });
    expect(
      new Prisma.Decimal(exact[0].amount as Prisma.Decimal).toFixed(2),
    ).toBe('1500.00');
  });

  it('BP-CAND-0261 FR-011 a disabled operation refuses a callback and stores nothing', async () => {
    const h = harness({ register: [admission({ disabled: true })] });
    const cb = signedCallback(
      successEvent('00000000-0000-4000-8000-000000000000'),
    );
    await h.callbacks.receive(OPERATION, cb.raw, cb.headers);
    expect(h.db.provider_evidence.rows).toHaveLength(0);
    expect(h.db.provider_settlements.rows).toHaveLength(0);
  });
});

describe('BP-CAND-0450 FR-012 no raw card data or provider credentials are captured or retained', () => {
  it('BP-CAND-0450 FR-012 card numbers are found by checksum inside any depth or format and refused before a provider path', () => {
    expect(containsCardNumber(`ref ${CARD}`)).toBe(true);
    expect(containsCardNumber('4012-8888-8888-1881')).toBe(true);
    expect(containsCardNumber('4012888888881882')).toBe(false);
    expect(holdsCardOrCredential({ lines: [{ note: [CARD] }] })).toBe(true);
    expect(holdsCardOrCredential({ api_key: 'k' })).toBe(true);
    expect(holdsCardOrCredential(intentDto())).toBe(false);
    expect(() => refuseCardOrCredential({ nested: { password: 'x' } })).toThrow(
      DomainException,
    );
  });

  it('BP-CAND-0450 FR-012 a card number smuggled into an initiation never reaches the adapter, a row or the audit log', async () => {
    const h = harness();
    await expect(
      h.intents.initiate(TENANT, h.scope, ACTOR, 'key-proof-0121', {
        ...intentDto(),
        memo: CARD,
      } as never),
    ).rejects.toBeInstanceOf(DomainException);
    expect(h.initiateSpy).not.toHaveBeenCalled();
    expect(
      JSON.stringify([h.db.provider_intents.rows, h.db.audit_logs.rows]),
    ).not.toContain(CARD);
  });

  it('BP-CAND-0450 FR-012 callback bytes carrying a card number are retained only as a digest', async () => {
    const h = harness();
    const res = await h.intents.initiate(
      TENANT,
      h.scope,
      ACTOR,
      'key-proof-0122',
      intentDto(),
    );
    const cb = signedCallback(
      successEvent(res.effect_id, { payer_note: CARD }),
    );
    await h.callbacks.receive(OPERATION, cb.raw, cb.headers);
    const everything = JSON.stringify([
      h.db.provider_evidence.rows,
      h.db.provider_intents.rows,
      h.db.provider_settlements.rows,
      h.db.audit_logs.rows,
    ]);
    expect(everything).not.toContain(CARD);
    expect(h.db.provider_evidence.rows[0].canonical_digest).toMatch(
      /^[0-9a-f]{64}$/,
    );
  });

  it('BP-CAND-0450 FR-012 log lines are redacted of card numbers and key-shaped credentials', () => {
    const secret = 'sk_live_' + 'A1b2C3d4'.repeat(6);
    const line = redactForLog(`pan=${CARD} token=${secret} ok=ref-77`);
    expect(line).not.toContain(CARD);
    expect(line).not.toContain(secret);
    expect(line).toContain('ok=ref-77');
  });

  it('BP-CAND-0450 FR-012 an inbound-collection admission never admits payout, recurring mandate or refund', () => {
    const register = [admission()];
    for (const kind of ['payout', 'recurring_mandate', 'refund'] as const) {
      expect(findAdmission(register, OPERATION, kind)).toBeUndefined();
    }
    expect(
      findAdmission(register, OPERATION, 'inbound_collection'),
    ).toBeDefined();
  });
});

describe('BP-FINANCE-DUE-POLICY-001 FR-017 overdue policy cannot silently deny education or safeguarding', () => {
  const policy: FinanceDuePolicyDecisions = {
    grace_days: 2,
    notice_days: 5,
    fairness_rule_ref: 'fair-v2',
    partial_value_rule_ref: 'partial-v2',
    dispute_rule_ref: 'dispute-v2',
    appeal_rule_ref: 'appeal-v2',
    allowed_consequences: ['overdue_label', 'reminder'],
  };
  const at = (
    over: Partial<FinanceDueEvaluationInput>,
  ): FinanceDueEvaluationInput => ({
    policy,
    dueDate: '2026-03-31',
    timezone: 'Pacific/Auckland',
    now: new Date('2026-04-30T00:00:00.000Z'),
    settlement: 'unsettled',
    appealOpen: false,
    ...over,
  });
  const none = (r: ReturnType<typeof evaluateDuePolicy>) => [
    r.overdue_label,
    r.reminder,
    r.penalty,
    r.restrictions.length,
  ];

  it('BP-FINANCE-DUE-POLICY-001 FR-017 with the policy absent or missing any one decision, crossing the due date creates no label, reminder, penalty or restriction', () => {
    expect(none(evaluateDuePolicy(at({ policy: null })))).toEqual([
      false,
      false,
      false,
      0,
    ]);
    const fields = [
      'grace_days',
      'notice_days',
      'fairness_rule_ref',
      'partial_value_rule_ref',
      'dispute_rule_ref',
      'appeal_rule_ref',
    ] as const;
    for (const field of fields) {
      const gap = { ...policy, [field]: null };
      expect(missingDecisions(gap)).toHaveLength(1);
      expect(none(evaluateDuePolicy(at({ policy: gap })))).toEqual([
        false,
        false,
        false,
        0,
      ]);
    }
    expect(evaluateDuePolicy(at({}))).toMatchObject({ overdue_label: true });
  });

  it('BP-FINANCE-DUE-POLICY-001 FR-017 the school-local calendar decides the boundary, not UTC', () => {
    // Due 2026-03-31 + 2 days grace: Auckland (UTC+13 in March) is already on 04-03 at 2026-04-02T11:30Z.
    const before = evaluateDuePolicy(
      at({ now: new Date('2026-04-02T10:30:00.000Z') }),
    );
    const after = evaluateDuePolicy(
      at({ now: new Date('2026-04-02T11:30:00.000Z') }),
    );
    expect(before.overdue_label).toBe(false);
    expect(after.overdue_label).toBe(true);
    expect(after.school_local_date).not.toBe(before.school_local_date);
    expect(none(evaluateDuePolicy(at({ timezone: null })))).toEqual([
      false,
      false,
      false,
      0,
    ]);
  });

  it('BP-FINANCE-DUE-POLICY-001 FR-017 a disputed, partial or indeterminate settlement keeps the case visible and triggers nothing', () => {
    for (const settlement of [
      'disputed',
      'partial',
      'indeterminate',
    ] as const) {
      const out = evaluateDuePolicy(at({ settlement }));
      expect(none(out)).toEqual([false, false, false, 0]);
      expect(out.needs_review).toBe(true);
    }
  });

  it('BP-FINANCE-DUE-POLICY-001 FR-017 reminders honour the appeal state and never exceed what the policy allows', () => {
    expect(evaluateDuePolicy(at({ appealOpen: true })).reminder).toBe(false);
    expect(evaluateDuePolicy(at({ appealOpen: null })).reminder).toBe(false);
    const labelOnly = evaluateDuePolicy(
      at({ policy: { ...policy, allowed_consequences: ['overdue_label'] } }),
    );
    expect([
      labelOnly.overdue_label,
      labelOnly.reminder,
      labelOnly.penalty,
    ]).toEqual([true, false, false]);
    expect(labelOnly.restrictions).toEqual([]);
  });
});

describe('BP-INVOICE-ISSUE-001 FR-019 issue one idempotent obligation per cohort item from an approved fee version', () => {
  const BATCH = '31313131-3131-4131-8131-313131313131';
  const LEARNER = '41414141-4141-4141-8141-414141414141';
  const VERSION = '51515151-5151-4151-8151-515151515151';
  const scope = { tenantWide: false, organizationIds: [SCHOOL] };
  const version: PublishedVersion = {
    id: VERSION,
    organizationId: SCHOOL,
    academicYearId: 'year',
    cohortGradeLevelId: 'grade',
    cohortAllGrades: false,
    currency: 'GHS',
    dueRule: 'days_after_issue',
    dueOffset: 14,
    lines: [
      {
        fee_structure_id: 'a',
        billing_frequency: 'annual',
        fee_item_id: null,
        name: 'Tuition',
        amount: '700.25',
      },
      {
        fee_structure_id: 'b',
        billing_frequency: 'annual',
        fee_item_id: null,
        name: 'Books',
        amount: '99.75',
      },
    ],
  };
  const context = (
    over: Partial<IssueContext['batch']> = {},
  ): IssueContext => ({
    tenantId: TENANT,
    actorId: ACTOR,
    version,
    batch: {
      id: BATCH,
      organization_id: SCHOOL,
      academic_year_id: 'year',
      term_id: null,
      currency: 'GHS',
      issue_date: new Date('2026-11-12T00:00:00.000Z'),
      due_date: new Date('2026-11-26T00:00:00.000Z'),
      ...over,
    },
  });
  const itemId = itemIntentId(BATCH, LEARNER);
  function tx(
    opts: {
      outcome?: string;
      enrolled?: boolean;
      existing?: boolean;
      scopeOk?: boolean;
    } = {},
  ) {
    return {
      $queryRaw: jest.fn().mockResolvedValue([{ locked: true }]),
      finance_obligation_batch_items: {
        findFirst: jest.fn().mockResolvedValue({
          id: 'item-1',
          item_intent_id: itemId,
          student_id: LEARNER,
          enrollment_id: 'enr-1',
          outcome: opts.outcome ?? 'pending',
        }),
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
      },
      students: {
        findFirst: jest
          .fn()
          .mockResolvedValue(opts.scopeOk === false ? null : { id: LEARNER }),
      },
      student_enrollments: {
        findFirst: jest
          .fn()
          .mockResolvedValue(opts.enrolled === false ? null : { id: 'enr-1' }),
      },
      invoice_items: { findMany: jest.fn().mockResolvedValue([]) },
      finance_fee_items: { findMany: jest.fn().mockResolvedValue([]) },
      fee_structures: { findMany: jest.fn().mockResolvedValue([]) },
      invoices: {
        findFirst: jest
          .fn()
          .mockResolvedValue(opts.existing ? { id: 'inv-old' } : null),
        create: jest.fn().mockResolvedValue({ id: itemId }),
      },
      audit_logs: { create: jest.fn().mockResolvedValue({}) },
    };
  }

  it('BP-INVOICE-ISSUE-001 FR-019 issuing writes one unpaid obligation keyed by the item intent and bound to the frozen version, never a settled one', async () => {
    const db = tx();
    await expect(
      decideBatchItem(db as never, context(), 'item-1'),
    ).resolves.toBe('issued');
    const data = db.invoices.create.mock.calls[0][0].data;
    expect(data).toMatchObject({
      id: itemId,
      status: 'pending',
      currency: 'GHS',
      fee_policy_version_id: VERSION,
      organization_id: SCHOOL,
    });
    expect(data.total_amount.toFixed(2)).toBe('800.00');
    expect(data.amount_paid.toFixed(2)).toBe('0.00');
    expect(db.invoices.create).toHaveBeenCalledTimes(1);
  });

  it('BP-INVOICE-ISSUE-001 FR-019 a replay or resumed worker never issues an item twice', async () => {
    const decided = tx({ outcome: 'issued' });
    await expect(
      decideBatchItem(decided as never, context(), 'item-1'),
    ).resolves.toBe('already_decided');
    expect(decided.invoices.create).not.toHaveBeenCalled();
    const held = tx({ existing: true });
    await expect(
      decideBatchItem(held as never, context(), 'item-1'),
    ).resolves.toBe('refused');
    expect(held.invoices.create).not.toHaveBeenCalled();
    expect(itemIntentId(BATCH, LEARNER)).toBe(itemId);
    expect(
      itemIntentId(BATCH, '42424242-4242-4242-8242-424242424242'),
    ).not.toBe(itemId);
  });

  it('BP-INVOICE-ISSUE-001 FR-019 a missing currency, a stale enrolment and an out-of-scope learner are visible per-item refusals with no amount substituted', async () => {
    const cases: Array<[string, IssueContext, ReturnType<typeof tx>]> = [
      ['missing_currency', context({ currency: null }), tx()],
      ['stale_enrollment', context(), tx({ enrolled: false })],
      ['student_out_of_scope', context(), tx({ scopeOk: false })],
    ];
    for (const [reason, ctx, db] of cases) {
      await expect(decideBatchItem(db as never, ctx, 'item-1')).resolves.toBe(
        'refused',
      );
      expect(db.invoices.create).not.toHaveBeenCalled();
      expect(db.finance_obligation_batch_items.updateMany).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            outcome: 'refused',
            refusal_reason: reason,
          }),
        }),
      );
    }
  });

  it('BP-INVOICE-ISSUE-001 FR-019 a duplicate payer linkage or none at all is refused and the first relationship is never chosen', () => {
    const linkages = new Map([
      ['dup', ['p1', 'p2', 'p1']],
      ['none', []],
      ['one', ['p9']],
    ]);
    expect(decidePayer(linkages, 'dup')).toEqual({
      payerRef: null,
      refusal: 'duplicate_payer_linkage',
    });
    expect(decidePayer(linkages, 'none')).toEqual({
      payerRef: null,
      refusal: 'no_payer_linkage',
    });
    expect(decidePayer(linkages, 'one')).toEqual({
      payerRef: 'p9',
      refusal: null,
    });
    expect(decidePayer(linkages, 'absent').refusal).toBe('no_payer_linkage');
  });

  it('BP-INVOICE-ISSUE-001 FR-019 only a published version of the caller schools can issue; a draft or a sibling school is refused', async () => {
    const draft = {
      fee_policy_versions: {
        findFirst: jest.fn().mockResolvedValue({
          id: VERSION,
          organization_id: SCHOOL,
          status: 'draft',
          version_no: null,
          cohort_grade_level_id: 'grade',
          cohort_all_grades: false,
          lines: [],
        }),
      },
    };
    await expect(
      loadPublishedVersion(draft as never, TENANT, scope, VERSION),
    ).rejects.toMatchObject({
      code: ErrorCode.FINANCE_FEE_VERSION_UNPUBLISHED,
    });
    const sibling = {
      fee_policy_versions: { findFirst: jest.fn().mockResolvedValue(null) },
    };
    await expect(
      loadPublishedVersion(sibling as never, TENANT, scope, VERSION),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(
      sibling.fee_policy_versions.findFirst.mock.calls[0][0].where,
    ).toMatchObject({
      tenant_id: TENANT,
      organization_id: { in: [SCHOOL] },
    });
  });

  it('BP-INVOICE-ISSUE-001 FR-019 the due date follows the frozen rule without clamping and a client cannot mark an obligation settled at issue', async () => {
    expect(computeDueDate('2026-01-31', 'days_after_issue', 30)).toBe(
      '2026-03-02',
    );
    expect(() => computeDueDate('2026-01-31', null, null)).toThrow();
    const errors = await validate(
      plainToInstance(FinanceObligationBatchCreateDto, {
        status: 'paid',
        amount_paid: '1.00',
        settled: true,
        settlement_state: 'settled',
      }),
      { whitelist: true, forbidNonWhitelisted: true },
    );
    const refused = errors.map((e) => e.property);
    for (const field of [
      'status',
      'amount_paid',
      'settled',
      'settlement_state',
    ])
      expect(refused).toContain(field);
  });
});
