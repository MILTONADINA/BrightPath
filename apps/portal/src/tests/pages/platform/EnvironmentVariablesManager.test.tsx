import { describe, it, expect, vi, beforeEach } from 'vitest';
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

vi.mock('@/hooks/useToast', () => ({ useToast: () => ({ toast: vi.fn() }) }));

vi.mock('@/components/ui/card', () => ({
  Card: ({ children, ...props }: any) => <div data-testid="card" {...props}>{children}</div>,
  CardContent: ({ children, ...props }: any) => <div data-testid="cardcontent" {...props}>{children}</div>,
  CardHeader: ({ children, ...props }: any) => <div data-testid="cardheader" {...props}>{children}</div>,
  CardTitle: ({ children, ...props }: any) => <div data-testid="cardtitle" {...props}>{children}</div>
}));

vi.mock('@/components/ui/table', () => ({
  Table: ({ children, ...props }: any) => <div data-testid="table" {...props}>{children}</div>,
  TableBody: ({ children, ...props }: any) => <div data-testid="tablebody" {...props}>{children}</div>,
  TableCell: ({ children, ...props }: any) => <div data-testid="tablecell" {...props}>{children}</div>,
  TableHead: ({ children, ...props }: any) => <div data-testid="tablehead" {...props}>{children}</div>,
  TableHeader: ({ children, ...props }: any) => <div data-testid="tableheader" {...props}>{children}</div>,
  TableRow: ({ children, ...props }: any) => <div data-testid="tablerow" {...props}>{children}</div>
}));

vi.mock('@/components/ui/input', () => ({
  // Real input so onChange/onBlur wiring can be exercised (sx is dropped to avoid DOM warnings).
  Input: ({ children, sx, ...props }: any) => <input data-testid="input" {...props} />
}));

const mutate = vi.fn();
const settingsState = vi.hoisted(() => ({
  data: [{ key: 'APP_ENV', value: 'production', is_secret: false, category: 'general', description: '', updated_at: '2026-01-01T00:00:00.000Z' }] as any,
}));
vi.mock('@/hooks/usePlatformSettings', () => ({
  usePlatformSettingsValue: () => ({
    data: settingsState.data,
    isLoading: false,
    error: null,
  }),
  useSavePlatformSettingsValue: () => ({ mutate }),
}));

vi.mock('@/components/ui/label', () => ({
  Label: ({ children, ...props }: any) => <div data-testid="label" {...props}>{children}</div>
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, ...props }: any) => <div data-testid="button" {...props}>{children}</div>
}));

vi.mock('@/components/ui/badge', () => ({
  Badge: ({ children, ...props }: any) => <div data-testid="badge" {...props}>{children}</div>
}));

vi.mock('@/components/ui/switch', () => ({
  Switch: ({ children, ...props }: any) => <div data-testid="switch" {...props}>{children}</div>
}));

vi.mock('@/components/ui/dialog', () => ({
  Dialog: ({ children, ...props }: any) => <div data-testid="dialog" {...props}>{children}</div>,
  DialogContent: ({ children, ...props }: any) => <div data-testid="dialogcontent" {...props}>{children}</div>,
  DialogFooter: ({ children, ...props }: any) => <div data-testid="dialogfooter" {...props}>{children}</div>,
  DialogHeader: ({ children, ...props }: any) => <div data-testid="dialogheader" {...props}>{children}</div>,
  DialogTitle: ({ children, ...props }: any) => <div data-testid="dialogtitle" {...props}>{children}</div>
}));

vi.mock('@/components/ui/select', () => ({
  Select: ({ children, ...props }: any) => <div data-testid="select" {...props}>{children}</div>,
  SelectContent: ({ children, ...props }: any) => <div data-testid="selectcontent" {...props}>{children}</div>,
  SelectItem: ({ children, ...props }: any) => <div data-testid="selectitem" {...props}>{children}</div>,
  SelectTrigger: ({ children, ...props }: any) => <div data-testid="selecttrigger" {...props}>{children}</div>,
  SelectValue: ({ children, ...props }: any) => <div data-testid="selectvalue" {...props}>{children}</div>
}));

