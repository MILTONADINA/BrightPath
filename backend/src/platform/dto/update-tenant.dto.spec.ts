import { validate } from 'class-validator';
import { UpsertSubscriptionPlanDto } from './update-tenant.dto';

describe('UpsertSubscriptionPlanDto', () => {
  it('requires the canonical plan_definitions name and tier fields', async () => {
    const dto = new UpsertSubscriptionPlanDto();

    const errors = await validate(dto);

    expect(errors.map((error) => error.property).sort()).toEqual([
      'name',
      'tier',
    ]);
  });

  it('accepts a valid create payload and validates an optional UUID id', async () => {
    const createDto = Object.assign(new UpsertSubscriptionPlanDto(), {
      name: 'Growth',
      tier: 'growth',
      monthly_price: 29,
      yearly_price: 290,
    });
    const updateDto = Object.assign(new UpsertSubscriptionPlanDto(), {
      ...createDto,
      id: 'not-a-uuid',
    });

    await expect(validate(createDto)).resolves.toEqual([]);
    await expect(validate(updateDto)).resolves.toEqual([
      expect.objectContaining({ property: 'id' }),
    ]);
  });
});
