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
    advanced_analytics: { name: 'Advanced Analytics', price: 5000, included: false },
    mobile_money: { name: 'Mobile Money Integration', price: 3000, included: false },
    sms_notifications: { name: 'SMS Notifications', price: 2000, included: false },
  },
  GROUP_FEATURE_PRICING: {
    advanced_analytics: { name: 'Advanced Analytics', price: 15000, included: false },
    mobile_money: { name: 'Mobile Money Integration', price: 9000, included: false },
    sms_notifications: { name: 'SMS Notifications', price: 6000, included: false },
  },
  STANDALONE_PRICING: {
    seats: { name: 'Student Capacity', basePrice: 10000, pricePerUnit: 15, unit: 'students', min: 100, max: 10000, step: 50 },
    storage: { name: 'Storage', basePrice: 2000, pricePerUnit: 500, unit: 'GB', min: 10, max: 1000, step: 10 },
    schools: { name: 'Schools', basePrice: 0, pricePerUnit: 0, unit: 'schools', min: 1, max: 100, step: 1 },
  },
  GROUP_PRICING: {
    seats: { name: 'Student Capacity', basePrice: 10000, pricePerUnit: 15, unit: 'students', min: 100, max: 10000, step: 50 },
    storage: { name: 'Storage', basePrice: 2000, pricePerUnit: 500, unit: 'GB', min: 10, max: 1000, step: 10 },
    schools: { name: 'Schools', basePrice: 0, pricePerUnit: 0, unit: 'schools', min: 2, max: 100, step: 1 },
  },
  STANDALONE_BASE_PRICES: { basic: 30000, pro: 50000, enterprise: 90000 },
  GROUP_BASE_PRICES: { basic: 90000, pro: 150000, enterprise: 250000 },
  INSTITUTION_LEVEL_MULTIPLIERS: { primary: 0.9, secondary: 1.0, university: 1.2, tvet: 1.1 },
  PRICING_VALIDATION: {
    minPriceStandalone: 5000,
    minPriceGroup: 20000,
    maxDiscountPercent: 20,
  },
}));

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
      expect(pricing.seats.basePrice).toBe(10000);
    });

    it('group pricing has correct seat base price', () => {
      const pricing = getPricing('group');
      expect(pricing.seats.basePrice).toBe(10000);
    });
  });

  describe('getFeaturePricing', () => {
    it('returns standalone feature pricing for standalone', () => {
      const features = getFeaturePricing('standalone');
      expect(features.advanced_analytics.price).toBe(5000);
    });

    it('returns group feature pricing for group', () => {
      const features = getFeaturePricing('group');
      expect(features.advanced_analytics.price).toBe(15000);
    });

    it('has correct feature names', () => {
      const features = getFeaturePricing('standalone');
      expect(features.advanced_analytics.name).toBe('Advanced Analytics');
    });

    it('group features cost 3x standalone', () => {
      const standalone = getFeaturePricing('standalone');
      const group = getFeaturePricing('group');
      expect(group.advanced_analytics.price).toBe(standalone.advanced_analytics.price * 3);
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
      expect(result.monthly).toBeGreaterThanOrEqual(0);
    });

    it('annual price is less than 12x monthly (10% discount)', () => {
      const result = calculatePrice('standalone', {}, standaloneParams, defaultOrgDetails);
      expect(result.annual).toBeLessThan(result.monthly * 12);
    });

    it('annual is approximately 10% less than 12x monthly', () => {
      const result = calculatePrice('standalone', {}, standaloneParams, defaultOrgDetails);
      const expectedAnnual = result.monthly * 12 * 0.9;
      expect(Math.abs(result.annual - expectedAnnual)).toBeLessThan(1);
    });

    it('adds feature costs when features enabled', () => {
      const withFeatures = calculatePrice('standalone', { advanced_analytics: true }, standaloneParams, defaultOrgDetails);
      const withoutFeatures = calculatePrice('standalone', {}, standaloneParams, defaultOrgDetails);
      expect(withFeatures.monthly).toBeGreaterThan(withoutFeatures.monthly);
    });

    it('feature cost is reflected in breakdown', () => {
      const result = calculatePrice('standalone', { advanced_analytics: true }, standaloneParams, defaultOrgDetails);
      expect(result.breakdown.featureCost).toBe(5000);
    });

    it('no feature cost when no features selected', () => {
      const result = calculatePrice('standalone', {}, standaloneParams, defaultOrgDetails);
      expect(result.breakdown.featureCost).toBe(0);
    });

    it('secondary level has 1.0 multiplier', () => {
      const result = calculatePrice('standalone', {}, standaloneParams, { ...defaultOrgDetails, level: 'secondary' });
      expect(result.breakdown.levelMultiplier).toBe(1.0);
    });

    it('primary level has 0.9 multiplier (cheaper)', () => {
      const primaryResult = calculatePrice('standalone', {}, standaloneParams, { ...defaultOrgDetails, level: 'primary' });
      const secondaryResult = calculatePrice('standalone', {}, standaloneParams, { ...defaultOrgDetails, level: 'secondary' });
      expect(primaryResult.monthly).toBeLessThan(secondaryResult.monthly);
    });

    it('university level has 1.2 multiplier (more expensive)', () => {
      const uniResult = calculatePrice('standalone', {}, standaloneParams, { ...defaultOrgDetails, level: 'university' });
      const secondaryResult = calculatePrice('standalone', {}, standaloneParams, { ...defaultOrgDetails, level: 'secondary' });
      expect(uniResult.monthly).toBeGreaterThan(secondaryResult.monthly);
    });

    it('group plan with multiple schools costs more than single school', () => {
      const groupResult = calculatePrice('group', {}, groupParams, defaultOrgDetails);
      const singleSchoolGroup = calculatePrice('group', {}, { ...groupParams, schools: 1 }, defaultOrgDetails);
      expect(groupResult.monthly).toBeGreaterThan(singleSchoolGroup.monthly);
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
      const price = { monthly: 35000, annual: 378000, breakdown: { featureCost: 0, capacityCost: 35000, levelMultiplier: 1, subtotal: 35000, annualDiscount: 0.1 } };
      const result = getPriceValidation('standalone', price, standaloneParams, 'KES');
      expect(result.valid).toBe(true);
      expect(result.issues).toHaveLength(0);
    });

    it('returns invalid when price is below minimum', () => {
      const price = { monthly: 1000, annual: 10800, breakdown: { featureCost: 0, capacityCost: 1000, levelMultiplier: 1, subtotal: 1000, annualDiscount: 0.1 } };
      const result = getPriceValidation('standalone', price, standaloneParams, 'KES');
      expect(result.valid).toBe(false);
      expect(result.issues.length).toBeGreaterThan(0);
    });

    it('includes minimum price in error message', () => {
      const price = { monthly: 100, annual: 1080, breakdown: { featureCost: 0, capacityCost: 100, levelMultiplier: 1, subtotal: 100, annualDiscount: 0.1 } };
      const result = getPriceValidation('standalone', price, standaloneParams, 'KES');
      expect(result.issues.some(i => i.includes('5,000'))).toBe(true);
    });

    it('group validation uses higher minimum', () => {
      const price = { monthly: 10000, annual: 108000, breakdown: { featureCost: 0, capacityCost: 10000, levelMultiplier: 1, subtotal: 10000, annualDiscount: 0.1 } };
      const standaloneResult = getPriceValidation('standalone', price, standaloneParams, 'KES');
      const groupResult = getPriceValidation('group', price, groupParams, 'KES');
      // 10000 is above standalone min (5000) but may or may not be below group min (20000)
      expect(groupResult.valid).toBe(false);
    });

    it('validation result has valid and issues fields', () => {
      const price = { monthly: 50000, annual: 540000, breakdown: { featureCost: 0, capacityCost: 50000, levelMultiplier: 1, subtotal: 50000, annualDiscount: 0.1 } };
      const result = getPriceValidation('standalone', price, standaloneParams, 'KES');
      expect(result).toHaveProperty('valid');
      expect(result).toHaveProperty('issues');
      expect(Array.isArray(result.issues)).toBe(true);
    });
  });
});
