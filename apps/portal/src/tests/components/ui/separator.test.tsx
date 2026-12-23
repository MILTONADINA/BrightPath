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

import { Separator } from '@/components/ui/separator';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) =>
  render(<QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>);

describe('Separator', () => {
  it('renders as horizontal by default', () => {
    const { container } = wrap(<Separator />);
    const el = container.querySelector('hr, [role="separator"]');
    expect(el).toBeTruthy();
  });

  it('renders horizontal orientation without the vertical divider class', () => {
    const { container } = wrap(<Separator orientation="horizontal" />);
    const el = container.querySelector('hr');
    expect(el).toBeInTheDocument();
    expect(el).not.toHaveClass('MuiDivider-vertical');
  });

  it('renders vertical orientation with the vertical divider class', () => {
    const { container } = wrap(<Separator orientation="vertical" />);
    expect(container.querySelector('.MuiDivider-root')).toHaveClass('MuiDivider-vertical');
  });

  it('sets aria-hidden=true when decorative=true', () => {
    const { container } = wrap(<Separator decorative={true} />);
    const el = container.querySelector('[aria-hidden="true"]');
    expect(el).toBeTruthy();
  });

  it('does not set aria-hidden when decorative is not set', () => {
    const { container } = wrap(<Separator />);
    // Should NOT have aria-hidden
    const el = container.querySelector('[aria-hidden="true"]');
    expect(el).toBeNull();
  });

  it('applies the className to the divider element', () => {
    const { container } = wrap(<Separator className="my-sep" />);
    expect(container.querySelector('hr')).toHaveClass('my-sep');
  });

  it('forwards ref', () => {
    const ref = React.createRef<HTMLHRElement>();
    render(<Separator ref={ref} />);
    expect(ref.current).toBeTruthy();
  });

  it('renders MUI Divider element', () => {
    const { container } = wrap(<Separator />);
    const el = container.querySelector('hr');
    expect(el).toBeTruthy();
  });
});
