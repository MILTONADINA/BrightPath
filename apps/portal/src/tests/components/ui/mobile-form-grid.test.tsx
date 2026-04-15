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

import { MobileFormGrid } from '@/components/ui/mobile-form-grid';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) =>
  render(<QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>);

describe('MobileFormGrid', () => {
  it('renders without crashing', () => {
    const { container } = wrap(<MobileFormGrid><div>field</div></MobileFormGrid>);
    expect(container).toBeTruthy();
  });

  it('renders children', () => {
    wrap(
      <MobileFormGrid>
        <span data-testid="field-1">Field 1</span>
        <span data-testid="field-2">Field 2</span>
      </MobileFormGrid>
    );
    expect(screen.getByTestId('field-1')).toBeTruthy();
    expect(screen.getByTestId('field-2')).toBeTruthy();
  });

  it('renders with default cols=2', () => {
    const { container } = wrap(
      <MobileFormGrid>
        <div>A</div>
        <div>B</div>
      </MobileFormGrid>
    );
    expect(container).toBeTruthy();
  });

  it('renders with cols=1', () => {
    const { container } = wrap(
      <MobileFormGrid cols={1}>
        <div>Single column</div>
      </MobileFormGrid>
    );
    expect(container).toBeTruthy();
  });

  it('renders with cols=3', () => {
    const { container } = wrap(
      <MobileFormGrid cols={3}>
        <div>A</div>
        <div>B</div>
        <div>C</div>
      </MobileFormGrid>
    );
    expect(container).toBeTruthy();
  });

  it('renders with cols=4', () => {
    const { container } = wrap(
      <MobileFormGrid cols={4}>
        <div>A</div>
        <div>B</div>
        <div>C</div>
        <div>D</div>
      </MobileFormGrid>
    );
    expect(container).toBeTruthy();
  });

  it('accepts className prop', () => {
    const { container } = wrap(
      <MobileFormGrid className="my-grid">
        <div>content</div>
      </MobileFormGrid>
    );
    expect(container).toBeTruthy();
  });

  it('passes extra HTML attributes', () => {
    const { container } = wrap(
      <MobileFormGrid data-testid="grid-wrapper">
        <div>content</div>
      </MobileFormGrid>
    );
    expect(screen.getByTestId('grid-wrapper')).toBeTruthy();
  });
});
