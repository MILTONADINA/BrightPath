import { describe, it, expect, vi } from 'vitest';
import { render, fireEvent, screen } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useSearchParams: () => [new URLSearchParams(), vi.fn()], useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, roles: [{ role: 'admin' }], hasRole: () => true, isLoading: false, user: { id: 'u1' }, tenantId: 't1', getCurrentTenantId: () => 't1' }) }));

vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

const cards = vi.hoisted(() => ({
  single: { mutate: vi.fn(), isPending: false },
  bulk: { mutate: vi.fn(), isPending: false },
}));
vi.mock('@/hooks/useReportCards', () => ({
  useGenerateReportCard: () => cards.single,
  useGenerateBulkReportCards: () => cards.bulk,
}));

vi.mock('@/components/shared/PageHeader', () => ({
  PageHeader: ({ children, ...props }: any) => <div data-testid="pageheader" {...props}>{children}</div>
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, onClick, disabled }: { children: React.ReactNode; onClick?: () => void; disabled?: boolean }) => (
    <button data-testid="button" onClick={onClick} disabled={disabled}>{children}</button>
  )
}));

vi.mock('@/components/ui/card', () => ({
  Card: ({ children, ...props }: any) => <div data-testid="card" {...props}>{children}</div>,
  CardContent: ({ children, ...props }: any) => <div data-testid="cardcontent" {...props}>{children}</div>,
  CardHeader: ({ children, ...props }: any) => <div data-testid="cardheader" {...props}>{children}</div>,
  CardTitle: ({ children, ...props }: any) => <div data-testid="cardtitle" {...props}>{children}</div>,
  CardDescription: ({ children, ...props }: any) => <div data-testid="carddescription" {...props}>{children}</div>
}));

vi.mock('@/components/ui/input', () => ({
  Input: ({ value, onChange, placeholder }: React.InputHTMLAttributes<HTMLInputElement>) => (
    <input data-testid="input" value={value} onChange={onChange} placeholder={placeholder} />
  )
}));

vi.mock('@/components/ui/label', () => ({
  Label: ({ children, ...props }: any) => <div data-testid="label" {...props}>{children}</div>
}));

vi.mock('@/components/ui/tabs', () => ({
  Tabs: ({ children, ...props }: any) => <div data-testid="tabs" {...props}>{children}</div>,
  TabsContent: ({ children, ...props }: any) => <div data-testid="tabscontent" {...props}>{children}</div>,
  TabsList: ({ children, ...props }: any) => <div data-testid="tabslist" {...props}>{children}</div>,
  TabsTrigger: ({ children, ...props }: any) => <div data-testid="tabstrigger" {...props}>{children}</div>
}));

import ReportCardGenerator from '@/pages/grades/ReportCardGenerator';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('ReportCardGenerator', () => {
  it('labels generated cards as unofficial and keeps both generate buttons disabled until filled', () => {
    wrap(<ReportCardGenerator />);
    expect(screen.getByTestId('pageheader').getAttribute('title')).toBe('Report Card Generator');
    expect(screen.getByTestId('report-card-preview-labels')).toBeTruthy();
    expect(screen.getByRole('button', { name: /generate & download/i })).toBeDisabled();
    expect(screen.getByRole('button', { name: /generate all/i })).toBeDisabled();
  });

  it('generates a single report card for the typed student and term', () => {
    cards.single.mutate.mockClear();
    wrap(<ReportCardGenerator />);
    fireEvent.change(screen.getByPlaceholderText('Enter student ID...'), { target: { value: 'stu-1' } });
    fireEvent.change(screen.getAllByPlaceholderText('Enter term ID...')[0], { target: { value: 'term-2' } });
    fireEvent.click(screen.getByRole('button', { name: /generate & download/i }));
    expect(cards.single.mutate).toHaveBeenCalledWith({ studentId: 'stu-1', termId: 'term-2' });
  });

  it('generates bulk report cards for the typed class and term', () => {
    cards.bulk.mutate.mockClear();
    cards.single.mutate.mockClear();
    wrap(<ReportCardGenerator />);
    fireEvent.change(screen.getByPlaceholderText('Enter class ID...'), { target: { value: 'cls-9' } });
    fireEvent.change(screen.getAllByPlaceholderText('Enter term ID...')[1], { target: { value: 'term-3' } });
    fireEvent.click(screen.getByRole('button', { name: /generate all/i }));
    expect(cards.bulk.mutate).toHaveBeenCalledWith({ classId: 'cls-9', termId: 'term-3' });
    expect(cards.single.mutate).not.toHaveBeenCalled();
  });
});
