import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import TextField from '@mui/material/TextField';
import { autoCompleteFor, requiredLabel, UX_AUTOCOMPLETE } from '@/lib/ux/ux-contracts';

describe('BPA-UX-ACCESSIBILITY D3', () => {
  it('BP-UX-FORM-INPUT-AC-001: autofill cannot select role, consent, payer link or destructive confirmation', () => {
    for (const k of ['role', 'consent', 'payer_link', 'guardian_link', 'destructive_confirmation'] as const) {
      expect(UX_AUTOCOMPLETE[k]).toBe('off');
    }
    expect(autoCompleteFor('guardian_email')).not.toBe(autoCompleteFor('payer_email'));
    render(
      <>
        <TextField label={requiredLabel('Role', true)} autoComplete={autoCompleteFor('role')} />
        <TextField label="Guardian email" autoComplete={autoCompleteFor('guardian_email')} />
        <TextField label="Payer email" autoComplete={autoCompleteFor('payer_email')} />
      </>,
    );
    expect(screen.getByLabelText('Role (required)')).toHaveAttribute('autocomplete', 'off');
    expect(screen.getByLabelText('Guardian email')).toHaveAttribute('autocomplete', 'section-guardian email');
    expect(screen.getByLabelText('Payer email')).toHaveAttribute('autocomplete', 'section-payer email');
  });
});
