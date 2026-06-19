import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { UpsertTenantSubscriptionDto } from './upsert-tenant-subscription.dto';

/**
 * Input-validation gap: plan_id is a real subscription_plans UUID FK but was
 * validated only @IsString() (any string admitted), and status had no @IsIn so
 * an arbitrary value could be persisted. plan_id must be @IsUUID() and status
 * must be one of the canonical SubscriptionStatus set.
 */
describe('UpsertTenantSubscriptionDto bounds', () => {
  const validPlanId = '11111111-2222-4333-8444-555555555555';

  async function errorsFor(overrides: Record<string, unknown>, prop: string) {
    const dto = plainToInstance(UpsertTenantSubscriptionDto, {
      plan_id: validPlanId,
      ...overrides,
    });
    const errors = await validate(dto);
    return errors.filter((e) => e.property === prop);
  }

  describe('plan_id', () => {
    it('rejects a non-UUID plan_id', async () => {
      expect(
        await errorsFor({ plan_id: 'plan-basic' }, 'plan_id'),
      ).not.toHaveLength(0);
    });

    it('accepts a valid UUID plan_id', async () => {
      expect(await errorsFor({}, 'plan_id')).toHaveLength(0);
    });
  });

  describe('status', () => {
    it.each([
      'active',
      'trial',
      'trialing',
      'past_due',
      'suspended',
      'cancelled',
      'expired',
    ])('accepts the canonical status %s', async (status) => {
      expect(await errorsFor({ status }, 'status')).toHaveLength(0);
    });

    it('rejects an unknown status', async () => {
      expect(await errorsFor({ status: 'frozen' }, 'status')).not.toHaveLength(
        0,
      );
    });

    it('accepts an omitted status (optional)', async () => {
      expect(await errorsFor({}, 'status')).toHaveLength(0);
    });
  });
});
