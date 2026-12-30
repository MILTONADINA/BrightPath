import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useSearchParams: () => [new URLSearchParams(), vi.fn()], useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, roles: [{ role: 'admin' }], hasRole: () => true, isLoading: false, user: { id: 'u1' }, tenantId: 't1', getCurrentTenantId: () => 't1' }) }));

vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

const gen = vi.hoisted(() => ({ single: vi.fn(), bulk: vi.fn() }));
vi.mock('@/hooks/useReportCards', () => ({
  useGenerateReportCard: () => ({ mutate: gen.single, isPending: false }),
  useGenerateBulkReportCards: () => ({ mutate: gen.bulk, isPending: false }),
}));

vi.mock('@/components/shared/PageHeader', () => ({
  PageHeader: ({ children, ...props }: any) => <div data-testid="pageheader" {...props}>{children}</div>
}));

vi.mock('@/components/ui/card', () => ({
  Card: ({ children, ...props }: any) => <div data-testid="card" {...props}>{children}</div>,
  CardContent: ({ children, ...props }: any) => <div data-testid="cardcontent" {...props}>{children}</div>,
  CardHeader: ({ children, ...props }: any) => <div data-testid="cardheader" {...props}>{children}</div>,
  CardTitle: ({ children, ...props }: any) => <div data-testid="cardtitle" {...props}>{children}</div>,
  CardDescription: ({ children, ...props }: any) => <div data-testid="carddescription" {...props}>{children}</div>
}));

vi.mock('@/components/ui/tabs', () => ({
  Tabs: ({ children, ...props }: any) => <div data-testid="tabs" {...props}>{children}</div>,
  TabsContent: ({ children, ...props }: any) => <div data-testid="tabscontent" {...props}>{children}</div>,
  TabsList: ({ children, ...props }: any) => <div data-testid="tabslist" {...props}>{children}</div>,
  TabsTrigger: ({ children, ...props }: any) => <div data-testid="tabstrigger" {...props}>{children}</div>
}));

import ReportCardsGenerator from '@/pages/grades/ReportCardsGenerator';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('ReportCardsGenerator', () => {
  it('enables single generation only with student and term IDs and sends exactly those IDs', () => {
    gen.single.mockClear();
    wrap(<ReportCardsGenerator />);
    expect(screen.getByText('Ready')).toBeInTheDocument();
    const button = screen.getByRole('button', { name: /Generate & Download/ });
    expect(button).toBeDisabled();
    fireEvent.change(screen.getByPlaceholderText('Enter student ID...'), { target: { value: 'stu-7' } });
    expect(button).toBeDisabled();
    fireEvent.change(screen.getAllByPlaceholderText('Enter term ID...')[0], { target: { value: 'term-2' } });
    expect(button).toBeEnabled();
    fireEvent.click(button);
    expect(gen.single).toHaveBeenCalledExactlyOnceWith({ studentId: 'stu-7', termId: 'term-2' });
    expect(gen.bulk).not.toHaveBeenCalled();
  });

  it('sends the class and bulk term IDs to bulk generation', () => {
    gen.bulk.mockClear();
    wrap(<ReportCardsGenerator />);
    const button = screen.getByRole('button', { name: /Generate All Report Cards/ });
    expect(button).toBeDisabled();
    fireEvent.change(screen.getByPlaceholderText('Enter class ID...'), { target: { value: 'class-4B' } });
    fireEvent.change(screen.getAllByPlaceholderText('Enter term ID...')[1], { target: { value: 'term-3' } });
    fireEvent.click(button);
    expect(gen.bulk).toHaveBeenCalledExactlyOnceWith({ classId: 'class-4B', termId: 'term-3' });
  });
});
