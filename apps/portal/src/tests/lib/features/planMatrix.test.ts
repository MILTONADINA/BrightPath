/**
 * Tests for lib/features/planMatrix.ts
 *
 * Tests PLAN_MATRIX, getPlan, getPlanFeatures, getPlanLimit,
 * isPlanFeatureIncluded, getStandalonePlans, getGroupPlans.
 * Pure data module — no mocks required.
 */

import { describe, it, expect } from 'vitest';
import {
  PLAN_MATRIX,
  getPlan,
  getPlanFeatures,
  getPlanLimit,
  isPlanFeatureIncluded,
  getStandalonePlans,
  getGroupPlans,
} from '@/lib/features/planMatrix';

describe('planMatrix', () => {
  // ========== PLAN_MATRIX structure ==========
  describe('PLAN_MATRIX', () => {
    const planCodes = [
      'standalone-free', 'standalone-basic', 'standalone-pro', 'standalone-enterprise',
      'group-core', 'group-standard', 'group-enterprise',
    ] as const;

    it('contains all expected plan codes', () => {
      planCodes.forEach(code => {
        expect(PLAN_MATRIX[code], `Missing plan: ${code}`).toBeDefined();
      });
    });

    it('every plan has required fields', () => {
      expect(Object.entries(PLAN_MATRIX).length).toBeGreaterThan(0);
      for (const [code, plan] of Object.entries(PLAN_MATRIX)) {
        expect(plan.code, `code missing for ${code}`).toBe(code);
        expect(plan.name, `name missing for ${code}`).toBeTruthy();
        expect(plan.type, `type missing for ${code}`).toMatch(/^(standalone|group)$/);
        expect(Array.isArray(plan.features), `features not array for ${code}`).toBe(true);
        expect(typeof plan.limits, `limits not object for ${code}`).toBe('object');
      }
    });

    it('free plan has fewer features than pro plan', () => {
      const free = PLAN_MATRIX['standalone-free'].features.length;
      const pro = PLAN_MATRIX['standalone-pro'].features.length;
      expect(pro).toBeGreaterThan(free);
    });

    it('enterprise plan has more student limit than free plan', () => {
      const freeLimit = PLAN_MATRIX['standalone-free'].limits['students'].value;
      const enterpriseLimit = PLAN_MATRIX['standalone-enterprise'].limits['students'].value;
      expect(enterpriseLimit).toBeGreaterThan(freeLimit);
    });

    it('group plans include group-specific features', () => {
      const groupFeatures = PLAN_MATRIX['group-core'].features;
      expect(groupFeatures).toContain('group.cross-school-directory');
      expect(groupFeatures).toContain('group.analytics');
    });

    it('standalone plans do not include group-only features', () => {
      const proFeatures = PLAN_MATRIX['standalone-pro'].features;
      expect(proFeatures).not.toContain('group.cross-school-directory');
    });

    it('all limits have value, period fields', () => {
      expect(Object.values(PLAN_MATRIX).length).toBeGreaterThan(0);
      for (const plan of Object.values(PLAN_MATRIX)) {
        for (const [key, limit] of Object.entries(plan.limits)) {
          expect(typeof limit.value, `value not number for ${key}`).toBe('number');
          expect(limit.period, `period missing for ${key}`).toMatch(/^(day|month|term|year)$/);
        }
      }
    });
  });

  // ========== getPlan ==========
  describe('getPlan', () => {
    it('returns plan definition for valid code', () => {
      const plan = getPlan('standalone-basic');
      expect(plan).toBeDefined();
      expect(plan!.name).toBe('Standalone Basic');
      expect(plan!.type).toBe('standalone');
    });

    it('returns undefined for invalid code', () => {
      expect(getPlan('invalid-plan' as never)).toBeUndefined();
    });
  });

  // ========== getPlanFeatures ==========
  describe('getPlanFeatures', () => {
    it('returns features array for valid plan', () => {
      const features = getPlanFeatures('standalone-free');
      expect(Array.isArray(features)).toBe(true);
      expect(features).toContain('core.dashboard');
    });

    it('returns empty array for invalid plan code', () => {
      expect(getPlanFeatures('invalid' as never)).toEqual([]);
    });

    it('pro plan includes all basic plan core features', () => {
      const basic = getPlanFeatures('standalone-basic');
      const pro = getPlanFeatures('standalone-pro');
      // All basic core features should be in pro
      ['core.dashboard', 'core.profiles', 'attendance.mark'].forEach(f => {
        expect(basic).toContain(f);
        expect(pro).toContain(f);
      });
    });
  });

  // ========== getPlanLimit ==========
  describe('getPlanLimit', () => {
    it('returns limit definition for valid plan and key', () => {
      const limit = getPlanLimit('standalone-free', 'students');
      expect(limit).toBeDefined();
      expect(limit!.value).toBe(100);
      expect(limit!.period).toBe('year');
    });

    it('returns undefined for limit key not in plan', () => {
      const limit = getPlanLimit('standalone-free', 'communication.whatsapp');
      expect(limit).toBeUndefined();
    });

    it('returns undefined for invalid plan code', () => {
      expect(getPlanLimit('invalid' as never, 'students')).toBeUndefined();
    });

    it('returns api.calls limit for enterprise plans', () => {
      const limit = getPlanLimit('standalone-enterprise', 'api.calls');
      expect(limit).toBeDefined();
      expect(limit!.unit).toBe('calls');
    });
  });

  // ========== isPlanFeatureIncluded ==========
  describe('isPlanFeatureIncluded', () => {
    it('returns true when feature is in plan', () => {
      expect(isPlanFeatureIncluded('standalone-free', 'core.dashboard')).toBe(true);
    });

    it('returns false when feature is not in plan', () => {
      expect(isPlanFeatureIncluded('standalone-free', 'integrations.api')).toBe(false);
    });

    it('returns false for invalid plan code', () => {
      expect(isPlanFeatureIncluded('invalid' as never, 'core.dashboard')).toBe(false);
    });

    it('enterprise includes integrations.api', () => {
      expect(isPlanFeatureIncluded('standalone-enterprise', 'integrations.api')).toBe(true);
    });

    it('group-enterprise includes group.centralized-billing', () => {
      expect(isPlanFeatureIncluded('group-enterprise', 'group.centralized-billing')).toBe(true);
    });
  });

  // ========== getStandalonePlans ==========
  describe('getStandalonePlans', () => {
    it('returns only standalone plans', () => {
      const plans = getStandalonePlans();
      expect(plans.length).toBe(4);
      plans.forEach(p => expect(p.type).toBe('standalone'));
    });

    it('includes standalone-free and standalone-enterprise', () => {
      const codes = getStandalonePlans().map(p => p.code);
      expect(codes).toContain('standalone-free');
      expect(codes).toContain('standalone-enterprise');
    });
  });

  // ========== getGroupPlans ==========
  describe('getGroupPlans', () => {
    it('returns only group plans', () => {
      const plans = getGroupPlans();
      expect(plans.length).toBe(3);
      plans.forEach(p => expect(p.type).toBe('group'));
    });

    it('includes group-core and group-enterprise', () => {
      const codes = getGroupPlans().map(p => p.code);
      expect(codes).toContain('group-core');
      expect(codes).toContain('group-enterprise');
    });
  });
});
