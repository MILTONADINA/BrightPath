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

import { ScrollArea, ScrollBar } from '@/components/ui/scroll-area';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) =>
  render(<QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>);

describe('ScrollArea', () => {
  it('renders without crashing', () => {
    const { container } = wrap(<ScrollArea><div>Content</div></ScrollArea>);
    expect(container).toBeTruthy();
  });

  it('renders children', () => {
    wrap(<ScrollArea><span data-testid="scroll-child">Scrollable</span></ScrollArea>);
    expect(screen.getByTestId('scroll-child')).toBeTruthy();
  });

  it('accepts className prop', () => {
    const { container } = wrap(<ScrollArea className="my-scroll"><div>x</div></ScrollArea>);
    expect(container).toBeTruthy();
  });

  it('accepts sx prop for styling', () => {
    const { container } = wrap(
      <ScrollArea sx={{ maxHeight: 200 }}>
        <div>Scrollable content</div>
      </ScrollArea>
    );
    expect(container).toBeTruthy();
  });

  it('renders with no children', () => {
    const { container } = wrap(<ScrollArea />);
    expect(container).toBeTruthy();
  });

  it('forwards ref', () => {
    const ref = React.createRef<HTMLDivElement>();
    render(<ScrollArea ref={ref}><div>content</div></ScrollArea>);
    expect(ref.current).toBeTruthy();
  });

  it('renders multiple children', () => {
    wrap(
      <ScrollArea>
        <div data-testid="c1">A</div>
        <div data-testid="c2">B</div>
      </ScrollArea>
    );
    expect(screen.getByTestId('c1')).toBeTruthy();
    expect(screen.getByTestId('c2')).toBeTruthy();
  });
});

describe('ScrollBar', () => {
  it('renders null (native scrollbar shim)', () => {
    const { container } = wrap(<ScrollBar />);
    expect(container.innerHTML).toBe('');
  });

  it('accepts orientation prop without crashing', () => {
    const { container } = wrap(<ScrollBar orientation="horizontal" />);
    expect(container.innerHTML).toBe('');
  });

  it('accepts vertical orientation', () => {
    const { container } = wrap(<ScrollBar orientation="vertical" />);
    expect(container.innerHTML).toBe('');
  });
});
