import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import { Input } from '@/components/ui/input';
import { autofillTokenFor, isNeverAutofill } from '@/lib/form-autofill-policy';

describe('BPA-UX-ACCESSIBILITY D3 BP-UX-FORM-INPUT-AC-001: autofill cannot select role, consent, payer link or destructive confirmation', () => {
  it('autofill cannot select role, consent, payer link or destructive confirmation', () => {
    for (const kind of ['role', 'consent', 'payer_link', 'destructive_confirmation'] as const) {
      expect(isNeverAutofill(kind)).toBe(true);
      expect(autofillTokenFor(kind, 'username')).toBe('off');
      expect(autofillTokenFor(kind, 'email')).toBe('off');
    }
  });

  it('keeps the specific token for ordinary fields', () => {
    expect(isNeverAutofill('ordinary')).toBe(false);
    expect(autofillTokenFor('ordinary', 'username')).toBe('username');
  });

  it('renders protected fields with autocomplete off on the native input', () => {
    render(
      <>
        <label htmlFor="role-field">Role</label>
        <Input id="role-field" autoComplete={autofillTokenFor('role', 'username')} />
        <label htmlFor="consent-field">Consent</label>
        <Input id="consent-field" autoComplete={autofillTokenFor('consent', 'email')} />
        <label htmlFor="name-field">Username</label>
        <Input id="name-field" autoComplete={autofillTokenFor('ordinary', 'username')} />
      </>
    );
    expect(screen.getByLabelText('Role').getAttribute('autocomplete')).toBe('off');
    expect(screen.getByLabelText('Consent').getAttribute('autocomplete')).toBe('off');
    expect(screen.getByLabelText('Username').getAttribute('autocomplete')).toBe('username');
  });
});
