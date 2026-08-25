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
      monthly_price: '29.00',
      yearly_price: '290.00',
      features: { ai_messages: 250 },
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

  it('rejects a non-object feature declaration', async () => {
    const dto = Object.assign(new UpsertSubscriptionPlanDto(), {
      name: 'Growth',
      tier: 'growth',
      features: ['ai_messages'],
    });

    await expect(validate(dto)).resolves.toEqual([
      expect.objectContaining({ property: 'features' }),
    ]);
  });

  it('rejects IEEE-754 numeric prices — money crosses JSON as an exact string', async () => {
    const dto = Object.assign(new UpsertSubscriptionPlanDto(), {
      name: 'Growth',
      tier: 'growth',
      monthly_price: 29.99,
      yearly_price: '359.888',
    });

    const errors = await validate(dto);

    expect(errors.map((error) => error.property).sort()).toEqual([
      'monthly_price',
      'yearly_price',
    ]);
  });
});
