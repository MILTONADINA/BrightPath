import 'reflect-metadata';
import { plainToInstance } from 'class-transformer';
import { validateSync } from 'class-validator';
import {
  FinanceAdjustmentsProposePlanDto,
  FinanceAdjustmentsRenegotiatePlanDto,
} from './finance-adjustments-plan.dto';
import {
  FinanceAdjustmentsCorrectionListQueryDto,
  FinanceAdjustmentsPrepareCorrectionDto,
} from './finance-adjustments-correction.dto';

const U = '11111111-1111-4111-8111-111111111111';
const props = (errs: { property: string }[]) => errs.map((e) => e.property);

describe('finance adjustments DTO transforms', () => {
  it('upper-cases the currency and nests installments in the plan DTOs', () => {
    const body = {
      intent_id: U,
      student_id: U,
      payer_ref: U,
      currency: ' usd ',
      installments: [{ due_on: '2026-12-01', amount: '10.00' }],
    };
    const p = plainToInstance(FinanceAdjustmentsProposePlanDto, body);
    expect(p.currency).toBe('USD');
    expect(p.installments[0].constructor.name).toBe(
      'FinanceAdjustmentsPlanInstallmentDto',
    );
    const r = plainToInstance(FinanceAdjustmentsRenegotiatePlanDto, body);
    expect(r.installments[0].constructor.name).toBe(
      'FinanceAdjustmentsPlanInstallmentDto',
    );
    expect(props(validateSync(r))).not.toContain('installments');
  });

  it('leaves a non-string currency untouched for the validator to reject', () => {
    const p = plainToInstance(FinanceAdjustmentsProposePlanDto, {
      currency: 5,
    });
    expect(p.currency).toBe(5);
    const c = plainToInstance(FinanceAdjustmentsPrepareCorrectionDto, {
      currency: 7,
    });
    expect(c.currency).toBe(7);
  });

  it('requires destination_ref for refunds only', () => {
    const base = {
      intent_id: U,
      source_id: U,
      amount: '1.00',
      currency: 'usd',
      base_version: 1,
      reason: 'because',
      evidence_ref: 'ev',
    };
    const refund = plainToInstance(FinanceAdjustmentsPrepareCorrectionDto, {
      ...base,
      kind: 'refund',
    });
    expect(props(validateSync(refund))).toContain('destination_ref');
    const withDest = plainToInstance(FinanceAdjustmentsPrepareCorrectionDto, {
      ...base,
      kind: 'refund',
      destination_ref: 'dest',
    });
    expect(props(validateSync(withDest))).not.toContain('destination_ref');
    const other = plainToInstance(FinanceAdjustmentsPrepareCorrectionDto, {
      ...base,
      kind: 'reversal',
    });
    expect(props(validateSync(other))).not.toContain('destination_ref');
  });

  it('coerces the list limit to a number', () => {
    const q = plainToInstance(FinanceAdjustmentsCorrectionListQueryDto, {
      limit: '40',
    });
    expect(q.limit).toBe(40);
    expect(validateSync(q)).toHaveLength(0);
  });
});
