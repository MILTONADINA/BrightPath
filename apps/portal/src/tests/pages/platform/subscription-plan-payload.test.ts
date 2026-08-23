/**
 * POST /platform/subscription-plans body contract (INV-MONEY-002).
 *
 * UpsertSubscriptionPlanDto types monthly_price/yearly_price as
 * `@IsExactMoney` STRINGS. Round 122 re-typed the DTO; the dialog kept sending
 * `Number(form.monthly_price)`, so every plan create/update 400'd. These tests
 * pin the wire shape so the coercion cannot come back.
 */
import { describe, it, expect } from 'vitest';
import {
  EMPTY_PLAN,
  buildSubscriptionPlanUpsertBody,
} from '@/pages/platform/subscription-plan-payload';

describe('buildSubscriptionPlanUpsertBody', () => {
  it('sends the typed text as an exact decimal string, never a number', () => {
    const body = buildSubscriptionPlanUpsertBody({
      ...EMPTY_PLAN,
      name: 'Pro',
      tier: 'pro',
      monthly_price: '25',
      annual_price: '250.5',
    });

    expect(body).toEqual({
      name: 'Pro',
      tier: 'pro',
      monthly_price: '25.00',
      yearly_price: '250.50',
    });
    expect(typeof body.monthly_price).toBe('string');
    expect(typeof body.yearly_price).toBe('string');
  });

  it('omits id when creating and carries it when updating', () => {
    const created = buildSubscriptionPlanUpsertBody({
      ...EMPTY_PLAN,
      name: 'Pro',
      monthly_price: '10',
    });
    expect(created).not.toHaveProperty('id');

    const updated = buildSubscriptionPlanUpsertBody({
      ...EMPTY_PLAN,
      id: 'plan-9',
      name: 'Pro',
      monthly_price: '10',
    });
    expect(updated.id).toBe('plan-9');
  });

  it('treats a blank price as not-charged, as the number coercion did', () => {
    const body = buildSubscriptionPlanUpsertBody({ ...EMPTY_PLAN, name: 'Free' });
    expect(body.monthly_price).toBe('0.00');
    expect(body.yearly_price).toBe('0.00');
    expect(body.tier).toBe('basic');

    const whitespaceOnly = buildSubscriptionPlanUpsertBody({
      ...EMPTY_PLAN,
      name: 'Free',
      monthly_price: '   ',
    });
    expect(whitespaceOnly.monthly_price).toBe('0.00');
  });

  it('refuses a value it cannot send exactly rather than rounding it', () => {
    for (const monthly_price of ['25.005', '1e3', '-5', 'free', '12,50']) {
      expect(() =>
        buildSubscriptionPlanUpsertBody({ ...EMPTY_PLAN, name: 'Pro', monthly_price }),
      ).toThrow(/at most 2 decimal places/);
    }
  });

  it('survives JSON serialisation as a string (the actual request body)', () => {
    const body = buildSubscriptionPlanUpsertBody({
      ...EMPTY_PLAN,
      name: 'Pro',
      monthly_price: '99.99',
    });
    expect(JSON.parse(JSON.stringify(body))).toMatchObject({
      monthly_price: '99.99',
    });
  });
});
