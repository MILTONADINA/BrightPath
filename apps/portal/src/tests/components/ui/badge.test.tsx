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
  useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1' }, roles: [], isLoading: false }),
}));

vi.mock('@/lib/production-logger', () => ({
  prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() },
}));

vi.mock('sonner', () => ({ toast: { error: vi.fn(), success: vi.fn(), info: vi.fn() } }));

import { Badge } from '@/components/ui/badge';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) =>
  render(<QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>);

describe('Badge', () => {
  it('renders without crashing', () => {
    wrap(<Badge>Active</Badge>);
    expect(screen.getByText('Active')).toBeTruthy();
  });

  it('renders with default variant', () => {
    const { container } = wrap(<Badge variant="default">Default</Badge>);
    expect(container.querySelector('.MuiChip-colorPrimary')).toBeTruthy();
  });

  it('renders with secondary variant', () => {
    const { container } = wrap(<Badge variant="secondary">Secondary</Badge>);
    expect(container.querySelector('.MuiChip-colorSecondary')).toBeTruthy();
  });

  it('renders with destructive variant', () => {
    const { container } = wrap(<Badge variant="destructive">Error</Badge>);
    expect(container.querySelector('.MuiChip-colorError')).toBeTruthy();
  });

  it('renders with outline variant', () => {
    const { container } = wrap(<Badge variant="outline">Outline</Badge>);
    expect(container.querySelector('.MuiChip-outlined')).toBeTruthy();
  });

  it('renders with success variant', () => {
    const { container } = wrap(<Badge variant="success">Success</Badge>);
    expect(container.querySelector('.MuiChip-colorSuccess')).toBeTruthy();
  });

  it('renders with warning variant', () => {
    const { container } = wrap(<Badge variant="warning">Warning</Badge>);
    expect(container.querySelector('.MuiChip-colorWarning')).toBeTruthy();
  });

  it('renders children text content', () => {
    wrap(<Badge>New Feature</Badge>);
    expect(screen.getByText('New Feature')).toBeTruthy();
  });

  it('renders as small chip', () => {
    const { container } = wrap(<Badge>Small</Badge>);
    expect(container.querySelector('.MuiChip-sizeSmall')).toBeTruthy();
  });

  it('applies className', () => {
    const { container } = wrap(<Badge className="my-badge">Tagged</Badge>);
    expect(container.querySelector('.my-badge')).toBeTruthy();
  });

  it('has displayName', () => {
    expect(Badge.displayName).toBe('Badge');
  });

  it('renders with numeric children', () => {
    wrap(<Badge>{42}</Badge>);
    expect(screen.getByText('42')).toBeTruthy();
  });

  it('renders without variant (uses default)', () => {
    const { container } = wrap(<Badge>No variant</Badge>);
    expect(container.querySelector('.MuiChip-root')).toBeTruthy();
  });

  it('handles onClick via the chip', () => {
    const onClick = vi.fn();
    wrap(<Badge onClick={onClick}>Clickable</Badge>);
    fireEvent.click(screen.getByText('Clickable'));
    expect(onClick).toHaveBeenCalled();
  });
});
