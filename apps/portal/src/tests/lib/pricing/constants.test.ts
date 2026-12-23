/**
 * Tests for pricing constants
 */

import { describe, it, expect, expectTypeOf } from 'vitest';
import {
  STANDALONE_BASE_PRICES,
  GROUP_BASE_PRICES,
  STANDALONE_FEATURE_PRICING,
  GROUP_FEATURE_PRICING,
  STANDALONE_PRICING,
  GROUP_PRICING,
  COUNTRIES,
  SCHOOL_LEVELS,
  INSTITUTION_LEVEL_MULTIPLIERS,
  PRICING_VALIDATION,
  type PlanType,
  type PlanTier,
} from '@/lib/pricing/constants';
import { compareExactMoney, multiplyExactMoneyByInteger } from '@/lib/exact-money';

describe('STANDALONE_BASE_PRICES', () => {
  it('has basic, pro, and enterprise tiers', () => {
    expect(STANDALONE_BASE_PRICES).toHaveProperty('basic');
    expect(STANDALONE_BASE_PRICES).toHaveProperty('pro');
    expect(STANDALONE_BASE_PRICES).toHaveProperty('enterprise');
  });

  it('prices are in ascending order (basic < pro < enterprise)', () => {
    expect(compareExactMoney(STANDALONE_BASE_PRICES.basic, STANDALONE_BASE_PRICES.pro)).toBe(-1);
    expect(compareExactMoney(STANDALONE_BASE_PRICES.pro, STANDALONE_BASE_PRICES.enterprise)).toBe(-1);
  });

  it('basic price is 30000', () => {
    expect(STANDALONE_BASE_PRICES.basic).toBe('30000.00');
  });

  it('pro price is 50000', () => {
    expect(STANDALONE_BASE_PRICES.pro).toBe('50000.00');
  });

  it('enterprise price is 90000', () => {
    expect(STANDALONE_BASE_PRICES.enterprise).toBe('90000.00');
  });
});

describe('GROUP_BASE_PRICES', () => {
  it('has basic, pro, and enterprise tiers', () => {
    expect(GROUP_BASE_PRICES).toHaveProperty('basic');
    expect(GROUP_BASE_PRICES).toHaveProperty('pro');
    expect(GROUP_BASE_PRICES).toHaveProperty('enterprise');
  });

  it('prices are in ascending order', () => {
    expect(compareExactMoney(GROUP_BASE_PRICES.basic, GROUP_BASE_PRICES.pro)).toBe(-1);
    expect(compareExactMoney(GROUP_BASE_PRICES.pro, GROUP_BASE_PRICES.enterprise)).toBe(-1);
  });

  it('group basic and pro prices are 3x standalone', () => {
    // basic: 30000 * 3 = 90000 ✓, pro: 50000 * 3 = 150000 ✓
    // enterprise is independently set to 250000 (not exactly 3x 90000=270000)
    expect(GROUP_BASE_PRICES.basic).toBe(multiplyExactMoneyByInteger(STANDALONE_BASE_PRICES.basic, 3));
    expect(GROUP_BASE_PRICES.pro).toBe(multiplyExactMoneyByInteger(STANDALONE_BASE_PRICES.pro, 3));
  });

  it('basic price is 90000', () => {
    expect(GROUP_BASE_PRICES.basic).toBe('90000.00');
  });

  it('enterprise price is 250000', () => {
    expect(GROUP_BASE_PRICES.enterprise).toBe('250000.00');
  });
});

describe('STANDALONE_FEATURE_PRICING', () => {
  it('has all expected features', () => {
    const features = Object.keys(STANDALONE_FEATURE_PRICING);
    expect(features).toContain('advanced_analytics');
    expect(features).toContain('mobile_money');
    expect(features).toContain('sms_notifications');
    expect(features).toContain('whatsapp_integration');
    expect(features).toContain('custom_reports');
    expect(features).toContain('api_access');
    expect(features).toContain('priority_support');
    expect(features).toContain('dedicated_account_manager');
  });

  it('all features have name and price', () => {
    expect(Object.values(STANDALONE_FEATURE_PRICING).length).toBeGreaterThan(0);
    Object.values(STANDALONE_FEATURE_PRICING).forEach((feature) => {
      expect(feature).toHaveProperty('name');
      expect(feature).toHaveProperty('price');
      expect(typeof feature.name).toBe('string');
      expect(typeof feature.price).toBe('string');
      expect(compareExactMoney(feature.price, '0.00')).toBe(1);
    });
  });

  it('all features have included: false (not included by default)', () => {
    expect(Object.values(STANDALONE_FEATURE_PRICING).length).toBeGreaterThan(0);
    Object.values(STANDALONE_FEATURE_PRICING).forEach((feature) => {
      expect(feature.included).toBe(false);
    });
  });

  it('advanced_analytics price is 5000', () => {
    expect(STANDALONE_FEATURE_PRICING.advanced_analytics.price).toBe('5000.00');
  });

  it('mobile_money price is 3000', () => {
    expect(STANDALONE_FEATURE_PRICING.mobile_money.price).toBe('3000.00');
  });
});

