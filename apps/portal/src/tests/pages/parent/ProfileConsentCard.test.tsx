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

vi.mock('@/components/ui/label', () => ({
  Label: ({ children, ...props }: any) => <div data-testid="label" {...props}>{children}</div>
}));

vi.mock('@/components/ui/switch', () => ({
  Switch: ({ ...props }: any) => <div data-testid="switch" {...props} />
}));

vi.mock('@/components/ui/alert', () => ({
  Alert: ({ children, ...props }: any) => <div data-testid="alert" {...props}>{children}</div>,
  AlertDescription: ({ children, ...props }: any) => <div data-testid="alertdescription" {...props}>{children}</div>
}));

import { ProfileConsentCard } from '@/pages/parent/ProfileConsentCard';
import type { ConsentPreferences } from '@/pages/parent/ProfileConsentCard';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

const defaultPrefs: ConsentPreferences = {
  email_notifications: true,
  sms_notifications: false,
  whatsapp_notifications: true,
  marketing_emails: false,
  photo_consent: true,
  data_sharing_consent: false
};

describe('ProfileConsentCard', () => {
  it('renders without crashing', () => {
    const { container } = wrap(
      <ProfileConsentCard
        preferences={defaultPrefs}
        onChange={vi.fn()}
        onSave={vi.fn()}
        isSaving={false}
      />
    );
    expect(container).toBeTruthy();
  });

  it('shows Consent & Preferences title', () => {
    const { getByText } = wrap(
      <ProfileConsentCard preferences={defaultPrefs} onChange={vi.fn()} onSave={vi.fn()} isSaving={false} />
    );
    expect(getByText('Consent & Preferences')).toBeTruthy();
  });

  it('shows communication channel labels', () => {
    const { getByText } = wrap(
      <ProfileConsentCard preferences={defaultPrefs} onChange={vi.fn()} onSave={vi.fn()} isSaving={false} />
    );
    expect(getByText('Email Notifications')).toBeTruthy();
    expect(getByText('SMS Notifications')).toBeTruthy();
    expect(getByText('WhatsApp Notifications')).toBeTruthy();
  });

  it('shows privacy consent labels', () => {
    const { getByText } = wrap(
      <ProfileConsentCard preferences={defaultPrefs} onChange={vi.fn()} onSave={vi.fn()} isSaving={false} />
    );
    expect(getByText('Photo/Video Consent')).toBeTruthy();
    expect(getByText('Data Sharing Consent')).toBeTruthy();
    expect(getByText('Marketing Communications')).toBeTruthy();
  });

  it('renders toggle switches', () => {
    const { getAllByTestId } = wrap(
      <ProfileConsentCard preferences={defaultPrefs} onChange={vi.fn()} onSave={vi.fn()} isSaving={false} />
    );
    expect(getAllByTestId('switch').length).toBe(6);
  });

  it('shows save button', () => {
    const { getByText } = wrap(
      <ProfileConsentCard preferences={defaultPrefs} onChange={vi.fn()} onSave={vi.fn()} isSaving={false} />
    );
    expect(getByText('Save Preferences')).toBeTruthy();
  });

  it('shows saving state when isSaving=true', () => {
    const { getByText } = wrap(
      <ProfileConsentCard preferences={defaultPrefs} onChange={vi.fn()} onSave={vi.fn()} isSaving={true} />
    );
    expect(getByText('Saving...')).toBeTruthy();
  });

  it('renders security alert message', () => {
    const { getByTestId } = wrap(
      <ProfileConsentCard preferences={defaultPrefs} onChange={vi.fn()} onSave={vi.fn()} isSaving={false} />
    );
    expect(getByTestId('alert')).toBeTruthy();
  });
});
