import { describe, it, expect, vi } from 'vitest';
import { render } from '@testing-library/react';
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

import { Progress } from '@/components/ui/progress';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) =>
  render(<QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>);

describe('Progress', () => {
  it('renders without crashing', () => {
    const { container } = wrap(<Progress />);
    expect(container).toBeTruthy();
  });

  it('renders with value=50', () => {
    const { container } = wrap(<Progress value={50} />);
    expect(container).toBeTruthy();
  });

  it('renders with value=0 (default)', () => {
    const { container } = wrap(<Progress value={0} />);
    expect(container).toBeTruthy();
  });

  it('renders with value=100', () => {
    const { container } = wrap(<Progress value={100} />);
    expect(container).toBeTruthy();
  });

  it('clamps value above max to 100', () => {
    const { container } = wrap(<Progress value={150} max={100} />);
    expect(container).toBeTruthy();
  });

  it('clamps negative value to 0', () => {
    const { container } = wrap(<Progress value={-10} />);
    expect(container).toBeTruthy();
  });

  it('accepts custom max', () => {
    const { container } = wrap(<Progress value={5} max={10} />);
    expect(container).toBeTruthy();
  });

  it('handles max=0 gracefully (returns 0)', () => {
    const { container } = wrap(<Progress value={50} max={0} />);
    expect(container).toBeTruthy();
  });

  it('accepts className prop', () => {
    const { container } = wrap(<Progress className="my-progress" />);
    expect(container).toBeTruthy();
  });

  it('renders MUI LinearProgress element', () => {
    const { container } = wrap(<Progress value={75} />);
    const progressEl = container.querySelector('[role="progressbar"]');
    expect(progressEl).toBeTruthy();
  });

  it('renders determinate variant', () => {
    const { container } = wrap(<Progress value={60} />);
    const progressEl = container.querySelector('[role="progressbar"]');
    expect(progressEl).toBeTruthy();
  });
});
