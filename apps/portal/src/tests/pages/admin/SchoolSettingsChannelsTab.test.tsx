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
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn(), warning: vi.fn() } }));

vi.mock('@/components/ui/card', () => ({
  Card: ({ children, ...props }: any) => <div data-testid="card" {...props}>{children}</div>,
  CardContent: ({ children, ...props }: any) => <div data-testid="cardcontent" {...props}>{children}</div>,
  CardHeader: ({ children, ...props }: any) => <div data-testid="cardheader" {...props}>{children}</div>,
  CardTitle: ({ children, ...props }: any) => <div data-testid="cardtitle" {...props}>{children}</div>,
  CardDescription: ({ children, ...props }: any) => <div data-testid="carddescription" {...props}>{children}</div>,
}));
vi.mock('@/components/ui/button', () => ({ Button: ({ children, ...props }: any) => <button {...props}>{children}</button> }));
vi.mock('@/components/ui/label', () => ({ Label: ({ children, ...props }: any) => <label {...props}>{children}</label> }));
vi.mock('@/components/ui/switch', () => ({ Switch: (props: any) => <input type="checkbox" {...props} /> }));

import { SchoolSettingsChannelsTab } from '@/pages/admin/SchoolSettingsChannelsTab';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('SchoolSettingsChannelsTab', () => {
  const defaultProps = {
    settingsLoaded: true,
    communicationSettings: { enableSMS: false, enableWhatsApp: true, enableEmail: true },
    setCommunicationSettings: vi.fn(),
    handleSaveCommunication: vi.fn(),
  };

  it('renders without crashing', () => {
    const { container } = wrap(<SchoolSettingsChannelsTab {...defaultProps} />);
    expect(container).toBeTruthy();
  });

  it('shows Communication Channels title', () => {
    const { getByText } = wrap(<SchoolSettingsChannelsTab {...defaultProps} />);
    expect(getByText('Communication Channels')).toBeTruthy();
  });

  it('shows Save Communication Settings button', () => {
    const { getByText } = wrap(<SchoolSettingsChannelsTab {...defaultProps} />);
    expect(getByText('Save Communication Settings')).toBeTruthy();
  });

  it('disables editing and saving when stored settings are unavailable', () => {
    const { getByText, getAllByRole, getByRole } = wrap(
      <SchoolSettingsChannelsTab {...defaultProps} settingsLoaded={false} />
    );
    expect(getByText(/could not be loaded/i)).toBeTruthy();
    expect(getByRole('button', { name: 'Save Communication Settings' })).toBeDisabled();
    expect(getAllByRole('checkbox').every((input) => input.hasAttribute('disabled'))).toBe(true);
  });
});
