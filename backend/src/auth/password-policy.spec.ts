import { PasswordPolicy } from './password-policy';

describe('PasswordPolicy', () => {
  describe('validate', () => {
    it('should accept a strong password', () => {
      const result = PasswordPolicy.validate('MyStr0ng!Pass');
      expect(result.valid).toBe(true);
      expect(result.errors).toHaveLength(0);
    });

    it('should reject a password shorter than 12 characters', () => {
      const result = PasswordPolicy.validate('Ab1!short');
      expect(result.valid).toBe(false);
      expect(result.errors).toContain('Must be at least 12 characters');
    });

    it('should reject a password without uppercase', () => {
      const result = PasswordPolicy.validate('nouppercase1!abc');
      expect(result.valid).toBe(false);
      expect(result.errors).toContain('Must contain an uppercase letter');
    });

    it('should reject a password without lowercase', () => {
      const result = PasswordPolicy.validate('NOLOWERCASE1!ABC');
      expect(result.valid).toBe(false);
      expect(result.errors).toContain('Must contain a lowercase letter');
    });

    it('should reject a password without a digit', () => {
      const result = PasswordPolicy.validate('NoDigitsHere!abc');
      expect(result.valid).toBe(false);
      expect(result.errors).toContain('Must contain a number');
    });

    it('should reject a password without a special character', () => {
      const result = PasswordPolicy.validate('NoSpecial1abcde');
      expect(result.valid).toBe(false);
      expect(result.errors).toContain('Must contain a special character');
    });

    it('should return multiple errors for a very weak password', () => {
      const result = PasswordPolicy.validate('abc');
      expect(result.valid).toBe(false);
      expect(result.errors.length).toBeGreaterThanOrEqual(3);
    });

    it('should reject an empty password', () => {
      const result = PasswordPolicy.validate('');
      expect(result.valid).toBe(false);
      expect(result.errors).toContain('Must be at least 12 characters');
    });

    it('should accept a password with exactly 12 characters meeting all criteria', () => {
      const result = PasswordPolicy.validate('Abcdefgh1!xy');
      expect(result.valid).toBe(true);
      expect(result.errors).toHaveLength(0);
    });

    it('should accept a long password with all character types', () => {
      const result = PasswordPolicy.validate(
        'ThisIs@V3ryL0ngAndSecureP@ssw0rd!',
      );
      expect(result.valid).toBe(true);
      expect(result.errors).toHaveLength(0);
    });
  });
});
