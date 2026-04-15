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

import { Switch } from '@/components/ui/switch';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) =>
  render(<QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>);

describe('Switch', () => {
  it('renders without crashing', () => {
    const { container } = wrap(<Switch />);
    expect(container).toBeTruthy();
  });

  it('renders as checked when checked=true', () => {
    const { container } = wrap(<Switch checked={true} />);
    const input = container.querySelector('input[type="checkbox"]') as HTMLInputElement;
    expect(input.checked).toBe(true);
  });

  it('renders as unchecked when checked=false', () => {
    const { container } = wrap(<Switch checked={false} />);
    const input = container.querySelector('input[type="checkbox"]') as HTMLInputElement;
    expect(input.checked).toBe(false);
  });

  it('calls onCheckedChange when toggled', () => {
    const onCheckedChange = vi.fn();
    const { container } = wrap(<Switch checked={false} onCheckedChange={onCheckedChange} />);
    const input = container.querySelector('input[type="checkbox"]') as HTMLInputElement;
    fireEvent.click(input);
    expect(onCheckedChange).toHaveBeenCalledWith(true);
  });

  it('renders with label text', () => {
    wrap(<Switch label="Enable notifications" />);
    expect(screen.getByText('Enable notifications')).toBeTruthy();
  });

  it('renders without FormControlLabel when no label', () => {
    const { container } = wrap(<Switch />);
    const label = container.querySelector('.MuiFormControlLabel-root');
    expect(label).toBeNull();
  });

  it('is disabled when disabled=true', () => {
    const { container } = wrap(<Switch disabled={true} />);
    const input = container.querySelector('input[type="checkbox"]') as HTMLInputElement;
    expect(input.disabled).toBe(true);
  });

  it('accepts className prop', () => {
    const { container } = wrap(<Switch className="my-switch" />);
    expect(container).toBeTruthy();
  });

  it('accepts id prop', () => {
    const { container } = wrap(<Switch id="my-switch" />);
    // MUI switch uses the id on the root element or input
    expect(container).toBeTruthy();
  });

  it('renders with React node label', () => {
    wrap(<Switch label={<span data-testid="switch-label">Custom Label</span>} />);
    expect(screen.getByTestId('switch-label')).toBeTruthy();
  });
});
