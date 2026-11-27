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
vi.mock('@/components/ui/input', () => ({ Input: (props: any) => <input {...props} /> }));
vi.mock('@/components/ui/textarea', () => ({ Textarea: (props: any) => <textarea {...props} /> }));
vi.mock('@/components/shared/LoadingSpinner', () => ({ LoadingSpinner: () => <div data-testid="loading-spinner" /> }));

import { SchoolSettingsProfileTab } from '@/pages/admin/SchoolSettingsProfileTab';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

const defaultProfileForm = {
  name: 'Test School',
  type: 'Secondary',
  region: 'Nairobi',
  address: '123 Main St',
  phone: '+254700000000',
  email: 'info@school.com',
  code: 'SCH-001',
  website: 'https://school.com',
  motto: 'Excellence',
};

describe('SchoolSettingsProfileTab', () => {
  const defaultProps = {
    isLoadingSchool: false,
    isSaving: false,
    isSavingProfile: false,
    profileForm: defaultProfileForm,
    setProfileForm: vi.fn(),
    handleSaveProfile: vi.fn(),
  };

  it('renders without crashing', () => {
    const { container } = wrap(<SchoolSettingsProfileTab {...defaultProps} />);
    expect(container).toBeTruthy();
  });

  it('shows School Information title', () => {
    const { getByText } = wrap(<SchoolSettingsProfileTab {...defaultProps} />);
    expect(getByText('School Information')).toBeTruthy();
  });

  it('shows loading spinner when isLoadingSchool is true', () => {
    const { getByTestId } = wrap(<SchoolSettingsProfileTab {...defaultProps} isLoadingSchool={true} />);
    expect(getByTestId('loading-spinner')).toBeTruthy();
  });

  it('shows Save Changes button when not loading', () => {
    const { getByText } = wrap(<SchoolSettingsProfileTab {...defaultProps} />);
    expect(getByText('Save Changes')).toBeTruthy();
  });

  it('shows Saving... when isSaving is true', () => {
    const { getByText } = wrap(<SchoolSettingsProfileTab {...defaultProps} isSaving={true} />);
    expect(getByText('Saving...')).toBeTruthy();
  });
});
