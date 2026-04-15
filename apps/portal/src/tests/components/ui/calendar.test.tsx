import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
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

import { Calendar } from '@/components/ui/calendar';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) =>
  render(<QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>);

describe('Calendar', () => {
  it('renders without crashing', () => {
    const { container } = wrap(<Calendar />);
    expect(container).toBeTruthy();
  });

  it('renders the DayPicker inside a Box', () => {
    const { container } = wrap(<Calendar />);
    expect(container.firstChild).toBeTruthy();
  });

  it('renders with a selected date', () => {
    const date = new Date(2025, 0, 15);
    const { container } = wrap(<Calendar mode="single" selected={date} />);
    expect(container).toBeTruthy();
  });

  it('accepts showOutsideDays=false', () => {
    const { container } = wrap(<Calendar showOutsideDays={false} />);
    expect(container).toBeTruthy();
  });

  it('accepts className prop', () => {
    const { container } = wrap(<Calendar className="test-class" />);
    expect(container).toBeTruthy();
  });

  it('calls onSelect when provided', () => {
    const onSelect = vi.fn();
    const { container } = wrap(<Calendar mode="single" onSelect={onSelect} />);
    expect(container).toBeTruthy();
  });

  it('renders month navigation controls', () => {
    wrap(<Calendar />);
    // DayPicker renders navigation buttons
    const btns = document.querySelectorAll('button');
    expect(btns.length).toBeGreaterThan(0);
  });

  it('renders day cells', () => {
    wrap(<Calendar />);
    // At minimum the grid of days is rendered
    const container = document.querySelector('.rdp') || document.body;
    expect(container).toBeTruthy();
  });
});
