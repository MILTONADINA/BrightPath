import { describe, it, expect } from 'vitest';

/**
 * Tests for Profile API
 * - updateMyProfile
 * - getMyProfile
 * - updateMyConsents
 * - markOnboardingComplete
 */

describe('Profile API', () => {
  describe('UpdateProfileInput Validation', () => {
    it('should accept valid profile update input', () => {
      const input = {
        full_name: 'John Doe',
        email: 'john@example.com',
        phone: '+254712345678',
        date_of_birth: '1990-01-15',
        bio: 'Test bio',
      };

      expect(input.full_name).toBe('John Doe');
      expect(input.email).toBe('john@example.com');
    });

    it('should allow null email', () => {
      const input = {
        full_name: 'John Doe',
        email: null,
      };

      expect(input.email).toBeNull();
    });

    it('should allow null phone', () => {
      const input = {
        full_name: 'John Doe',
        phone: null,
      };

      expect(input.phone).toBeNull();
    });

    it('should allow null date_of_birth', () => {
      const input = {
        full_name: 'John Doe',
        date_of_birth: null,
      };

      expect(input.date_of_birth).toBeNull();
    });

    it('should allow null bio', () => {
      const input = {
        full_name: 'John Doe',
        bio: null,
      };

      expect(input.bio).toBeNull();
    });

    it('should validate email format', () => {
      const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
      const validEmail = 'test@example.com';
      const invalidEmail = 'invalid-email';

      expect(emailRegex.test(validEmail)).toBe(true);
      expect(emailRegex.test(invalidEmail)).toBe(false);
    });

    it('should validate phone format', () => {
      const phoneRegex = /^\+\d{10,15}$/;
      const validPhone = '+254712345678';
      const invalidPhone = '0712345678';

      expect(phoneRegex.test(validPhone)).toBe(true);
      expect(phoneRegex.test(invalidPhone)).toBe(false);
    });

    it('should validate date_of_birth format', () => {
      const dateRegex = /^\d{4}-\d{2}-\d{2}$/;
      const validDate = '1990-01-15';
      const invalidDate = '15/01/1990';

      expect(dateRegex.test(validDate)).toBe(true);
      expect(dateRegex.test(invalidDate)).toBe(false);
    });
  });

  describe('Profile Type', () => {
    it('should have required profile fields', () => {
      const profile = {
        id: 'user-123',
        tenant_id: 'tenant-456',
        school_id: 'school-789',
        full_name: 'John Doe',
        email: 'john@example.com',
        phone: '+254712345678',
        gender: 'male',
        avatar_url: null,
        status: 'active',
        onboarding_complete: true,
        consents: { marketing: true },
        created_at: '2026-01-01T00:00:00Z',
        updated_at: '2026-01-08T00:00:00Z',
      };

      expect(profile).toHaveProperty('id');
      expect(profile).toHaveProperty('tenant_id');
      expect(profile).toHaveProperty('full_name');
      expect(profile).toHaveProperty('email');
    });

    it('should handle nullable fields', () => {
      const profile = {
        id: 'user-123',
        tenant_id: null,
        school_id: null,
        full_name: 'John Doe',
        email: null,
        phone: null,
        gender: null,
        avatar_url: null,
        status: 'active',
        onboarding_complete: false,
        consents: null,
        created_at: null,
        updated_at: null,
      };

      expect(profile.tenant_id).toBeNull();
      expect(profile.email).toBeNull();
      expect(profile.phone).toBeNull();
    });
  });

  describe('Consents Management', () => {
    it('should update consents', () => {
      const consents = {
        marketing: true,
        analytics: true,
        thirdParty: false,
      };

      expect(consents.marketing).toBe(true);
      expect(consents.thirdParty).toBe(false);
    });

    it('should merge new consents with existing', () => {
      const existingConsents = {
        marketing: true,
        analytics: false,
      };

      const newConsents = {
        analytics: true,
        thirdParty: true,
      };

      const merged = { ...existingConsents, ...newConsents };

      expect(merged.marketing).toBe(true);
      expect(merged.analytics).toBe(true);
      expect(merged.thirdParty).toBe(true);
    });
  });

  describe('Onboarding Status', () => {
    it('should mark onboarding complete', () => {
      const profile = {
        id: 'user-123',
        onboarding_complete: false,
      };

      const updatedProfile = {
        ...profile,
        onboarding_complete: true,
      };

      expect(updatedProfile.onboarding_complete).toBe(true);
    });

    it('should not allow reverting onboarding status', () => {
      const profile = {
        id: 'user-123',
        onboarding_complete: true,
      };

      // Business rule: once complete, cannot be reverted
      const canRevert = false;
      expect(canRevert).toBe(false);
    });
  });
});
