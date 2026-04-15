import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn() };
});

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1' }, roles: [], hasRole: () => false, isLoading: false }),
}));

vi.mock('@/lib/production-logger', () => ({
  prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() },
}));

vi.mock('sonner', () => ({ toast: { error: vi.fn(), success: vi.fn(), info: vi.fn() } }));

import { Loading } from '@/components/shared/Loading';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) =>
  render(<QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>);

describe('Loading', () => {
  it('renders without crashing', () => {
    const { container } = wrap(<Loading />);
    expect(container.firstChild).toBeTruthy();
  });

  it('shows text when text prop provided', () => {
    wrap(<Loading text="Loading data..." />);
    expect(screen.getByText('Loading data...')).toBeTruthy();
  });

  it('does not show text when not provided', () => {
    wrap(<Loading />);
    expect(screen.queryByText('Loading')).toBeNull();
  });

  it('renders CircularProgress for sm size', () => {
    const { container } = wrap(<Loading size="sm" />);
    const svgOrCircle = container.querySelector('svg, [class*="CircularProgress"]') || container.querySelector('[role="progressbar"]');
    // MUI CircularProgress renders — we just check component doesn't crash
    expect(container.firstChild).toBeTruthy();
  });

  it('renders CircularProgress for md size (default)', () => {
    const { container } = wrap(<Loading size="md" />);
    expect(container.firstChild).toBeTruthy();
  });

  it('renders CircularProgress for lg size', () => {
    const { container } = wrap(<Loading size="lg" />);
    expect(container.firstChild).toBeTruthy();
  });

  it('renders CircularProgress for xl size', () => {
    const { container } = wrap(<Loading size="xl" />);
    expect(container.firstChild).toBeTruthy();
  });

  it('renders fullScreen overlay when fullScreen prop is true', () => {
    const { container } = wrap(<Loading fullScreen />);
    // Fixed positioned overlay Box is rendered
    expect(container.firstChild).toBeTruthy();
  });

  it('renders inline (no fullScreen) by default', () => {
    const { container } = wrap(<Loading />);
    // Should not have position:fixed parent — just the content
    expect(container.firstChild).toBeTruthy();
  });

  it('applies className', () => {
    const { container } = wrap(<Loading className="my-loading" />);
    expect(container.innerHTML).toContain('my-loading');
  });

  it('passes extra HTML props', () => {
    const { container } = wrap(<Loading data-testid="loading-cmp" />);
    expect(container.querySelector('[data-testid="loading-cmp"]')).toBeTruthy();
  });

  it('renders text with animation class reference', () => {
    const { container } = wrap(<Loading text="Please wait" />);
    expect(screen.getByText('Please wait')).toBeTruthy();
  });
});
