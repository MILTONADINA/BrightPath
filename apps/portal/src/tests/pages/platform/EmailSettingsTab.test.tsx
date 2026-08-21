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
  CardTitle: ({ children, ...props }: any) => <div data-testid="cardtitle" {...props}>{children}</div>,
}));

vi.mock('@/components/ui/input', () => ({
  Input: ({ children, ...props }: any) => <input data-testid="input" {...props} />
}));

vi.mock('@/components/ui/label', () => ({
  Label: ({ children, ...props }: any) => <label data-testid="label" {...props}>{children}</label>
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, ...props }: any) => <button data-testid="button" {...props}>{children}</button>
}));

vi.mock('@/components/ui/switch', () => ({
  Switch: ({ ...props }: any) => <input type="checkbox" data-testid="switch" {...props} />
}));

vi.mock('@/components/ui/select', () => ({
  Select: ({ children, ...props }: any) => <div data-testid="select" {...props}>{children}</div>,
  SelectContent: ({ children, ...props }: any) => <div data-testid="selectcontent" {...props}>{children}</div>,
  SelectItem: ({ children, ...props }: any) => <div data-testid="selectitem" {...props}>{children}</div>,
  SelectTrigger: ({ children, ...props }: any) => <div data-testid="selecttrigger" {...props}>{children}</div>,
  SelectValue: ({ children, ...props }: any) => <div data-testid="selectvalue" {...props}>{children}</div>,
}));

vi.mock('@/components/ui/alert', () => ({
  Alert: ({ children, ...props }: any) => <div data-testid="alert" {...props}>{children}</div>,
  AlertDescription: ({ children, ...props }: any) => <div data-testid="alertdescription" {...props}>{children}</div>,
}));

import { EmailSettingsTab } from '@/pages/platform/EmailSettingsTab';
import type { EmailSettings } from '@/pages/platform/EmailSettingsTab';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

const defaultSettings: EmailSettings = {
  provider: 'smtp',
  from_email: 'noreply@example.com',
  from_name: 'BrightPath',
  enabled: true,
};

describe('EmailSettingsTab', () => {
  it('renders without crashing', () => {
    const { container } = wrap(
      <EmailSettingsTab
        settings={defaultSettings}
        onSettingsChange={vi.fn()}
        onSave={vi.fn()}
        isSaving={false}
        testEmail=""
        onTestEmailChange={vi.fn()}
        onTestEmail={vi.fn()}
        testingEmail={false}
      />
    );
    expect(container).toBeTruthy();
  });

  it('renders with sendgrid provider', () => {
    const { container } = wrap(
      <EmailSettingsTab
        settings={{ ...defaultSettings, provider: 'sendgrid', enabled: false }}
        onSettingsChange={vi.fn()}
        onSave={vi.fn()}
        isSaving={false}
        testEmail="test@test.com"
        onTestEmailChange={vi.fn()}
        onTestEmail={vi.fn()}
        testingEmail={false}
      />
    );
    expect(container).toBeTruthy();
  });

  it('renders with isSaving true', () => {
    const { container } = wrap(
      <EmailSettingsTab
        settings={defaultSettings}
        onSettingsChange={vi.fn()}
        onSave={vi.fn()}
        isSaving={true}
        testEmail=""
        onTestEmailChange={vi.fn()}
        onTestEmail={vi.fn()}
        testingEmail={true}
      />
    );
    expect(container).toBeTruthy();
  });
});