vi.mock('@/components/ui/alert', () => ({
  Alert: ({ children, ...props }: any) => <div data-testid="alert" {...props}>{children}</div>,
  AlertDescription: ({ children, ...props }: any) => <div data-testid="alertdescription" {...props}>{children}</div>
}));

vi.mock('@/components/DashboardLayout', () => ({
  DashboardLayout: ({ children, ...props }: any) => <div data-testid="dashboardlayout" {...props}>{children}</div>
}));

vi.mock('@/components/shared/ErrorState', () => ({
  ErrorState: ({ children, ...props }: any) => <div data-testid="errorstate" {...props}>{children}</div>
}));

vi.mock('@/pages/platform/AddEnvVariableDialog', () => ({
  AddEnvVariableDialog: (props: any) => (
    <div data-testid="AddEnvVariableDialog">
      <button onClick={() => props.setNewVar({ key: 'AUTHORED_KEY', value: 'authored', is_secret: false, category: 'general' })}>Prepare authored variable</button>
      <button onClick={props.onAdd}>Save authored variable</button>
    </div>
  )
}));

import EnvironmentVariablesManager from '@/pages/platform/EnvironmentVariablesManager';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('EnvironmentVariablesManager', () => {
  beforeEach(() => {
    mutate.mockClear();
    settingsState.data = [{ key: 'APP_ENV', value: 'production', is_secret: false, category: 'general', description: '', updated_at: '2026-01-01T00:00:00.000Z' }];
  });

  it('renders without crashing', () => {
    const { container } = wrap(<EnvironmentVariablesManager />);
    expect(container).toBeTruthy();
  });

  // INV-TRUTH-003: nothing reads the `environment_variables` settings key, so
  // the page must not claim it configures a runtime or overrides defaults.
  it('states that stored variables are not applied to any runtime', () => {
    const { getByTestId, container } = wrap(<EnvironmentVariablesManager />);
    expect(getByTestId('env-vars-not-applied').textContent).toMatch(/stored, not applied/i);
    expect(container.textContent).not.toContain('override defaults');
    expect(container.textContent).not.toContain('Manage runtime configuration without redeploying');
  });

  it('buffers keystrokes locally and only saves on blur (no write-per-keystroke)', () => {
    mutate.mockClear();
    const { getAllByTestId } = wrap(<EnvironmentVariablesManager />);
    const input = getAllByTestId('input')[0] as HTMLInputElement;

    // Typing must reflect immediately in the buffer, without persisting.
    fireEvent.change(input, { target: { value: 'stag' } });
    fireEvent.change(input, { target: { value: 'staging' } });
    expect(input.value).toBe('staging');
    expect(mutate).not.toHaveBeenCalled();

    // Blur commits the buffered value exactly once.
    fireEvent.blur(input);
    expect(mutate).toHaveBeenCalledTimes(1);
    expect(mutate.mock.calls[0][0]).toMatchObject({ key: 'environment_variables' });
    expect(mutate.mock.calls[0][0].value[0].value).toBe('staging');
  });

  it('does not save on blur when the value is unchanged', () => {
    mutate.mockClear();
    const { getAllByTestId } = wrap(<EnvironmentVariablesManager />);
    const input = getAllByTestId('input')[0] as HTMLInputElement;
    fireEvent.blur(input);
    expect(mutate).not.toHaveBeenCalled();
  });

  it('persists only the first operator-authored variable when the store is empty (INV-TRUTH-005)', () => {
    settingsState.data = null;
    wrap(<EnvironmentVariablesManager />);

    expect(screen.getByText('No environment variables configured')).toBeInTheDocument();
    expect(screen.queryByText('SUPABASE_URL')).not.toBeInTheDocument();
    fireEvent.click(screen.getByText('Prepare authored variable'));
    fireEvent.click(screen.getByText('Save authored variable'));

    expect(mutate).toHaveBeenCalledTimes(1);
    expect(mutate.mock.calls[0][0].value).toEqual([
      expect.objectContaining({ key: 'AUTHORED_KEY', value: 'authored' }),
    ]);
  });
});
