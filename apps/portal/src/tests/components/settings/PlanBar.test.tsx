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

vi.mock('@/hooks/useToast', () => ({
  useToast: () => ({ toast: vi.fn() }),
}));

vi.mock('@/lib/backend-api', () => ({
  backendApi: {
    get: vi.fn().mockResolvedValue({ data: [] }),
    post: vi.fn().mockResolvedValue({ data: {} }),
  },
}));

vi.mock('@/components/ui/card', () => ({
  Card: ({ children, ...props }: any) => <div data-testid="card" {...props}>{children}</div>,
  CardContent: ({ children, ...props }: any) => <div data-testid="card-content" {...props}>{children}</div>,
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, onClick, disabled, size, ...props }: any) => (
    <button onClick={onClick} disabled={disabled} {...props}>{children}</button>
  ),
}));

vi.mock('@/components/ui/progress', () => ({
  Progress: ({ value, ...props }: any) => <div data-testid="progress" data-value={value} {...props} />,
}));

vi.mock('@/components/ui/badge', () => ({
  Badge: ({ children, variant, ...props }: any) => (
    <span data-testid="badge" data-variant={variant} {...props}>{children}</span>
  ),
}));

vi.mock('@/components/ui/dialog', () => ({
  Dialog: ({ children, open }: any) => open ? <div data-testid="upgrade-dialog">{children}</div> : null,
  DialogContent: ({ children }: any) => <div>{children}</div>,
  DialogHeader: ({ children }: any) => <div>{children}</div>,
  DialogTitle: ({ children }: any) => <div>{children}</div>,
  DialogDescription: ({ children }: any) => <div>{children}</div>,
  DialogFooter: ({ children }: any) => <div>{children}</div>,
}));

vi.mock('@/components/ui/label', () => ({
  Label: ({ children, ...props }: any) => <label {...props}>{children}</label>,
}));

vi.mock('@/components/ui/textarea', () => ({
  Textarea: (props: any) => <textarea {...props} />,
}));

vi.mock('@/components/ui/select', () => ({
  Select: ({ children, value, onValueChange }: any) => (
    <div data-testid="select" data-value={value}>
      <select value={value} onChange={(e) => onValueChange?.(e.target.value)}>{children}</select>
    </div>
  ),
  SelectContent: ({ children }: any) => <>{children}</>,
  SelectItem: ({ children, value }: any) => <option value={value}>{children}</option>,
  SelectTrigger: ({ children }: any) => <>{children}</>,
  SelectValue: ({ placeholder }: any) => <span>{placeholder}</span>,
}));

vi.mock('@/components/settings/UpgradeRequestDialog', () => ({
  UpgradeRequestDialog: ({ open, onOpenChange }: any) =>
    open ? <div data-testid="upgrade-dialog"><button onClick={() => onOpenChange(false)}>Close</button></div> : null,
}));

import { PlanBar } from '@/components/settings/PlanBar';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) =>
  render(<QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>);

const defaultMetrics = [
  { label: 'Students', used: 250, limit: 500, unit: 'students', icon: <span>icon1</span> },
  { label: 'Storage', used: 8, limit: 10, unit: 'GB', icon: <span>icon2</span> },
];

describe('PlanBar', () => {
  it('renders the card', () => {
    wrap(<PlanBar planName="Professional" renewalDate="2026-12-31" metrics={defaultMetrics} />);
    expect(screen.getByTestId('card')).toBeTruthy();
  });

  it('shows plan name', () => {
    wrap(<PlanBar planName="Professional" renewalDate="2026-12-31" metrics={defaultMetrics} />);
    expect(screen.getByText('Professional')).toBeTruthy();
  });

  it('shows renewal date', () => {
    wrap(<PlanBar planName="Professional" renewalDate="2026-12-31" metrics={defaultMetrics} />);
    expect(screen.getByText(/Renews 2026-12-31/)).toBeTruthy();
  });

  it('shows Request Upgrade button', () => {
    wrap(<PlanBar planName="Professional" renewalDate="2026-12-31" metrics={defaultMetrics} />);
    expect(screen.getByText('Request Upgrade')).toBeTruthy();
  });

  it('renders metric labels', () => {
    wrap(<PlanBar planName="Pro" renewalDate="2027-01-01" metrics={defaultMetrics} />);
    expect(screen.getByText('Students')).toBeTruthy();
    expect(screen.getByText('Storage')).toBeTruthy();
  });

  it('renders progress bars for each metric', () => {
    wrap(<PlanBar planName="Pro" renewalDate="2027-01-01" metrics={defaultMetrics} />);
    const bars = screen.getAllByTestId('progress');
    expect(bars.length).toBe(2);
  });

  it('calculates percentage for Students metric', () => {
    wrap(<PlanBar planName="Pro" renewalDate="2027-01-01" metrics={defaultMetrics} />);
    const bars = screen.getAllByTestId('progress');
    expect(bars[0].getAttribute('data-value')).toBe('50');
  });

  it('shows usage text for each metric', () => {
    wrap(<PlanBar planName="Pro" renewalDate="2027-01-01" metrics={defaultMetrics} />);
    expect(screen.getByText(/250.*500.*students/)).toBeTruthy();
  });

  it('shows percentage badges', () => {
    wrap(<PlanBar planName="Pro" renewalDate="2027-01-01" metrics={defaultMetrics} />);
    const badges = screen.getAllByTestId('badge');
    expect(badges.length).toBeGreaterThanOrEqual(2);
  });

  it('opens upgrade dialog when Request Upgrade clicked', () => {
    wrap(<PlanBar planName="Pro" renewalDate="2027-01-01" metrics={defaultMetrics} />);
    fireEvent.click(screen.getByText('Request Upgrade'));
    expect(screen.getByTestId('upgrade-dialog')).toBeTruthy();
  });

  it('closes upgrade dialog when onOpenChange called', () => {
    wrap(<PlanBar planName="Pro" renewalDate="2027-01-01" metrics={defaultMetrics} />);
    fireEvent.click(screen.getByText('Request Upgrade'));
    fireEvent.click(screen.getByText('Close'));
    expect(screen.queryByTestId('upgrade-dialog')).toBeNull();
  });

  it('shows destructive badge variant for metric above 90%', () => {
    const highMetrics = [{ label: 'Students', used: 950, limit: 1000, unit: 'students', icon: <span /> }];
    wrap(<PlanBar planName="Pro" renewalDate="2027-01-01" metrics={highMetrics} />);
    const badge = screen.getByTestId('badge');
    expect(badge.getAttribute('data-variant')).toBe('destructive');
  });

  it('shows outline badge variant for metric below 90%', () => {
    const lowMetrics = [{ label: 'Storage', used: 5, limit: 100, unit: 'GB', icon: <span /> }];
    wrap(<PlanBar planName="Pro" renewalDate="2027-01-01" metrics={lowMetrics} />);
    const badge = screen.getByTestId('badge');
    expect(badge.getAttribute('data-variant')).toBe('outline');
  });

  it('renders single metric correctly', () => {
    const single = [{ label: 'API Calls', used: 100, limit: 1000, unit: 'calls', icon: <span /> }];
    wrap(<PlanBar planName="Starter" renewalDate="2027-01-01" metrics={single} />);
    expect(screen.getByText('API Calls')).toBeTruthy();
    expect(screen.getAllByTestId('progress').length).toBe(1);
  });

  it('renders empty metrics array', () => {
    wrap(<PlanBar planName="Starter" renewalDate="2027-01-01" metrics={[]} />);
    expect(screen.getByTestId('card')).toBeTruthy();
  });
});
