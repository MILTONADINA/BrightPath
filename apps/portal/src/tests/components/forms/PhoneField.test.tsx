import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import type { ReactNode } from 'react';

// Native <select> stand-in so the test can switch the dialling country by value.
vi.mock('@/components/ui/select', () => ({
  Select: ({ children, value, onValueChange }: { children: ReactNode; value: string; onValueChange: (v: string) => void }) => (
    <select aria-label="Country code" value={value} onChange={(e) => onValueChange(e.target.value)}>{children}</select>
  ),
  SelectContent: ({ children }: { children: ReactNode }) => <>{children}</>,
  SelectItem: ({ children, value }: { children: ReactNode; value: string }) => <option value={value}>{children}</option>,
  SelectTrigger: () => null,
  SelectValue: () => null,
}));

import { PhoneField } from '@/components/forms/PhoneField';

describe('PhoneField', () => {
  it('labels the tel input and shows the Kenyan number format by default', () => {
    render(<PhoneField id="phone" label="Guardian phone" />);
    const input = screen.getByLabelText('Guardian phone');
    expect(input).toHaveAttribute('type', 'tel');
    expect(input).toHaveAttribute('placeholder', '7XX XXX XXX');
    expect(screen.getByLabelText('Country code')).toHaveValue('KE');
  });

  it('strips non-digits and reports country, number and the full E.164-style value', () => {
    const onValueChange = vi.fn();
    render(<PhoneField id="phone" label="Phone" onValueChange={onValueChange} />);
    fireEvent.change(screen.getByLabelText('Phone'), { target: { value: '712-345 678' } });
    expect(onValueChange).toHaveBeenLastCalledWith({ country: 'KE', number: '712345678', full: '+254712345678' });
    expect(screen.getByLabelText('Phone')).toHaveValue('712345678');
  });

  it('re-prefixes the typed number when the country changes', () => {
    const onValueChange = vi.fn();
    render(<PhoneField id="phone" label="Phone" onValueChange={onValueChange} />);
    fireEvent.change(screen.getByLabelText('Phone'), { target: { value: '8031234567' } });
    fireEvent.change(screen.getByLabelText('Country code'), { target: { value: 'NG' } });
    expect(onValueChange).toHaveBeenLastCalledWith({ country: 'NG', number: '8031234567', full: '+2348031234567' });
    expect(screen.getByLabelText('Phone')).toHaveAttribute('placeholder', 'XXX XXX XXXX');
  });

  it('announces an error as invalid and describes the input with it, hiding the hint', () => {
    render(<PhoneField id="phone" label="Phone" hint="Mobile only" error="Enter a valid number" />);
    const input = screen.getByLabelText('Phone');
    expect(input).toHaveAttribute('aria-invalid', 'true');
    expect(input).toHaveAccessibleDescription('Enter a valid number');
    expect(screen.queryByText('Mobile only')).toBeNull();
  });

  it('describes the input with the hint when there is no error', () => {
    render(<PhoneField id="phone" label="Phone" hint="Mobile only" />);
    const input = screen.getByLabelText('Phone');
    expect(input).toHaveAttribute('aria-invalid', 'false');
    expect(input).toHaveAccessibleDescription('Mobile only');
  });

  it('exposes required to assistive technology, not only as a visual asterisk', () => {
    render(<PhoneField id="phone" label="Phone" required />);
    expect(screen.getByLabelText(/Phone/)).toHaveAttribute('aria-required', 'true');
  });
});
