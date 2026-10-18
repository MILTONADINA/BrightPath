import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useSearchParams: () => [new URLSearchParams(), vi.fn()], useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, roles: [{ role: 'admin' }], hasRole: () => true, isLoading: false, user: { id: 'u1' }, tenantId: 't1', getCurrentTenantId: () => 't1' }),
}));

vi.mock('@/lib/production-logger', () => ({
  prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() },
}));

vi.mock('sonner', () => ({ toast: { error: vi.fn(), success: vi.fn(), info: vi.fn() } }));

// Stable references mirror real react-query memoized `data`. The component runs
// `useEffect(() => setGlobalSettings(...), [settings])`; if the mock returned a
// fresh object each render the effect would re-fire forever (infinite loop).
// Defining these ONCE keeps every render's reference identical, as in production.
const commMocks = vi.hoisted(() => ({
  settings: { require_approval: false },
  settingsResult: {
    data: undefined as { require_approval: boolean } | undefined,
    isLoading: false,
    error: null as Error | null,
    refetch: vi.fn(),
  },
  permissionsResult: {
    data: [] as unknown[],
    isLoading: false,
    error: null as Error | null,
    refetch: vi.fn(),
  },
  allowedRecipientsResult: { data: [] as unknown[] },
  updateSettingsResult: { mutateAsync: vi.fn(), isPending: false },
  updatePermissionResult: { mutate: vi.fn(), isPending: false },
}));
commMocks.settingsResult.data = commMocks.settings;

vi.mock('@/hooks/useCommunicationPermissions', () => ({
  useCommunicationSettings: () => commMocks.settingsResult,
  useUpdateCommunicationSettings: () => commMocks.updateSettingsResult,
  useCommunicationPermissions: () => commMocks.permissionsResult,
  useUpdateCommunicationPermission: () => commMocks.updatePermissionResult,
  useAllowedRecipients: () => commMocks.allowedRecipientsResult,
}));

vi.mock('@/lib/api/communication', () => ({
  fetchTenantInstitutionLevel: vi.fn().mockResolvedValue('secondary'),
}));

vi.mock('@mui/icons-material/People', () => ({ default: (props: any) => <span data-testid="people-icon" {...props} /> }));
vi.mock('@mui/icons-material/Security', () => ({ default: (props: any) => <span data-testid="security-icon" {...props} /> }));

vi.mock('@/components/ui/dialog', () => ({
  Dialog: ({ children, open }: any) => open ? <div data-testid="dialog">{children}</div> : null,
  DialogContent: ({ children, ...props }: any) => <div data-testid="dialog-content" {...props}>{children}</div>,
  DialogHeader: ({ children, ...props }: any) => <div data-testid="dialog-header" {...props}>{children}</div>,
  DialogTitle: ({ children, ...props }: any) => <div data-testid="dialog-title" {...props}>{children}</div>,
  DialogDescription: ({ children, ...props }: any) => <div data-testid="dialog-description" {...props}>{children}</div>,
  DialogFooter: ({ children, ...props }: any) => <div data-testid="dialog-footer" {...props}>{children}</div>,
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, onClick, disabled, ...props }: any) => (
    <button data-testid="button" onClick={onClick} disabled={disabled} {...props}>{children}</button>
  ),
}));

vi.mock('@/components/ui/label', () => ({
  Label: ({ children, ...props }: any) => <label data-testid="label" {...props}>{children}</label>,
}));

vi.mock('@/components/ui/switch', () => ({
  Switch: ({ checked, onCheckedChange, disabled, id, ...props }: any) => (
    <input type="checkbox" data-testid={`switch-${id || 'switch'}`} checked={checked} onChange={(e) => onCheckedChange?.(e.target.checked)} disabled={disabled} {...props} />
  ),
}));

vi.mock('@/components/ui/scroll-area', () => ({
  ScrollArea: ({ children, ...props }: any) => <div data-testid="scroll-area" {...props}>{children}</div>,
}));

