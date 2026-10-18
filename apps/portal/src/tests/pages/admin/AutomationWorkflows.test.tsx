import { describe, it, expect, vi } from 'vitest';
import { render } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useSearchParams: () => [new URLSearchParams(), vi.fn()], useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, roles: [{ role: 'admin' }], hasRole: () => true, isLoading: false, user: { id: 'u1' }, tenantId: 't1', getCurrentTenantId: () => 't1' }) }));

vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

vi.mock('@/hooks/useAutomationWorkflows', () => ({
  useAutomationWorkflows: () => ({ data: [], isLoading: false, error: null, mutate: vi.fn(), mutateAsync: vi.fn(), isPending: false, refetch: vi.fn() })
}));

vi.mock('@/components/shared/ErrorState', () => ({
  ErrorState: ({ children, ...props }: any) => <div data-testid="errorstate" {...props}>{children}</div>
}));

vi.mock('@/components/shared/PageHeader', () => ({
  PageHeader: ({ children, ...props }: any) => <div data-testid="pageheader" {...props}>{children}</div>
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, ...props }: any) => <div data-testid="button" {...props}>{children}</div>
}));

vi.mock('@/components/ui/badge', () => ({
  Badge: ({ children, ...props }: any) => <div data-testid="badge" {...props}>{children}</div>
}));

vi.mock('@/components/ui/card', () => ({
  Card: ({ children, ...props }: any) => <div data-testid="card" {...props}>{children}</div>,
  CardContent: ({ children, ...props }: any) => <div data-testid="cardcontent" {...props}>{children}</div>,
  CardHeader: ({ children, ...props }: any) => <div data-testid="cardheader" {...props}>{children}</div>,
  CardTitle: ({ children, ...props }: any) => <div data-testid="cardtitle" {...props}>{children}</div>,
  CardDescription: ({ children, ...props }: any) => <div data-testid="carddescription" {...props}>{children}</div>
}));

vi.mock('@/components/ui/switch', () => ({
  Switch: ({ children, ...props }: any) => <div data-testid="switch" {...props}>{children}</div>
}));

vi.mock('@/components/ui/label', () => ({
  Label: ({ children, ...props }: any) => <div data-testid="label" {...props}>{children}</div>
}));

vi.mock('@/components/ui/input', () => ({
  Input: ({ children, ...props }: any) => <div data-testid="input" {...props}>{children}</div>
}));

vi.mock('@/components/ui/textarea', () => ({
  Textarea: ({ children, ...props }: any) => <div data-testid="textarea" {...props}>{children}</div>
}));

vi.mock('@/pages/admin/AutomationWorkflowCard', () => ({
  AutomationWorkflowCard: (props: any) => <div data-testid="AutomationWorkflowCard">{props.children || 'AutomationWorkflowCard'}</div>
}));

import AutomationWorkflows from '@/pages/admin/AutomationWorkflows';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('AutomationWorkflows', () => {
  it('renders without crashing', () => {
    const { container } = wrap(<AutomationWorkflows />);
    expect(container).toBeTruthy();
  });

  it('only offers trigger types the backend WorkflowTriggerType enum accepts', () => {
    const { container } = wrap(<AutomationWorkflows />);
    // Radix Select keeps SelectItems mounted; their values must match the
    // backend enum (event|schedule|manual). webhook/threshold => 400 reject.
    const itemValues = Array.from(
      container.querySelectorAll('[data-testid="select-item"], [role="option"]'),
    ).map((el) => el.getAttribute('value') ?? el.textContent ?? '');
    const html = container.innerHTML;
    expect(html).not.toContain('Webhook');
    expect(html).not.toContain('Threshold Exceeded');
    expect(html).not.toContain('"webhook"');
    expect(html).not.toContain('"threshold"');
    if (itemValues.length > 0) {
      const allowed = new Set(['schedule', 'event', 'manual']);
      for (const v of itemValues) {
        if (v) expect(['schedule', 'event', 'manual', 'Scheduled (Cron)', 'Event Trigger', 'Manual']).toContain(v);
      }
      expect(itemValues.some((v) => allowed.has(v))).toBe(true);
    }
  });
});
