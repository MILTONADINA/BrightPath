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
  it('lays its children out in a CSS grid with a single column when cols=1', () => {
    wrap(
      <MobileFormGrid cols={1} data-testid="grid">
        <div>Single column</div>
      </MobileFormGrid>
    );
    const grid = screen.getByTestId('grid');
    expect(grid).toHaveTextContent('Single column');
    expect(getComputedStyle(grid).display).toBe('grid');
    expect(getComputedStyle(grid).gridTemplateColumns).toBe('1fr');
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

  it.each([
    [undefined, '1fr 1fr'],
    [3 as const, '1fr 1fr 1fr'],
    [4 as const, '1fr 1fr 1fr 1fr'],
  ])('cols=%s stacks to one column on phones and widens to %s on large screens', (cols, wide) => {
    wrap(
      <MobileFormGrid cols={cols} data-testid="grid">
        <div>A</div>
      </MobileFormGrid>
    );
    const css = Array.from(document.styleSheets)
      .flatMap((sheet) => Array.from(sheet.cssRules))
      .map((rule) => rule.cssText)
      .join('\n');
    const grid = screen.getByTestId('grid');
    expect(getComputedStyle(grid).display).toBe('grid');
    expect(css).toContain('grid-template-columns: 1fr;');
    expect(css).toContain(`grid-template-columns: ${wide};`);
  });

  it('applies the className prop to the grid element', () => {
    wrap(
      <MobileFormGrid className="my-grid" data-testid="grid">
        <div>content</div>
      </MobileFormGrid>
    );
    expect(screen.getByTestId('grid')).toHaveClass('my-grid');
  });

  it('passes extra HTML attributes', () => {
    wrap(
      <MobileFormGrid data-testid="grid-wrapper">
        <div>content</div>
      </MobileFormGrid>
    );
    expect(screen.getByTestId('grid-wrapper')).toBeTruthy();
  });
});
