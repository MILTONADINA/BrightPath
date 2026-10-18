import { describe, expect, it } from 'vitest';
import {
  sanitizeHtml,
  sanitizeSearchQuery,
  validateEmail,
  validatePhone,
  validateUrl,
} from '@/lib/input-sanitization';
import { isForcedPasswordChangeError } from '@/lib/auth/password-change-response-guard';

describe('critical client input and auth boundaries', () => {
  it('renders markup as text rather than executable HTML', () => {
    expect(sanitizeHtml('<img src=x onerror=alert(1)>')).toBe('<img src=x onerror=alert(1)>');
  });

  it('normalizes a valid email before accepting it', () => {
    expect(validateEmail('  AMINA@EXAMPLE.COM ')).toMatchObject({
      valid: true,
      sanitized: 'amina@example.com',
    });
  });

  it('rejects an invalid email', () => {
    expect(validateEmail('not-an-email').valid).toBe(false);
  });

  it('accepts an international African phone number', () => {
    expect(validatePhone('+254 712 345 678')).toMatchObject({
      valid: true,
      sanitized: '+254712345678',
    });
  });

  it('rejects a javascript URL', () => {
    expect(validateUrl('javascript:alert(1)').valid).toBe(false);
  });

  it('escapes wildcard characters in a search query', () => {
    expect(sanitizeSearchQuery('100%_ready')).toBe('100\\%\\_ready');
  });

  it('recognizes the canonical password-change error envelope', () => {
    expect(isForcedPasswordChangeError({
      response: { data: { error: { code: 'FORCE_PASSWORD_CHANGE' } } },
    })).toBe(true);
  });

  it('does not misclassify an unrelated API error', () => {
    expect(isForcedPasswordChangeError({ response: { data: { code: 'DENIED' } } })).toBe(false);
  });
});