describe('GROUP_FEATURE_PRICING', () => {
  it('has all the same features as standalone', () => {
    const standaloneFeatures = Object.keys(STANDALONE_FEATURE_PRICING);
    const groupFeatures = Object.keys(GROUP_FEATURE_PRICING);
    expect(groupFeatures.sort()).toEqual(standaloneFeatures.sort());
  });

  it('group prices are 3x standalone prices', () => {
    const standaloneFeatures = Object.keys(STANDALONE_FEATURE_PRICING) as Array<keyof typeof STANDALONE_FEATURE_PRICING>;
    expect(standaloneFeatures.length).toBeGreaterThan(0);
    standaloneFeatures.forEach((key) => {
      expect(GROUP_FEATURE_PRICING[key].price).toBe(
        multiplyExactMoneyByInteger(STANDALONE_FEATURE_PRICING[key].price, 3),
      );
    });
  });

  it('advanced_analytics group price is 15000', () => {
    expect(GROUP_FEATURE_PRICING.advanced_analytics.price).toBe('15000.00');
  });
});

describe('STANDALONE_PRICING', () => {
  it('has seats and storage parameters', () => {
    expect(STANDALONE_PRICING).toHaveProperty('seats');
    expect(STANDALONE_PRICING).toHaveProperty('storage');
  });

  it('seats parameter has required fields', () => {
    const { seats } = STANDALONE_PRICING;
    expect(seats).toHaveProperty('basePrice');
    expect(seats).toHaveProperty('pricePerUnit');
    expect(seats).toHaveProperty('unit');
    expect(seats).toHaveProperty('min');
    expect(seats).toHaveProperty('max');
    expect(seats).toHaveProperty('step');
    expect(seats.unit).toBe('students');
  });

  it('seats min is less than max', () => {
    expect(STANDALONE_PRICING.seats.min).toBeLessThan(STANDALONE_PRICING.seats.max);
  });

  it('storage unit is GB', () => {
    expect(STANDALONE_PRICING.storage.unit).toBe('GB');
  });

  it('seats min is 100', () => {
    expect(STANDALONE_PRICING.seats.min).toBe(100);
  });

  it('seats base price is 10000', () => {
    expect(STANDALONE_PRICING.seats.basePrice).toBe('10000.00');
  });
});

describe('GROUP_PRICING', () => {
  it('has seats, storage, and schools parameters', () => {
    expect(GROUP_PRICING).toHaveProperty('seats');
    expect(GROUP_PRICING).toHaveProperty('storage');
    expect(GROUP_PRICING).toHaveProperty('schools');
  });

  it('schools parameter has correct defaults', () => {
    const { schools } = GROUP_PRICING;
    expect(schools.min).toBe(2);
    expect(schools.max).toBe(100);
    expect(schools.basePrice).toBe('0.00'); // Schools don't add base price
  });

  it('group seats base price is 3x standalone', () => {
    expect(GROUP_PRICING.seats.basePrice).toBe(
      multiplyExactMoneyByInteger(STANDALONE_PRICING.seats.basePrice, 3),
    );
  });

  it('group storage base price is 3x standalone', () => {
    expect(GROUP_PRICING.storage.basePrice).toBe(
      multiplyExactMoneyByInteger(STANDALONE_PRICING.storage.basePrice, 3),
    );
  });
});

describe('COUNTRIES', () => {
  it('contains 7 African countries', () => {
    expect(COUNTRIES).toHaveLength(7);
  });

  it('each country has code, name, and currency', () => {
    expect(COUNTRIES.length).toBeGreaterThan(0);
    COUNTRIES.forEach((country) => {
      expect(country).toHaveProperty('code');
      expect(country).toHaveProperty('name');
      expect(country).toHaveProperty('currency');
    });
  });

  it('contains Kenya with KES', () => {
    const kenya = COUNTRIES.find((c) => c.code === 'KE');
    expect(kenya).toBeDefined();
    expect(kenya?.currency).toBe('KES');
    expect(kenya?.name).toBe('Kenya');
  });

  it('contains Nigeria with NGN', () => {
    const nigeria = COUNTRIES.find((c) => c.code === 'NG');
    expect(nigeria?.currency).toBe('NGN');
  });

  it('contains Ghana with GHS', () => {
    const ghana = COUNTRIES.find((c) => c.code === 'GH');
    expect(ghana?.currency).toBe('GHS');
  });

  it('contains Uganda, Tanzania, Rwanda, South Africa', () => {
    const codes = COUNTRIES.map((c) => c.code);
    expect(codes).toContain('UG');
    expect(codes).toContain('TZ');
    expect(codes).toContain('RW');
    expect(codes).toContain('ZA');
  });
});

