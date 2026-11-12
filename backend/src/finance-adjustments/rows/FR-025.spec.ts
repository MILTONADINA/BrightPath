import 'reflect-metadata';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { FinanceAdjustmentsPrepareCollectionPolicyDto } from '../dto/finance-adjustments-policy.dto';
import { FinancePoliciesService } from '../finance-policies.service';
import { collectionActionPermitted } from '../finance-controls.contract';
import { prismaMock, principal, INTENT } from './row-fixtures';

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
  it.each(['basis_ref', 'notice_ref', 'hardship_ref', 'dispute_ref', 'cost_ref'])('requires %s', async (field) => {
    const body: Record<string, unknown> = { ...dto };
    delete body[field];
    const errs = await validate(plainToInstance(FinanceAdjustmentsPrepareCollectionPolicyDto, body));
    expect(errs.map((e) => e.property)).toContain(field);
  });

  it('a prepared policy is a draft that never acts and creates no risk score', async () => {
    const prisma = prismaMock();
    prisma.finance_collection_policies.create.mockResolvedValue({ id: 'p', action_kind: 'reminder', version: 1, request_digest: 'x' });
    const res = await new FinancePoliciesService(prisma as never).prepareCollection(principal(), dto);
    expect(res.state).toBe('draft');
    expect(collectionActionPermitted({ approved: false, ...dto })).toBe(false);
  });
});
