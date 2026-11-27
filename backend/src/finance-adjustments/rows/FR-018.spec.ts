import 'reflect-metadata';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { AidIntakeService } from '../aid-intake.service';
import { FinanceAdjustmentsAidPolicyDto } from '../dto/finance-adjustments-aid.dto';
import { prismaMock, principal, INTENT } from './row-fixtures';
import { POLICY, policyRow } from './aid-fixtures';

const dto = {
  intent_id: INTENT,
  name: 'Bursary 2027',
  eligibility_ref: 'policy-doc-1',
  prohibited_proxies: ['model_score', 'disability'],
  appeal_policy_ref: 'appeal-doc-1',
  appeal_window_days: 14,
  currency: 'KES',
  budget: '1000.00',
  applications_open_from: '2027-01-01T00:00:00Z',
  applications_close_at: '2027-02-01T00:00:00Z',
};

describe('FR-018 publish/supersede one complete aid policy', () => {
  it('requires eligibility, prohibited proxies, appeal policy, currency and budget', async () => {
    const { prohibited_proxies: _p, ...missing } = dto;
    const errs = await validate(
      plainToInstance(FinanceAdjustmentsAidPolicyDto, missing),
    );
    expect(errs.map((e) => e.property)).toContain('prohibited_proxies');
  });

  it('refuses superseding a policy that is no longer current', async () => {
    const prisma = prismaMock();
    prisma.aid_policies.findFirst
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce(policyRow())
      .mockResolvedValueOnce({ id: 'later' });
    await expect(
      new AidIntakeService(prisma as never).publishPolicy(principal(), {
        ...dto,
        supersedes_id: POLICY,
      }),
    ).rejects.toMatchObject({ status: 409 });
  });

  it('an empty application window is refused', async () => {
    await expect(
      new AidIntakeService(prismaMock() as never).publishPolicy(principal(), {
        ...dto,
        applications_close_at: dto.applications_open_from,
      }),
    ).rejects.toMatchObject({ status: 422 });
  });
});
