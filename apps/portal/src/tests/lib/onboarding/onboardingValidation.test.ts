/**
 * Tests for src/lib/onboarding/onboardingValidation.ts
 * validateOnboardingCompletion, isStepRequired, isStepRecommended,
 * REQUIRED_ONBOARDING_STEPS, RECOMMENDED_ONBOARDING_STEPS
 */

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

vi.mock('@/lib/production-logger', () => ({
  prodConsole: { log: vi.fn(), warn: vi.fn(), error: vi.fn() },
}));

const mockGet = vi.fn();

vi.mock('@/lib/api/backendApi', () => ({
  backendApi: {
    get: (...args: unknown[]) => mockGet(...args),
  },
}));

describe('onboardingValidation', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.resetModules();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  describe('REQUIRED_ONBOARDING_STEPS', () => {
    it('includes org_basics and academic_setup', async () => {
      const { REQUIRED_ONBOARDING_STEPS } = await import('@/lib/onboarding/onboardingValidation');
      expect(REQUIRED_ONBOARDING_STEPS).toContain('org_basics');
      expect(REQUIRED_ONBOARDING_STEPS).toContain('academic_setup');
    });

    it('has exactly 2 required steps', async () => {
      const { REQUIRED_ONBOARDING_STEPS } = await import('@/lib/onboarding/onboardingValidation');
      expect(REQUIRED_ONBOARDING_STEPS).toHaveLength(2);
    });
  });

  describe('RECOMMENDED_ONBOARDING_STEPS', () => {
    it('includes optional steps like branding, data_import, roles_invites', async () => {
      const { RECOMMENDED_ONBOARDING_STEPS } = await import('@/lib/onboarding/onboardingValidation');
      expect(RECOMMENDED_ONBOARDING_STEPS).toContain('branding');
      expect(RECOMMENDED_ONBOARDING_STEPS).toContain('data_import');
      expect(RECOMMENDED_ONBOARDING_STEPS).toContain('roles_invites');
    });
  });

  describe('isStepRequired', () => {
    it('returns true for org_basics', async () => {
      const { isStepRequired } = await import('@/lib/onboarding/onboardingValidation');
      expect(isStepRequired('org_basics')).toBe(true);
    });

    it('returns true for academic_setup', async () => {
      const { isStepRequired } = await import('@/lib/onboarding/onboardingValidation');
      expect(isStepRequired('academic_setup')).toBe(true);
    });

    it('returns false for optional step branding', async () => {
      const { isStepRequired } = await import('@/lib/onboarding/onboardingValidation');
      expect(isStepRequired('branding')).toBe(false);
    });

    it('returns false for unknown step', async () => {
      const { isStepRequired } = await import('@/lib/onboarding/onboardingValidation');
      expect(isStepRequired('nonexistent_step')).toBe(false);
    });
  });

  describe('isStepRecommended', () => {
    it('returns true for branding', async () => {
      const { isStepRecommended } = await import('@/lib/onboarding/onboardingValidation');
      expect(isStepRecommended('branding')).toBe(true);
    });

    it('returns true for payment_integrations', async () => {
      const { isStepRecommended } = await import('@/lib/onboarding/onboardingValidation');
      expect(isStepRecommended('payment_integrations')).toBe(true);
    });

    it('returns false for required step org_basics', async () => {
      const { isStepRecommended } = await import('@/lib/onboarding/onboardingValidation');
      expect(isStepRecommended('org_basics')).toBe(false);
    });

    it('returns false for unknown step', async () => {
      const { isStepRecommended } = await import('@/lib/onboarding/onboardingValidation');
      expect(isStepRecommended('totally_unknown')).toBe(false);
    });
  });

  describe('validateOnboardingCompletion', () => {
    it('returns the backend response when data is present', async () => {
      const backendResponse = {
        isValid: true,
        missingRequiredSteps: [],
        missingRecommendedSteps: ['branding'],
        canProceed: true,
        warnings: [],
      };
      mockGet.mockResolvedValue({ data: backendResponse });

      const { validateOnboardingCompletion } = await import('@/lib/onboarding/onboardingValidation');
      const result = await validateOnboardingCompletion('user-1', 'tenant-1');

      expect(result).toEqual(backendResponse);
      expect(mockGet).toHaveBeenCalledWith('/onboarding/validation', {
        params: { userId: 'user-1', tenantId: 'tenant-1' },
      });
    });

    it('returns default incomplete result when backend returns null data', async () => {
      mockGet.mockResolvedValue({ data: null });

      const { validateOnboardingCompletion } = await import('@/lib/onboarding/onboardingValidation');
      const result = await validateOnboardingCompletion('user-2');

      expect(result.isValid).toBe(false);
      expect(result.canProceed).toBe(false);
      expect(result.missingRequiredSteps).toContain('org_basics');
      expect(result.warnings.length).toBeGreaterThan(0);
    });

    it('passes undefined tenantId when not supplied', async () => {
      mockGet.mockResolvedValue({ data: null });

      const { validateOnboardingCompletion } = await import('@/lib/onboarding/onboardingValidation');
      await validateOnboardingCompletion('user-3');

      expect(mockGet).toHaveBeenCalledWith('/onboarding/validation', {
        params: { userId: 'user-3', tenantId: undefined },
      });
    });

    it('allows proceeding on API errors (fail-open)', async () => {
      mockGet.mockRejectedValue(new Error('network failure'));

      const { validateOnboardingCompletion } = await import('@/lib/onboarding/onboardingValidation');
      const result = await validateOnboardingCompletion('user-4', 'tenant-4');

      expect(result.canProceed).toBe(true);
      expect(result.isValid).toBe(false);
      expect(result.warnings.length).toBeGreaterThan(0);
    });

    it('returns empty missingRequiredSteps on API error', async () => {
      mockGet.mockRejectedValue(new Error('timeout'));

      const { validateOnboardingCompletion } = await import('@/lib/onboarding/onboardingValidation');
      const result = await validateOnboardingCompletion('user-5');

      expect(result.missingRequiredSteps).toHaveLength(0);
    });
  });
});