vi.mock('@/components/ui/tabs', () => ({
  Tabs: ({ children, defaultValue }: any) => <div data-testid="tabs">{children}</div>,
  TabsList: ({ children, ...props }: any) => <div data-testid="tabs-list" {...props}>{children}</div>,
  TabsTrigger: ({ children, value, ...props }: any) => <button data-testid={`tabs-trigger-${value}`} {...props}>{children}</button>,
  TabsContent: ({ children, value, ...props }: any) => <div data-testid={`tabs-content-${value}`} {...props}>{children}</div>,
}));

vi.mock('@/components/ui/separator', () => ({
  Separator: (props: any) => <hr data-testid="separator" {...props} />,
}));

import { CommunicationSettingsDialog } from '@/components/communication/CommunicationSettingsDialog';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) =>
  render(<QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>);

describe('CommunicationSettingsDialog', () => {
  beforeEach(() => {
    commMocks.settingsResult.data = commMocks.settings;
    commMocks.settingsResult.isLoading = false;
    commMocks.settingsResult.error = null;
    commMocks.permissionsResult.data = [];
    commMocks.permissionsResult.isLoading = false;
    commMocks.permissionsResult.error = null;
  });

  it('renders nothing when open is false', () => {
    const { container } = wrap(<CommunicationSettingsDialog open={false} onOpenChange={vi.fn()} />);
    expect(container.querySelector('[data-testid="dialog"]')).toBeNull();
  });

  it('renders dialog when open is true', () => {
    wrap(<CommunicationSettingsDialog open={true} onOpenChange={vi.fn()} />);
    expect(screen.getByTestId('dialog')).toBeTruthy();
  });

  it('shows Communication Settings title', () => {
    wrap(<CommunicationSettingsDialog open={true} onOpenChange={vi.fn()} />);
    expect(screen.getByText('Communication Settings')).toBeTruthy();
  });

  it('shows General Policies tab trigger', () => {
    wrap(<CommunicationSettingsDialog open={true} onOpenChange={vi.fn()} />);
    expect(screen.getByTestId('tabs-trigger-general')).toBeTruthy();
  });

  it('shows Role Permissions tab trigger', () => {
    wrap(<CommunicationSettingsDialog open={true} onOpenChange={vi.fn()} />);
    expect(screen.getByTestId('tabs-trigger-permissions')).toBeTruthy();
  });

  it('shows Save Global Settings button', () => {
    wrap(<CommunicationSettingsDialog open={true} onOpenChange={vi.fn()} />);
    expect(screen.getByText('Save Global Settings')).toBeTruthy();
  });

  it('shows Close button', () => {
    wrap(<CommunicationSettingsDialog open={true} onOpenChange={vi.fn()} />);
    expect(screen.getByText('Close')).toBeTruthy();
  });

  it('shows Require Global Approval label', () => {
    wrap(<CommunicationSettingsDialog open={true} onOpenChange={vi.fn()} />);
    expect(screen.getByText('Require Global Approval')).toBeTruthy();
  });

  it('shows unavailable instead of editable defaults when a settings read fails', async () => {
    commMocks.settingsResult.data = undefined;
    commMocks.settingsResult.error = new Error('settings read failed');
    wrap(<CommunicationSettingsDialog open={true} onOpenChange={vi.fn()} />);
    expect(await screen.findByText('Communication settings unavailable')).toBeInTheDocument();
    expect(screen.queryByText('Require Global Approval')).toBeNull();
    expect(screen.getByText('Save Global Settings')).toBeDisabled();
  });

  it('labels missing permission rows as unconfigured rather than disabled false switches', async () => {
    wrap(<CommunicationSettingsDialog open={true} onOpenChange={vi.fn()} />);
    expect((await screen.findAllByText('Not configured — system defaults apply')).length).toBeGreaterThan(0);
    expect(screen.queryByText('Can Send')).toBeNull();
  });
});
