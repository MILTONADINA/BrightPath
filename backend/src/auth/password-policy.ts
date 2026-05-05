/**
 * Password Policy — enforces strong password requirements
 *
 * Requirements:
 * - At least 12 characters
 * - At least one uppercase letter
 * - At least one lowercase letter
 * - At least one digit
 * - At least one special character
 */
export class PasswordPolicy {
  static validate(password: string): { valid: boolean; errors: string[] } {
    const errors: string[] = [];
    if (!password || password.length < 12)
      errors.push('Must be at least 12 characters');
    if (!/[A-Z]/.test(password))
      errors.push('Must contain an uppercase letter');
    if (!/[a-z]/.test(password)) errors.push('Must contain a lowercase letter');
    if (!/[0-9]/.test(password)) errors.push('Must contain a number');
    if (!/[!@#$%^&*()_+\-=\[\]{};':"\\|,.<>\/?]/.test(password))
      errors.push('Must contain a special character');
    return { valid: errors.length === 0, errors };
  }
}
