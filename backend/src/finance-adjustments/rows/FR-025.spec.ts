import 'reflect-metadata';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { FinanceAdjustmentsPrepareCollectionPolicyDto } from '../dto/finance-adjustments-policy.dto';
import { FinancePoliciesService } from '../finance-policies.service';
import { collectionActionPermitted } from '../finance-controls.contract';
import { prismaMock, principal, INTENT } from './row-fixtures';
import { DomainException } from '../../common/errors/domain.exception';
import { ErrorCode } from '../../common/errors/error-codes';
import {
  FEE_REMINDER_ACTION,
  assertFeeReminderDispatchPermitted,
  feeReminderDispatchPermitted,
  legacyFeeReminderPolicyEvidence,
} from '../../finance/fee-reminder-dispatch-gate.helper';
import {
  enabledFeeReminderRuleWhere,
  feeReminderRuleEnabled,
} from '../../finance/fee-reminder-rule-status.helper';
import { feeReminderRuleListGeneration } from '../../finance/fee-reminder-rule-list-generation.helper';
import { FinanceFeeReminderTriggerService } from '../../finance/finance-fee-reminder-trigger.service';
import { FinanceInvoiceActionsService } from '../../finance/finance-invoice-actions.service';
import { FinanceFeeRemindersService } from '../../finance/finance-fee-reminders.service';

const dto = {
  intent_id: INTENT,
  action_kind: 'reminder' as const,
  basis_ref: 'basis-1',
  notice_ref: 'notice-1',
  hardship_ref: 'hardship-1',
  dispute_ref: 'dispute-1',
  cost_ref: 'cost-1',
};

describe('FR-025 each debt action needs its own basis, notice, hardship, dispute and cost policy', () => {
  it.each([
    'basis_ref',
    'notice_ref',
    'hardship_ref',
    'dispute_ref',
    'cost_ref',
  ])('requires %s', async (field) => {
    const body: Record<string, unknown> = { ...dto };
    delete body[field];
    const errs = await validate(
      plainToInstance(FinanceAdjustmentsPrepareCollectionPolicyDto, body),
    );
    expect(errs.map((e) => e.property)).toContain(field);
  });

  it('a prepared policy is a draft that never acts and creates no risk score', async () => {
    const prisma = prismaMock();
    prisma.finance_collection_policies.create.mockResolvedValue({
      id: 'p',
      action_kind: 'reminder',
      version: 1,
      request_digest: 'x',
    });
    const res = await new FinancePoliciesService(
      prisma as never,
    ).prepareCollection(principal(), dto);
    expect(res.state).toBe('draft');
    expect(collectionActionPermitted({ approved: false, ...dto })).toBe(false);
  });
});

/** A Prisma double whose every model method records a call and resolves empty. */
function recordingPrisma() {
  const calls: string[] = [];
  const handler: ProxyHandler<object> = {
    get(_t, model: string) {
      if (model === 'then') return undefined;
      return new Proxy(
        jest.fn((...args: unknown[]) => {
          calls.push(model);
          return Promise.resolve(Array.isArray(args[0]) ? [] : null);
        }),
        {
          get(fn, op: string) {
            if (op in fn) return (fn as unknown as Record<string, unknown>)[op];
            return jest.fn(() => {
              calls.push(`${model}.${op}`);
              return Promise.resolve(null);
            });
          },
        },
      );
    },
  };
  return { prisma: new Proxy({}, handler), calls };
}

async function expectDisabled(
  run: () => Promise<unknown> | unknown,
): Promise<void> {
  let caught: unknown;
  try {
    await run();
  } catch (e) {
    caught = e;
  }
  expect(caught).toBeInstanceOf(DomainException);
  expect((caught as DomainException).code).toBe(
    ErrorCode.RELEASE_OPERATION_DISABLED,
  );
}

describe('FR-025 legacy fee reminders need an approved reminder policy before any dispatch', () => {
  const complete = {
    approved: true,
    basis_ref: 'b',
    notice_ref: 'n',
    hardship_ref: 'h',
    dispute_ref: 'd',
    cost_ref: 'c',
  };

  it('gates on the contract reminder control', () => {
    expect(FEE_REMINDER_ACTION).toBe('reminder');
    expect(legacyFeeReminderPolicyEvidence()).toBeNull();
    expect(feeReminderDispatchPermitted()).toBe(false);
    expect(feeReminderDispatchPermitted(null)).toBe(false);
    expect(feeReminderDispatchPermitted({ ...complete, approved: false })).toBe(
      false,
    );
    // No activation operation exists, so even a complete approved policy is refused.
    expect(feeReminderDispatchPermitted(complete)).toBe(
      collectionActionPermitted(complete),
    );
    expect(feeReminderDispatchPermitted(complete)).toBe(false);
  });

  it('answers the registered disabled-operation response without an approved policy', async () => {
    await expectDisabled(() =>
      assertFeeReminderDispatchPermitted('legacy:test'),
    );
  });

  it('bulk trigger is refused before any tenant, rule or invoice read and logs nothing', async () => {
    const { prisma, calls } = recordingPrisma();
    const svc = new FinanceFeeReminderTriggerService(prisma as never);
    await expectDisabled(() => svc.trigger('user-1'));
    await expectDisabled(() => svc.trigger('user-1', 'rule-1'));
    expect(calls).toEqual([]);
  });

  it('single-invoice send-reminder is refused before any read or provider call', async () => {
    const { prisma, calls } = recordingPrisma();
    const supabase = { getClient: jest.fn() };
    const svc = new FinanceInvoiceActionsService(
      prisma as never,
      supabase as never,
    );
    await expectDisabled(() =>
      svc.sendReminder('user-1', 'invoice-1', {} as never),
    );
    expect(calls).toEqual([]);
    expect(supabase.getClient).not.toHaveBeenCalled();
  });

  it('a rule with is_active NULL no longer counts as active', () => {
    expect(enabledFeeReminderRuleWhere()).toEqual({ is_active: true });
    expect(feeReminderRuleEnabled(null)).toBe(false);
    expect(feeReminderRuleEnabled(false)).toBe(false);
    expect(feeReminderRuleEnabled(true)).toBe(true);
  });

  it('the rule-list generation fingerprint maps NULL to disabled, like the page', async () => {
    const queryRaw = jest.fn().mockResolvedValue([{ generation: 'g' }]);
    await feeReminderRuleListGeneration(
      { $queryRaw: queryRaw } as never,
      'tenant-1',
    );
    const sql = queryRaw.mock.calls[0][0] as {
      strings?: string[];
      sql?: string;
    };
    const text = sql.sql ?? (sql.strings ?? []).join('?');
    expect(text).toContain('COALESCE(r.is_active, FALSE)');
    expect(text).not.toContain('COALESCE(r.is_active, TRUE)');
  });

  it('a new rule is disabled unless the creator explicitly enables it', async () => {
    const create = jest
      .fn()
      .mockImplementation(({ data }) =>
        Promise.resolve({
          id: 'r',
          created_at: null,
          days_before_due: null,
          days_after_due: null,
          ...data,
        }),
      );
    const prisma = {
      profiles: {
        findUnique: jest.fn().mockResolvedValue({ tenant_id: 'tenant-1' }),
      },
      fee_reminder_rules: { create },
    };
    const svc = new FinanceFeeRemindersService(prisma as never);
    const res = await svc.createRule('user-1', {
      name: 'n',
      trigger_type: 'on_due',
      days_offset: 0,
    } as never);
    expect(create.mock.calls[0][0].data.is_active).toBe(false);
    expect(res.is_enabled).toBe(false);
  });
});
