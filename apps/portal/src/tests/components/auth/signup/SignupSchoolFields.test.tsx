import { describe, it, expect, vi, beforeEach } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import React from 'react';

// Mock lib imports
vi.mock('@/lib/constants/countryMappings', () => ({
  getCurrencyForCountry: (c: string) => c === 'KE' ? 'KES' : 'USD',
  getTimezoneForCountry: (c: string) => c === 'KE' ? 'Africa/Nairobi' : 'UTC',
  getCountryPreset: (c: string) => c === 'KE' ? { name: 'Kenya' } : null,
}));

// Mock UI components
vi.mock('@/components/ui/input', () => ({
  Input: ({ id, value, onChange, placeholder, ...props }: any) =>
    React.createElement('input', { id, value, onChange, placeholder, ...props }),
}));
vi.mock('@/components/ui/label', () => ({
  Label: ({ children, htmlFor, ...props }: any) =>
    React.createElement('label', { htmlFor, ...props }, children),
}));
vi.mock('@/components/ui/select', () => ({
  Select: ({ children, value, onValueChange }: any) =>
    React.createElement('div', { 'data-testid': 'select', 'data-value': value, onClick: () => onValueChange?.('primary') }, children),
  SelectTrigger: ({ children }: any) =>
    React.createElement('div', { 'data-testid': 'select-trigger' }, children),
  SelectValue: ({ placeholder }: any) =>
    React.createElement('span', null, placeholder),
  SelectContent: ({ children }: any) =>
    React.createElement('div', { 'data-testid': 'select-content' }, children),
  SelectItem: ({ children, value }: any) =>
    React.createElement('div', { 'data-testid': `select-item-${value}` }, children),
}));

// Mock AfricanCountrySelect
vi.mock('@/components/auth/signup/AfricanCountrySelect', () => ({
  AfricanCountrySelect: ({ value, onChange }: any) =>
    React.createElement('button', {
      'data-testid': 'african-country-select',
      'data-value': value,
      onClick: () => onChange('KE'),
    }),
}));

import { SignupSchoolFields } from '@/components/auth/signup/SignupSchoolFields';

const defaultProps = {
  schoolName: '',
  schoolType: '',
  country: '',
  errors: {},
  onSchoolNameChange: vi.fn(),
  onSchoolTypeChange: vi.fn(),
  onCountryChange: vi.fn(),
};

const wrap = (props = {}) =>
  render(React.createElement(SignupSchoolFields, { ...defaultProps, ...props }));

describe('SignupSchoolFields', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('renders without crashing', () => {
    const { container } = wrap();
    expect(container).toBeTruthy();
  });

  it('renders school name label', () => {
    wrap();
    expect(screen.getByText(/school name/i)).toBeInTheDocument();
  });

  it('renders school name input', () => {
    wrap({ schoolName: 'Test School' });
    const input = screen.getByPlaceholderText(/green valley/i);
    expect(input).toBeInTheDocument();
  });

  it('renders school type selector', () => {
    wrap();
    expect(screen.getByText(/school type/i)).toBeInTheDocument();
  });

  it('renders country selector', () => {
    wrap();
    expect(screen.getByTestId('african-country-select')).toBeInTheDocument();
  });

  it('forwards country selection through the supported onChange contract', () => {
    const onCountryChange = vi.fn();
    wrap({ onCountryChange });
    fireEvent.click(screen.getByTestId('african-country-select'));
    expect(onCountryChange).toHaveBeenCalledWith('KE');
  });

  it('renders school name error when present', () => {
    wrap({ errors: { schoolName: 'School name is required' } });
    expect(screen.getByText('School name is required')).toBeInTheDocument();
  });

  it('renders school type error when present', () => {
    wrap({ errors: { schoolType: 'School type is required' } });
    expect(screen.getByText('School type is required')).toBeInTheDocument();
  });

  it('renders country error when present', () => {
    wrap({ errors: { country: 'Country is required' } });
    expect(screen.getByText('Country is required')).toBeInTheDocument();
  });

  it('shows currency and timezone info when country is selected', () => {
    wrap({ country: 'KE' });
    expect(screen.getByText('KES')).toBeInTheDocument();
    expect(screen.getByText('Africa/Nairobi')).toBeInTheDocument();
  });

  it('shows auto-detected country name when country is selected', () => {
    wrap({ country: 'KE' });
    expect(screen.getByText(/Kenya/i)).toBeInTheDocument();
  });

  it('does not show currency info when no country is selected', () => {
    wrap({ country: '' });
    expect(screen.queryByText('KES')).not.toBeInTheDocument();
  });

  it('renders primary select item', () => {
    wrap();
    expect(screen.getByTestId('select-item-primary')).toBeInTheDocument();
  });

  it('renders secondary select item', () => {
    wrap();
    expect(screen.getByTestId('select-item-secondary')).toBeInTheDocument();
  });

  it('displays current school name value', () => {
    wrap({ schoolName: 'Nairobi Academy' });
    const input = screen.getByDisplayValue('Nairobi Academy');
    expect(input).toBeInTheDocument();
  });
});
