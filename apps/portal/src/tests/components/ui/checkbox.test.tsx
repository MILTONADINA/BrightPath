import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}) };
});

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1' }, roles: [], hasRole: () => false, isLoading: false }),
}));

vi.mock('@/lib/production-logger', () => ({
  prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() },
}));

vi.mock('sonner', () => ({ toast: { error: vi.fn(), success: vi.fn(), info: vi.fn() } }));

import { Checkbox } from '@/components/ui/checkbox';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) =>
  render(<QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>);

describe('Checkbox', () => {
  it('renders as checked when checked=true', () => {
    wrap(<Checkbox checked={true} />);
    const checkbox = document.querySelector('input[type="checkbox"]');
    expect(checkbox).toBeTruthy();
    expect((checkbox as HTMLInputElement).checked).toBe(true);
  });

  it('renders as unchecked when checked=false', () => {
    wrap(<Checkbox checked={false} />);
    const checkbox = document.querySelector('input[type="checkbox"]');
    expect((checkbox as HTMLInputElement).checked).toBe(false);
  });

  it('calls onCheckedChange when clicked', () => {
    const onCheckedChange = vi.fn();
    wrap(<Checkbox checked={false} onCheckedChange={onCheckedChange} />);
    const checkbox = document.querySelector('input[type="checkbox"]') as HTMLInputElement;
    fireEvent.click(checkbox);
    expect(onCheckedChange).toHaveBeenCalledWith(true);
  });

  it('renders with label when label prop provided', () => {
    wrap(<Checkbox label="Accept terms" />);
    expect(screen.getByText('Accept terms')).toBeTruthy();
  });

  it('renders without FormControlLabel when no label', () => {
    const { container } = wrap(<Checkbox />);
    const label = container.querySelector('.MuiFormControlLabel-root');
    expect(label).toBeNull();
  });

  it('is disabled when disabled prop is true', () => {
    wrap(<Checkbox disabled />);
    const checkbox = document.querySelector('input[type="checkbox"]') as HTMLInputElement;
    expect(checkbox.disabled).toBe(true);
  });

  it('applies className to the checkbox root that wraps the input', () => {
    wrap(<Checkbox className="my-checkbox" />);
    const root = document.querySelector('.my-checkbox');
    expect(root).not.toBeNull();
    expect(root).toContainElement(screen.getByRole('checkbox'));
  });

  it('accepts id prop', () => {
    wrap(<Checkbox id="terms-cb" />);
    const checkbox = document.querySelector('#terms-cb');
    expect(checkbox).toBeTruthy();
  });

  it('renders with React node label', () => {
    wrap(<Checkbox label={<span data-testid="custom-label">Custom</span>} />);
    expect(screen.getByTestId('custom-label')).toBeTruthy();
  });
});