describe('SCHOOL_LEVELS', () => {
  it('contains 4 school levels', () => {
    expect(SCHOOL_LEVELS).toHaveLength(4);
  });

  it('each level has value and label', () => {
    expect(SCHOOL_LEVELS.length).toBeGreaterThan(0);
    SCHOOL_LEVELS.forEach((level) => {
      expect(level).toHaveProperty('value');
      expect(level).toHaveProperty('label');
    });
  });

  it('contains primary, secondary, tvet, university', () => {
    const values = SCHOOL_LEVELS.map((l) => l.value);
    expect(values).toContain('primary');
    expect(values).toContain('secondary');
    expect(values).toContain('tvet');
    expect(values).toContain('university');
  });
});

describe('INSTITUTION_LEVEL_MULTIPLIERS', () => {
  it('has multipliers for all school levels', () => {
    expect(INSTITUTION_LEVEL_MULTIPLIERS).toHaveProperty('primary');
    expect(INSTITUTION_LEVEL_MULTIPLIERS).toHaveProperty('secondary');
    expect(INSTITUTION_LEVEL_MULTIPLIERS).toHaveProperty('tvet');
    expect(INSTITUTION_LEVEL_MULTIPLIERS).toHaveProperty('university');
  });

  it('primary has base multiplier of 1.0', () => {
    expect(INSTITUTION_LEVEL_MULTIPLIERS.primary).toBe('1.0');
  });

  it('multipliers increase with institution level', () => {
    expect(compareExactMoney(INSTITUTION_LEVEL_MULTIPLIERS.secondary, INSTITUTION_LEVEL_MULTIPLIERS.primary)).toBe(1);
    expect(compareExactMoney(INSTITUTION_LEVEL_MULTIPLIERS.tvet, INSTITUTION_LEVEL_MULTIPLIERS.secondary)).toBe(1);
    expect(compareExactMoney(INSTITUTION_LEVEL_MULTIPLIERS.university, INSTITUTION_LEVEL_MULTIPLIERS.tvet)).toBe(1);
  });

  it('secondary is 1.2', () => {
    expect(INSTITUTION_LEVEL_MULTIPLIERS.secondary).toBe('1.2');
  });

  it('university is 1.5', () => {
    expect(INSTITUTION_LEVEL_MULTIPLIERS.university).toBe('1.5');
  });
});

describe('PRICING_VALIDATION', () => {
  it('has all required validation constants', () => {
    expect(PRICING_VALIDATION).toHaveProperty('minDiscountPercent');
    expect(PRICING_VALIDATION).toHaveProperty('maxDiscountPercent');
    expect(PRICING_VALIDATION).toHaveProperty('minPriceStandalone');
    expect(PRICING_VALIDATION).toHaveProperty('minPriceGroup');
  });

  it('minDiscountPercent is 0', () => {
    expect(PRICING_VALIDATION.minDiscountPercent).toBe('0');
  });

  it('maxDiscountPercent is 20', () => {
    expect(PRICING_VALIDATION.maxDiscountPercent).toBe('20');
  });

  it('minPriceStandalone is positive', () => {
    expect(compareExactMoney(PRICING_VALIDATION.minPriceStandalone, '0.00')).toBe(1);
  });

  it('minPriceGroup is greater than minPriceStandalone', () => {
    expect(compareExactMoney(
      PRICING_VALIDATION.minPriceGroup,
      PRICING_VALIDATION.minPriceStandalone,
    )).toBe(1);
  });

  it('minPriceStandalone is 10000', () => {
    expect(PRICING_VALIDATION.minPriceStandalone).toBe('10000.00');
  });

  it('minPriceGroup is 30000', () => {
    expect(PRICING_VALIDATION.minPriceGroup).toBe('30000.00');
  });
});

describe('PlanType type', () => {
  it('standalone is a valid PlanType', () => {
    expectTypeOf('standalone' as const).toMatchTypeOf<PlanType>();
  });

  it('group is a valid PlanType', () => {
    expectTypeOf('group' as const).toMatchTypeOf<PlanType>();
  });
});

describe('PlanTier type', () => {
  it('basic is a valid PlanTier', () => {
    expectTypeOf('basic' as const).toMatchTypeOf<PlanTier>();
  });

  it('enterprise is a valid PlanTier', () => {
    expectTypeOf('enterprise' as const).toMatchTypeOf<PlanTier>();
  });
});
