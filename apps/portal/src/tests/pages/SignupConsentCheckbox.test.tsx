import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { SignupConsentCheckbox } from '@/pages/SignupConsentCheckbox';

const wrap = (ui: React.ReactElement) => render(<MemoryRouter>{ui}</MemoryRouter>);

describe('SignupConsentCheckbox', () => {
  it('renders links to the Privacy Policy and Terms of Service', () => {
    wrap(<SignupConsentCheckbox checked={false} onChange={vi.fn()} />);
    const privacy = screen.getByText('Privacy Policy').closest('a') as HTMLAnchorElement;
    const terms = screen.getByText('Terms of Service').closest('a') as HTMLAnchorElement;
    expect(privacy.getAttribute('href')).toBe('/privacy');
    expect(terms.getAttribute('href')).toBe('/terms');
  });

  it('reflects the checked state', () => {
    wrap(<SignupConsentCheckbox checked={true} onChange={vi.fn()} />);
    const checkbox = screen.getByRole('checkbox') as HTMLInputElement;
    expect(checkbox.checked).toBe(true);
  });

  it('calls onChange with the new checked value when toggled', () => {
    const onChange = vi.fn();
    wrap(<SignupConsentCheckbox checked={false} onChange={onChange} />);
    fireEvent.click(screen.getByRole('checkbox'));
    expect(onChange).toHaveBeenCalledWith(true);
  });

  it('shows the validation error when provided', () => {
    wrap(
      <SignupConsentCheckbox
        checked={false}
        onChange={vi.fn()}
        error="You must accept the Privacy Policy and Terms of Service"
      />
    );
    expect(
      screen.getByText('You must accept the Privacy Policy and Terms of Service')
    ).toBeTruthy();
  });
});
