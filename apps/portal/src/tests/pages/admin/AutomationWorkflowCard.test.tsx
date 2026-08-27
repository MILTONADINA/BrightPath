import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useSearchParams: () => [new URLSearchParams(), vi.fn()], useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

vi.mock('date-fns', () => ({ formatDistanceToNow: () => '5 minutes ago' }));

vi.mock('@/components/ui/button', () => ({ Button: ({ children, ...p }: any) => <button {...p}>{children}</button> }));
vi.mock('@/components/ui/badge', () => ({ Badge: ({ children }: any) => <span>{children}</span> }));
vi.mock('@/components/ui/card', () => ({
  Card: ({ children, ...p }: any) => <div data-testid="card" {...p}>{children}</div>,
  CardContent: ({ children }: any) => <div>{children}</div>,
  CardDescription: ({ children }: any) => <div>{children}</div>,
  CardHeader: ({ children }: any) => <div>{children}</div>,
  CardTitle: ({ children }: any) => <div>{children}</div>,
}));
vi.mock('@/components/ui/switch', () => ({ Switch: ({ onCheckedChange, checked, ...p }: any) => <input type="checkbox" checked={checked} onChange={() => onCheckedChange?.(!checked)} {...p} /> }));

import { AutomationWorkflowCard } from '@/pages/admin/AutomationWorkflowCard';
import type { AutomationWorkflow } from '@/hooks/useAutomationWorkflows';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

const mockWorkflow = {
  id: 'wf-1',
  name: 'Daily Attendance Report',
  description: 'Sends daily attendance summary',
  trigger_type: 'schedule',
  is_enabled: true,
  execution_count: 42,
  last_executed_at: '2024-01-10T08:00:00Z',
} satisfies Pick<
  AutomationWorkflow,
  'id' | 'name' | 'description' | 'trigger_type' | 'is_enabled' | 'execution_count' | 'last_executed_at'
>;

describe('AutomationWorkflowCard', () => {
  it('renders without crashing', () => {
    const { container } = wrap(
      <AutomationWorkflowCard workflow={mockWorkflow} onToggle={vi.fn()} onDelete={vi.fn()} />
    );
    expect(container).toBeTruthy();
  });

  it('renders workflow name', () => {
    wrap(<AutomationWorkflowCard workflow={mockWorkflow} onToggle={vi.fn()} onDelete={vi.fn()} />);
    expect(screen.getByText('Daily Attendance Report')).toBeTruthy();
  });

  it('renders workflow description', () => {
    wrap(<AutomationWorkflowCard workflow={mockWorkflow} onToggle={vi.fn()} onDelete={vi.fn()} />);
    expect(screen.getByText('Sends daily attendance summary')).toBeTruthy();
  });

  it('renders trigger type badge', () => {
    wrap(<AutomationWorkflowCard workflow={mockWorkflow} onToggle={vi.fn()} onDelete={vi.fn()} />);
    expect(screen.getByText('schedule')).toBeTruthy();
  });

  it('renders execution count', () => {
    wrap(<AutomationWorkflowCard workflow={mockWorkflow} onToggle={vi.fn()} onDelete={vi.fn()} />);
    expect(screen.getByText('42')).toBeTruthy();
  });

  it('decodes is_enabled and forwards the switch\'s next state so an enabled workflow can be disabled', () => {
    const onToggle = vi.fn();
    wrap(<AutomationWorkflowCard workflow={mockWorkflow} onToggle={onToggle} onDelete={vi.fn()} />);
    expect(screen.getByText('Active')).toBeInTheDocument();
    const toggle = screen.getByRole('checkbox');
    expect(toggle).toBeChecked();
    fireEvent.click(toggle);
    expect(onToggle).toHaveBeenCalledWith('wf-1', false);
  });

  it('calls onDelete when delete button is clicked', () => {
    const onDelete = vi.fn();
    wrap(<AutomationWorkflowCard workflow={mockWorkflow} onToggle={vi.fn()} onDelete={onDelete} />);
    fireEvent.click(screen.getByLabelText('Delete workflow'));
    expect(onDelete).toHaveBeenCalledWith('wf-1');
  });

  it('shows inactive badge when workflow is inactive', () => {
    const inactiveWorkflow = { ...mockWorkflow, is_enabled: false };
    wrap(<AutomationWorkflowCard workflow={inactiveWorkflow} onToggle={vi.fn()} onDelete={vi.fn()} />);
    expect(screen.getByText('Inactive')).toBeTruthy();
  });

  it('renders last run time when last_executed_at is set', () => {
    wrap(<AutomationWorkflowCard workflow={mockWorkflow} onToggle={vi.fn()} onDelete={vi.fn()} />);
    expect(screen.getByText('5 minutes ago')).toBeTruthy();
  });
});
