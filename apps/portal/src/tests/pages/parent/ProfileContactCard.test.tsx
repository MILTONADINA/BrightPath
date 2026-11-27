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

vi.mock('@/components/ui/card', () => ({
  Card: ({ children, ...props }: any) => <div data-testid="card" {...props}>{children}</div>,
  CardContent: ({ children, ...props }: any) => <div data-testid="cardcontent" {...props}>{children}</div>,
  CardDescription: ({ children, ...props }: any) => <div data-testid="carddescription" {...props}>{children}</div>,
  CardHeader: ({ children, ...props }: any) => <div data-testid="cardheader" {...props}>{children}</div>,
  CardTitle: ({ children, ...props }: any) => <div data-testid="cardtitle" {...props}>{children}</div>
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, ...props }: any) => <div data-testid="button" {...props}>{children}</div>
}));

vi.mock('@/components/ui/input', () => ({
  Input: ({ ...props }: any) => <input data-testid="input" {...props} />
}));

vi.mock('@/components/ui/label', () => ({
  Label: ({ children, ...props }: any) => <div data-testid="label" {...props}>{children}</div>
}));

import { ProfileContactCard } from '@/pages/parent/ProfileContactCard';
import type { ProfileData } from '@/pages/parent/ProfileContactCard';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

const defaultProfile: ProfileData = {
  full_name: 'Jane Mwangi',
  email: 'jane@example.com',
  phone: '+254712345678'
};

describe('ProfileContactCard', () => {
  it('renders without crashing', () => {
    const { container } = wrap(
      <ProfileContactCard profileData={defaultProfile} onChange={vi.fn()} onSave={vi.fn()} isSaving={false} />
    );
    expect(container).toBeTruthy();
  });

  it('shows Contact Information title', () => {
    const { getByText } = wrap(
      <ProfileContactCard profileData={defaultProfile} onChange={vi.fn()} onSave={vi.fn()} isSaving={false} />
    );
    expect(getByText('Contact Information')).toBeTruthy();
  });

  it('shows field labels', () => {
    const { getByText } = wrap(
      <ProfileContactCard profileData={defaultProfile} onChange={vi.fn()} onSave={vi.fn()} isSaving={false} />
    );
    expect(getByText('Full Name')).toBeTruthy();
    expect(getByText('Email Address')).toBeTruthy();
    expect(getByText('Phone Number')).toBeTruthy();
  });

  it('does not render emergency contact section (removed to prevent silent data loss)', () => {
    const { queryByText } = wrap(
      <ProfileContactCard profileData={defaultProfile} onChange={vi.fn()} onSave={vi.fn()} isSaving={false} />
    );
    // The profiles table has no emergency-contact columns, so these inputs were
    // removed — they saved nothing yet showed a success toast.
    expect(queryByText('Emergency Contact')).toBeNull();
    expect(queryByText('Contact Name')).toBeNull();
    expect(queryByText('Contact Phone')).toBeNull();
    expect(queryByText('Relationship')).toBeNull();
  });

  it('shows save button', () => {
    const { getByText } = wrap(
      <ProfileContactCard profileData={defaultProfile} onChange={vi.fn()} onSave={vi.fn()} isSaving={false} />
    );
    expect(getByText('Save Contact Information')).toBeTruthy();
  });

  it('shows saving state when isSaving=true', () => {
    const { getByText } = wrap(
      <ProfileContactCard profileData={defaultProfile} onChange={vi.fn()} onSave={vi.fn()} isSaving={true} />
    );
    expect(getByText('Saving...')).toBeTruthy();
  });

  it('renders input fields with profile data', () => {
    const { getAllByTestId } = wrap(
      <ProfileContactCard profileData={defaultProfile} onChange={vi.fn()} onSave={vi.fn()} isSaving={false} />
    );
    expect(getAllByTestId('input').length).toBeGreaterThanOrEqual(3);
  });
});
