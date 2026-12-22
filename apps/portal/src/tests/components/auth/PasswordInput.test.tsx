import { describe, it, expect, vi } from 'vitest';
import { render, fireEvent } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

import { PasswordInput } from '@/components/auth/PasswordInput';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('PasswordInput', () => {
  it('masks the value in a field labelled Password and toggles to Hide password when revealed', () => {
    const { getByLabelText, getByRole } = wrap(
      <PasswordInput id="test-pw" value="s3cret-value" onChange={vi.fn()} />
    );
    const input = getByLabelText('Password');
    expect(input).toHaveAttribute('id', 'test-pw');
    expect(input).toHaveAttribute('type', 'password');
    expect(input).toHaveValue('s3cret-value');
    fireEvent.click(getByRole('button', { name: 'Show password' }));
    expect(input).toHaveAttribute('type', 'text');
    expect(getByRole('button', { name: 'Hide password' })).toBeInTheDocument();
  });

  it('renders a password input field', () => {
    const { container } = wrap(
      <PasswordInput id="test-pw" value="" onChange={vi.fn()} />
    );
    const input = container.querySelector('input');
    expect(input).toBeTruthy();
  });

  it('renders with default label "Password"', () => {
    const { getAllByText } = wrap(
      <PasswordInput id="test-pw" value="" onChange={vi.fn()} />
    );
    // MUI TextField renders the label in multiple places (floating + notchedOutline)
    expect(getAllByText('Password').length).toBeGreaterThanOrEqual(1);
  });

  it('renders with a custom label', () => {
    const { getAllByText } = wrap(
      <PasswordInput id="test-pw" value="" onChange={vi.fn()} label="Confirm Password" />
    );
    expect(getAllByText('Confirm Password').length).toBeGreaterThanOrEqual(1);
  });

  it('renders the toggle visibility button', () => {
    const { container } = wrap(
      <PasswordInput id="test-pw" value="" onChange={vi.fn()} />
    );
    const btn = container.querySelector('button[aria-label="Show password"]') ||
                container.querySelector('button[aria-label]');
    expect(btn).toBeTruthy();
  });

  it('shows helper text when provided', () => {
    const { getByText } = wrap(
      <PasswordInput id="test-pw" value="" onChange={vi.fn()} helperText="Must be 12+ chars" />
    );
    expect(getByText('Must be 12+ chars')).toBeTruthy();
  });

  it('shows password strength hints when focused and showStrength is true', () => {
    const { container, getByText } = wrap(
      <PasswordInput id="test-pw" value="Test" onChange={vi.fn()} showStrength={true} />
    );
    const input = container.querySelector('input');
    if (input) {
      fireEvent.focus(input);
    }
    // After focus with a non-empty value, strength hints should appear
    expect(getByText(/At least 12 characters/)).toBeTruthy();
  });

  it('shows strength hints when value is non-empty (even without focus)', () => {
    const { getByText } = wrap(
      <PasswordInput id="test-pw" value="somevalue123" onChange={vi.fn()} showStrength={true} />
    );
    expect(getByText(/At least 12 characters/)).toBeTruthy();
  });

  it('does not show strength hints when showStrength is false', () => {
    const { queryByText } = wrap(
      <PasswordInput id="test-pw" value="somevalue123" onChange={vi.fn()} showStrength={false} />
    );
    expect(queryByText(/At least 12 characters/)).toBeNull();
  });

  it('shows passwords match indicator when showMatchIndicator is true and value matches matchValue', () => {
    const { getByText } = wrap(
      <PasswordInput
        id="test-pw"
        value="Secret@123!"
        onChange={vi.fn()}
        showMatchIndicator={true}
        matchValue="Secret@123!"
      />
    );
    expect(getByText('Passwords match')).toBeTruthy();
  });

  it('shows passwords do not match when values differ', () => {
    const { getByText } = wrap(
      <PasswordInput
        id="test-pw"
        value="Secret@123!"
        onChange={vi.fn()}
        showMatchIndicator={true}
        matchValue="different"
      />
    );
    expect(getByText('Passwords do not match')).toBeTruthy();
  });

  it('calls onChange when input value changes', () => {
    const onChange = vi.fn();
    const { container } = wrap(
      <PasswordInput id="test-pw" value="" onChange={onChange} />
    );
    const input = container.querySelector('input');
    if (input) {
      fireEvent.change(input, { target: { value: 'newpassword' } });
    }
    expect(onChange).toHaveBeenCalledWith('newpassword');
  });

  it('defaults to autocomplete="new-password" (set, reset and change fields)', () => {
    const { container } = wrap(
      <PasswordInput id="test-pw" value="" onChange={vi.fn()} />
    );
    expect(container.querySelector('input')?.getAttribute('autocomplete')).toBe('new-password');
  });

  it('renders autocomplete="new-password" when that mode is explicit', () => {
    const { container } = wrap(
      <PasswordInput id="test-pw" value="" onChange={vi.fn()} autoCompleteMode="new-password" />
    );
    expect(container.querySelector('input')?.getAttribute('autocomplete')).toBe('new-password');
  });

  it('renders autocomplete="current-password" in the sign-in mode', () => {
    const { container } = wrap(
      <PasswordInput id="test-pw" value="" onChange={vi.fn()} autoCompleteMode="current-password" />
    );
    expect(container.querySelector('input')?.getAttribute('autocomplete')).toBe('current-password');
  });

  it('keeps the mode when the visibility toggle reveals the password', () => {
    const { container } = wrap(
      <PasswordInput id="test-pw" value="" onChange={vi.fn()} autoCompleteMode="current-password" />
    );
    const toggle = container.querySelector('button[aria-label="Show password"]');
    expect(toggle).toBeTruthy();
    if (toggle) fireEvent.click(toggle);
    const input = container.querySelector('input');
    expect(input?.getAttribute('type')).toBe('text');
    expect(input?.getAttribute('autocomplete')).toBe('current-password');
  });
});
