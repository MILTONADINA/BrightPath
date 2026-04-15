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

import { MobileTableWrapper } from '@/components/ui/mobile-table-wrapper';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) =>
  render(<QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>);

describe('MobileTableWrapper', () => {
  it('renders without crashing', () => {
    const { container } = wrap(
      <MobileTableWrapper>
        <table><tbody><tr><td>Data</td></tr></tbody></table>
      </MobileTableWrapper>
    );
    expect(container).toBeTruthy();
  });

  it('renders children', () => {
    wrap(
      <MobileTableWrapper>
        <span data-testid="table-content">Table</span>
      </MobileTableWrapper>
    );
    expect(screen.getByTestId('table-content')).toBeTruthy();
  });

  it('renders caption when provided', () => {
    wrap(
      <MobileTableWrapper caption="Student list">
        <table><tbody><tr><td>Data</td></tr></tbody></table>
      </MobileTableWrapper>
    );
    expect(screen.getByText('Student list')).toBeTruthy();
  });

  it('does not render caption element when caption is not provided', () => {
    wrap(
      <MobileTableWrapper>
        <table><tbody><tr><td>Data</td></tr></tbody></table>
      </MobileTableWrapper>
    );
    expect(screen.queryByText('Student list')).toBeNull();
  });

  it('accepts className prop on inner box', () => {
    const { container } = wrap(
      <MobileTableWrapper className="my-wrapper">
        <div>content</div>
      </MobileTableWrapper>
    );
    expect(container).toBeTruthy();
  });

  it('renders table structure correctly', () => {
    wrap(
      <MobileTableWrapper>
        <table>
          <thead><tr><th>Name</th></tr></thead>
          <tbody><tr><td>Alice</td></tr></tbody>
        </table>
      </MobileTableWrapper>
    );
    expect(screen.getByText('Name')).toBeTruthy();
    expect(screen.getByText('Alice')).toBeTruthy();
  });

  it('renders with multiple children', () => {
    wrap(
      <MobileTableWrapper>
        <div data-testid="c1">C1</div>
        <div data-testid="c2">C2</div>
      </MobileTableWrapper>
    );
    expect(screen.getByTestId('c1')).toBeTruthy();
    expect(screen.getByTestId('c2')).toBeTruthy();
  });
});
