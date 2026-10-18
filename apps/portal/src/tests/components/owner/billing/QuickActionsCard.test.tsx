import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, roles: [{ role: 'owner' }], hasRole: () => true, isLoading: false }),
}));

vi.mock('@/lib/production-logger', () => ({
  prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() },
}));

vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn(), info: vi.fn() } }));

vi.mock('lucide-react', async (importOriginal) => {
  const mod = await importOriginal() as Record<string, unknown>;
  const mocked: Record<string, unknown> = {};
  for (const [key, val] of Object.entries(mod)) {
    mocked[key] = typeof val === 'function' && /^[A-Z]/.test(key)
      ? (props: any) => <svg data-testid={`icon-${key}`} {...props} />
      : val;
  }
  return mocked;
});

vi.mock('@/components/ui/card', () => ({
  Card: ({ children, ...p }: any) => <div data-testid="card" {...p}>{children}</div>,
  CardContent: ({ children, ...p }: any) => <div data-testid="card-content" {...p}>{children}</div>,
  CardHeader: ({ children, ...p }: any) => <div data-testid="card-header" {...p}>{children}</div>,
  CardTitle: ({ children, ...p }: any) => <div data-testid="card-title" {...p}>{children}</div>,
  CardDescription: ({ children, ...p }: any) => <div data-testid="card-description" {...p}>{children}</div>,
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, onClick, ...p }: any) => <button data-testid="button" onClick={onClick} {...p}>{children}</button>,
}));

import { QuickActionsCard } from '@/components/owner/billing/QuickActionsCard';

const makeQC = () => new QueryClient({ defaultOptions: { queries: { retry: false } } });

const wrap = (ui: React.ReactElement) => (
  <QueryClientProvider client={makeQC()}>
    <MemoryRouter>{ui}</MemoryRouter>
  </QueryClientProvider>
);

describe('QuickActionsCard', () => {
  it('renders without crashing', () => {
    render(wrap(<QuickActionsCard />));
    expect(screen.getByTestId('card')).toBeTruthy();
  });

  it('shows Quick Actions title', () => {
    render(wrap(<QuickActionsCard />));
    expect(screen.getByText('Quick Actions')).toBeTruthy();
  });

  it('shows billing tasks description', () => {
    render(wrap(<QuickActionsCard />));
    expect(screen.getByText(/Common billing tasks/i)).toBeTruthy();
  });

  it('renders Generate Invoice action', () => {
    render(wrap(<QuickActionsCard />));
    expect(screen.getByText('Generate Invoice')).toBeTruthy();
  });

  it('renders Record Payment action', () => {
    render(wrap(<QuickActionsCard />));
    expect(screen.getByText('Record Payment')).toBeTruthy();
  });

  it('renders Send Reminders action', () => {
    render(wrap(<QuickActionsCard />));
    expect(screen.getByText('Send Reminders')).toBeTruthy();
  });

  it('renders View Overdue action', () => {
    render(wrap(<QuickActionsCard />));
    expect(screen.getByText('View Overdue')).toBeTruthy();
  });

  it('renders Manage Subscriptions action', () => {
    render(wrap(<QuickActionsCard />));
    expect(screen.getByText('Manage Subscriptions')).toBeTruthy();
  });

  it('renders Export Data action', () => {
    render(wrap(<QuickActionsCard />));
    expect(screen.getByText('Export Data')).toBeTruthy();
  });

  it('calls onGenerateInvoice when clicked', () => {
    const handler = vi.fn();
    render(wrap(<QuickActionsCard onGenerateInvoice={handler} />));
    const btns = screen.getAllByTestId('button');
    fireEvent.click(btns[0]);
    expect(handler).toHaveBeenCalledTimes(1);
  });

  it('calls onRecordPayment when clicked', () => {
    const handler = vi.fn();
    render(wrap(<QuickActionsCard onRecordPayment={handler} />));
    const btns = screen.getAllByTestId('button');
    fireEvent.click(btns[1]);
    expect(handler).toHaveBeenCalledTimes(1);
  });

  it('calls onSendReminders when clicked', () => {
    const handler = vi.fn();
    render(wrap(<QuickActionsCard onSendReminders={handler} />));
    const btns = screen.getAllByTestId('button');
    fireEvent.click(btns[2]);
    expect(handler).toHaveBeenCalledTimes(1);
  });

  it('calls onViewOverdue when clicked', () => {
    const handler = vi.fn();
    render(wrap(<QuickActionsCard onViewOverdue={handler} />));
    const btns = screen.getAllByTestId('button');
    fireEvent.click(btns[3]);
    expect(handler).toHaveBeenCalledTimes(1);
  });

  it('calls onManageSubscriptions when clicked', () => {
    const handler = vi.fn();
    render(wrap(<QuickActionsCard onManageSubscriptions={handler} />));
    const btns = screen.getAllByTestId('button');
    fireEvent.click(btns[4]);
    expect(handler).toHaveBeenCalledTimes(1);
  });

  it('calls onExportData when clicked', () => {
    const handler = vi.fn();
    render(wrap(<QuickActionsCard onExportData={handler} />));
    const btns = screen.getAllByTestId('button');
    fireEvent.click(btns[5]);
    expect(handler).toHaveBeenCalledTimes(1);
  });

  it('renders all 6 action buttons', () => {
    render(wrap(<QuickActionsCard />));
    expect(screen.getAllByTestId('button').length).toBe(6);
  });

  it('disables every unwired dashboard action instead of presenting inert controls', () => {
    render(wrap(<QuickActionsCard />));
    for (const button of screen.getAllByTestId('button')) {
      expect(button).toHaveProperty('disabled', true);
      expect(button.getAttribute('title')).toMatch(/not available/);
    }
  });
});
