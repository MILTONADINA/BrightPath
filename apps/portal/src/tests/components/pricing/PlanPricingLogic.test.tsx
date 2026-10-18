import { describe, it, expect, vi } from 'vitest';

vi.mock('@/lib/pricing/constants', () => ({
  COUNTRIES: [
    { code: 'KE', name: 'Kenya', currency: 'KES' },
    { code: 'UG', name: 'Uganda', currency: 'UGX' },
    { code: 'US', name: 'United States', currency: 'USD' },
  ],
  SCHOOL_LEVELS: [
    { value: 'primary', label: 'Primary' },
    { value: 'secondary', label: 'Secondary' },
  ],
  STANDALONE_FEATURE_PRICING: {
    advanced_analytics: { name: 'Advanced Analytics', price: '5000.00', included: false },
    mobile_money: { name: 'Mobile Money Integration', price: '3000.00', included: false },
    sms_notifications: { name: 'SMS Notifications', price: '2000.00', included: false },
  },
  GROUP_FEATURE_PRICING: {
    advanced_analytics: { name: 'Advanced Analytics', price: '15000.00', included: false },
    mobile_money: { name: 'Mobile Money Integration', price: '9000.00', included: false },
    sms_notifications: { name: 'SMS Notifications', price: '6000.00', included: false },
  },
  STANDALONE_PRICING: {
    seats: { name: 'Student Capacity', basePrice: '10000.00', pricePerUnit: '15.00', unit: 'students', min: 100, max: 10000, step: 50 },
    storage: { name: 'Storage', basePrice: '2000.00', pricePerUnit: '500.00', unit: 'GB', min: 10, max: 1000, step: 10 },
    schools: { name: 'Schools', basePrice: '0.00', pricePerUnit: '0.00', unit: 'schools', min: 1, max: 100, step: 1 },
  },
  GROUP_PRICING: {
    seats: { name: 'Student Capacity', basePrice: '10000.00', pricePerUnit: '15.00', unit: 'students', min: 100, max: 10000, step: 50 },
    storage: { name: 'Storage', basePrice: '2000.00', pricePerUnit: '500.00', unit: 'GB', min: 10, max: 1000, step: 10 },
    schools: { name: 'Schools', basePrice: '0.00', pricePerUnit: '0.00', unit: 'schools', min: 2, max: 100, step: 1 },
  },
  STANDALONE_BASE_PRICES: { basic: '30000.00', pro: '50000.00', enterprise: '90000.00' },
  GROUP_BASE_PRICES: { basic: '90000.00', pro: '150000.00', enterprise: '250000.00' },
  INSTITUTION_LEVEL_MULTIPLIERS: { primary: '0.9', secondary: '1.0', university: '1.2', tvet: '1.1' },
  PRICING_VALIDATION: {
    minPriceStandalone: '5000.00',
    minPriceGroup: '20000.00',
    maxDiscountPercent: '20',
  },
}));

import {
  compareExactMoney,
  discountExactMoneyByPercent,
  multiplyExactMoneyByInteger,
} from '@/lib/exact-money';

import {
  getPricing,
  getFeaturePricing,
  getCurrency,
  calculatePrice,
  getPriceValidation,
  type PlanParameters,
  type OrgDetails,
} from '@/components/pricing/PlanPricingLogic';

const standaloneParams: PlanParameters = { seats: 500, storage: 50, schools: 1 };
const groupParams: PlanParameters = { seats: 500, storage: 50, schools: 3 };
const defaultOrgDetails: OrgDetails = { country: 'KE', currency: 'KES', level: 'secondary' };

