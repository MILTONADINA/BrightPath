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

vi.mock('@/components/ui/card', () => ({
  Card: ({ children }: any) => <div data-testid="card">{children}</div>,
  CardContent: ({ children }: any) => <div>{children}</div>,
  CardDescription: ({ children }: any) => <p>{children}</p>,
  CardHeader: ({ children }: any) => <div>{children}</div>,
  CardTitle: ({ children, ...props }: any) => <h3 {...props}>{children}</h3>,
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, onClick, ...props }: any) => <button onClick={onClick} {...props}>{children}</button>,
}));

vi.mock('@mui/icons-material/Description', () => ({ default: () => <svg data-testid="icon-description" /> }));
vi.mock('@mui/icons-material/TrendingUp', () => ({ default: () => <svg data-testid="icon-trending-up" /> }));

import { ReportCards } from '@/components/finance/ReportCards';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('ReportCards', () => {
  it('renders without crashing', () => {
    const { container } = wrap(<ReportCards onGenerateStatements={vi.fn()} onViewAnalysis={vi.fn()} />);
    expect(container).toBeTruthy();
  });

  it('renders two cards', () => {
    wrap(<ReportCards onGenerateStatements={vi.fn()} onViewAnalysis={vi.fn()} />);
    expect(screen.getAllByTestId('card').length).toBe(2);
  });

  it('shows Statements title', () => {
    wrap(<ReportCards onGenerateStatements={vi.fn()} onViewAnalysis={vi.fn()} />);
    expect(screen.getByText('Statements')).toBeTruthy();
  });

  it('shows Collection Analysis title', () => {
    wrap(<ReportCards onGenerateStatements={vi.fn()} onViewAnalysis={vi.fn()} />);
    expect(screen.getByText('Collection Analysis')).toBeTruthy();
  });

  it('shows student account statements description', () => {
    wrap(<ReportCards onGenerateStatements={vi.fn()} onViewAnalysis={vi.fn()} />);
    expect(screen.getByText('Student account statements')).toBeTruthy();
  });

  it('shows aging and efficiency description', () => {
    wrap(<ReportCards onGenerateStatements={vi.fn()} onViewAnalysis={vi.fn()} />);
    expect(screen.getByText('Aging and efficiency metrics')).toBeTruthy();
  });

  it('calls onGenerateStatements when Generate Statements clicked', () => {
    const onGenerateStatements = vi.fn();
    wrap(<ReportCards onGenerateStatements={onGenerateStatements} onViewAnalysis={vi.fn()} />);
    fireEvent.click(screen.getByRole('button', { name: /generate statements/i }));
    expect(onGenerateStatements).toHaveBeenCalled();
  });

  it('calls onViewAnalysis when View Analysis clicked', () => {
    const onViewAnalysis = vi.fn();
    wrap(<ReportCards onGenerateStatements={vi.fn()} onViewAnalysis={onViewAnalysis} />);
    fireEvent.click(screen.getByRole('button', { name: /view analysis/i }));
    expect(onViewAnalysis).toHaveBeenCalled();
  });

  it('renders description icon', () => {
    wrap(<ReportCards onGenerateStatements={vi.fn()} onViewAnalysis={vi.fn()} />);
    expect(screen.getByTestId('icon-description')).toBeTruthy();
  });

  it('renders trending up icon', () => {
    wrap(<ReportCards onGenerateStatements={vi.fn()} onViewAnalysis={vi.fn()} />);
    expect(screen.getByTestId('icon-trending-up')).toBeTruthy();
  });
});