describe('PlanPricingLogic', () => {
  describe('getPricing', () => {
    it('returns standalone pricing for standalone type', () => {
      const pricing = getPricing('standalone');
      expect(pricing.seats).toBeDefined();
      expect(pricing.storage).toBeDefined();
    });

    it('returns group pricing for group type', () => {
      const pricing = getPricing('group');
      expect(pricing.seats).toBeDefined();
      expect(pricing.schools).toBeDefined();
    });

    it('standalone pricing has correct seat base price', () => {
      const pricing = getPricing('standalone');
      expect(pricing.seats.basePrice).toBe('10000.00');
    });

    it('group pricing has correct seat base price', () => {
      const pricing = getPricing('group');
      expect(pricing.seats.basePrice).toBe('10000.00');
    });
  });

  describe('getFeaturePricing', () => {
    it('returns standalone feature pricing for standalone', () => {
      const features = getFeaturePricing('standalone');
      expect(features.advanced_analytics.price).toBe('5000.00');
    });

    it('returns group feature pricing for group', () => {
      const features = getFeaturePricing('group');
      expect(features.advanced_analytics.price).toBe('15000.00');
    });

    it('has correct feature names', () => {
      const features = getFeaturePricing('standalone');
      expect(features.advanced_analytics.name).toBe('Advanced Analytics');
    });

    it('group features cost 3x standalone', () => {
      const standalone = getFeaturePricing('standalone');
      const group = getFeaturePricing('group');
      expect(group.advanced_analytics.price).toBe(
        multiplyExactMoneyByInteger(standalone.advanced_analytics.price, 3),
      );
    });
  });

  describe('getCurrency', () => {
    it('returns KES for Kenya', () => {
      expect(getCurrency('KE')).toBe('KES');
    });

    it('returns UGX for Uganda', () => {
      expect(getCurrency('UG')).toBe('UGX');
    });

    it('returns KES as fallback for unknown country', () => {
      expect(getCurrency('ZZ')).toBe('KES');
    });

    it('returns USD for US', () => {
      expect(getCurrency('US')).toBe('USD');
    });
  });

  describe('calculatePrice', () => {
    it('returns a price result with monthly, annual, and breakdown', () => {
      const result = calculatePrice('standalone', {}, standaloneParams, defaultOrgDetails);
      expect(result.monthly).toBeDefined();
      expect(result.annual).toBeDefined();
      expect(result.breakdown).toBeDefined();
    });

    it('monthly price is non-negative', () => {
      const result = calculatePrice('standalone', {}, standaloneParams, defaultOrgDetails);
      expect(compareExactMoney(result.monthly, '0.00')).toBeGreaterThanOrEqual(0);
    });

    it('returns canonical exact decimal strings for every monetary result', () => {
      const result = calculatePrice('standalone', {}, standaloneParams, defaultOrgDetails);
      expect(result).toMatchObject({
        monthly: '14650.00',
        annual: '158220.00',
        breakdown: {
          featureCost: '0.00',
          capacityCost: '14650.00',
          subtotal: '14650.00',
        },
      });
    });

    it('fails closed when country and currency do not describe one catalog', () => {
      expect(() => calculatePrice(
        'standalone',
        {},
        standaloneParams,
        { ...defaultOrgDetails, currency: 'USD' },
      )).toThrow(/country and currency must match/i);
    });

    it('fails closed for unsafe capacity counts', () => {
      expect(() => calculatePrice(
        'standalone',
        {},
        { ...standaloneParams, seats: Number.MAX_SAFE_INTEGER + 1 },
        defaultOrgDetails,
      )).toThrow(/safe integer/i);
    });

    it('fails closed for unknown enabled features or institution levels', () => {
      expect(() => calculatePrice(
        'standalone',
        { removed_feature: true },
        standaloneParams,
        defaultOrgDetails,
      )).toThrow(/unsupported pricing feature/i);
      expect(() => calculatePrice(
        'standalone',
        {},
        standaloneParams,
        { ...defaultOrgDetails, level: 'unknown' },
      )).toThrow(/unsupported institution level/i);
    });

    it('annual price is less than 12x monthly (10% discount)', () => {
      const result = calculatePrice('standalone', {}, standaloneParams, defaultOrgDetails);
      expect(compareExactMoney(
        result.annual,
        multiplyExactMoneyByInteger(result.monthly, 12),
      )).toBe(-1);
    });

    it('annual is approximately 10% less than 12x monthly', () => {
      const result = calculatePrice('standalone', {}, standaloneParams, defaultOrgDetails);
      const expectedAnnual = discountExactMoneyByPercent(
        multiplyExactMoneyByInteger(result.monthly, 12),
        '10',
      );
      expect(result.annual).toBe(expectedAnnual);
    });

    it('adds feature costs when features enabled', () => {
      const withFeatures = calculatePrice('standalone', { advanced_analytics: true }, standaloneParams, defaultOrgDetails);
      const withoutFeatures = calculatePrice('standalone', {}, standaloneParams, defaultOrgDetails);
      expect(compareExactMoney(withFeatures.monthly, withoutFeatures.monthly)).toBe(1);
    });

    it('feature cost is reflected in breakdown', () => {
      const result = calculatePrice('standalone', { advanced_analytics: true }, standaloneParams, defaultOrgDetails);
      expect(result.breakdown.featureCost).toBe('5000.00');
    });

    it('no feature cost when no features selected', () => {
      const result = calculatePrice('standalone', {}, standaloneParams, defaultOrgDetails);
      expect(result.breakdown.featureCost).toBe('0.00');
    });

    it('secondary level has 1.0 multiplier', () => {
      const result = calculatePrice('standalone', {}, standaloneParams, { ...defaultOrgDetails, level: 'secondary' });
      expect(result.breakdown.levelMultiplier).toBe('1.0');
    });

    it('primary level has 0.9 multiplier (cheaper)', () => {
      const primaryResult = calculatePrice('standalone', {}, standaloneParams, { ...defaultOrgDetails, level: 'primary' });
      const secondaryResult = calculatePrice('standalone', {}, standaloneParams, { ...defaultOrgDetails, level: 'secondary' });
      expect(compareExactMoney(primaryResult.monthly, secondaryResult.monthly)).toBe(-1);
    });

    it('university level has 1.2 multiplier (more expensive)', () => {
      const uniResult = calculatePrice('standalone', {}, standaloneParams, { ...defaultOrgDetails, level: 'university' });
      const secondaryResult = calculatePrice('standalone', {}, standaloneParams, { ...defaultOrgDetails, level: 'secondary' });
      expect(compareExactMoney(uniResult.monthly, secondaryResult.monthly)).toBe(1);
    });

    it('group plan with multiple schools costs more than single school', () => {
      const groupResult = calculatePrice('group', {}, groupParams, defaultOrgDetails);
      const singleSchoolGroup = calculatePrice('group', {}, { ...groupParams, schools: 1 }, defaultOrgDetails);
      expect(compareExactMoney(groupResult.monthly, singleSchoolGroup.monthly)).toBe(1);
    });

    it('disabled features do not add to cost', () => {
      const withFalseFeature = calculatePrice('standalone', { advanced_analytics: false }, standaloneParams, defaultOrgDetails);
      const withNoFeature = calculatePrice('standalone', {}, standaloneParams, defaultOrgDetails);
      expect(withFalseFeature.monthly).toBe(withNoFeature.monthly);
    });
  });

  describe('getPriceValidation', () => {
    it('returns valid when price exceeds minimum', () => {
      // standalone min = 5000, but also checks vs individual plan min (30000) with 20% discount = 24000
      // so use a price well above 30000 to be safe
      const price = { monthly: '35000.00', annual: '378000.00', breakdown: { featureCost: '0.00', capacityCost: '35000.00', levelMultiplier: '1', subtotal: '35000.00', annualDiscount: '10' } };
      const result = getPriceValidation('standalone', price, standaloneParams, 'KES');
      expect(result.valid).toBe(true);
      expect(result.issues).toHaveLength(0);
    });

    it('returns invalid when price is below minimum', () => {
      const price = { monthly: '1000.00', annual: '10800.00', breakdown: { featureCost: '0.00', capacityCost: '1000.00', levelMultiplier: '1', subtotal: '1000.00', annualDiscount: '10' } };
      const result = getPriceValidation('standalone', price, standaloneParams, 'KES');
      expect(result.valid).toBe(false);
      expect(result.issues.length).toBeGreaterThan(0);
    });

    it('includes minimum price in error message', () => {
      const price = { monthly: '100.00', annual: '1080.00', breakdown: { featureCost: '0.00', capacityCost: '100.00', levelMultiplier: '1', subtotal: '100.00', annualDiscount: '10' } };
      const result = getPriceValidation('standalone', price, standaloneParams, 'KES');
      expect(result.issues.some(i => i.includes('5,000'))).toBe(true);
    });

    it('group validation uses higher minimum', () => {
      const price = { monthly: '10000.00', annual: '108000.00', breakdown: { featureCost: '0.00', capacityCost: '10000.00', levelMultiplier: '1', subtotal: '10000.00', annualDiscount: '10' } };
      const standaloneResult = getPriceValidation('standalone', price, standaloneParams, 'KES');
      const groupResult = getPriceValidation('group', price, groupParams, 'KES');
      // 10000 is above standalone min (5000) but may or may not be below group min (20000)
      expect(groupResult.valid).toBe(false);
    });

    it('validation result has valid and issues fields', () => {
      const price = { monthly: '50000.00', annual: '540000.00', breakdown: { featureCost: '0.00', capacityCost: '50000.00', levelMultiplier: '1', subtotal: '50000.00', annualDiscount: '10' } };
      const result = getPriceValidation('standalone', price, standaloneParams, 'KES');
      expect(result).toHaveProperty('valid');
      expect(result).toHaveProperty('issues');
      expect(Array.isArray(result.issues)).toBe(true);
    });

    it('fails closed when validation is asked to label an invalid currency', () => {
      const price = { monthly: '50000.00', annual: '540000.00', breakdown: { featureCost: '0.00', capacityCost: '50000.00', levelMultiplier: '1', subtotal: '50000.00', annualDiscount: '10' } };
      expect(() => getPriceValidation('standalone', price, standaloneParams, 'KES/USD'))
        .toThrow(/ISO currency code/i);
    });
  });
});
