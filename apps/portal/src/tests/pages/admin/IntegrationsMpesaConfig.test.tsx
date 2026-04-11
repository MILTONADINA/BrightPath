import { describe, it, expect, vi } from 'vitest';
import { render } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useSearchParams: () => [new URLSearchParams(), vi.fn()], useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1' }, user: { id: 'u1' }, isLoading: false }) }));
vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn(), info: vi.fn() } }));

vi.mock('@/components/ui/card', () => ({
  Card: ({ children, ...p }: any) => <div data-testid="card" {...p}>{children}</div>,
  CardContent: ({ children, ...p }: any) => <div data-testid="cardcontent" {...p}>{children}</div>,
  CardHeader: ({ children, ...p }: any) => <div data-testid="cardheader" {...p}>{children}</div>,
  CardTitle: ({ children, ...p }: any) => <div data-testid="cardtitle" {...p}>{children}</div>,
  CardDescription: ({ children, ...p }: any) => <div data-testid="carddescription" {...p}>{children}</div>,
}));
vi.mock('@/components/ui/button', () => ({ Button: ({ children, ...p }: any) => <button {...p}>{children}</button> }));
vi.mock('@/components/ui/input', () => ({ Input: (p: any) => <input {...p} /> }));
vi.mock('@/components/ui/label', () => ({ Label: ({ children, ...p }: any) => <label {...p}>{children}</label> }));
vi.mock('@/components/ui/switch', () => ({ Switch: (p: any) => <input type="checkbox" role="switch" {...p} /> }));
vi.mock('@/components/shared/LoadingSpinner', () => ({ LoadingSpinner: () => <div data-testid="loadingspinner" /> }));

import { MpesaConfigCard } from '@/pages/admin/IntegrationsMpesaConfig';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

const defaultForm = {
  shortcode: '',
  consumer_key: '',
  consumer_secret: '',
  passkey: '',
  is_sandbox: true,
  is_enabled: false,
};

describe('IntegrationsMpesaConfig — MpesaConfigCard', () => {
  it('renders without crashing', () => {
    const configRef = React.createRef<HTMLDivElement>();
    const { container } = wrap(
      <MpesaConfigCard
        configRef={configRef}
        mpesaForm={defaultForm}
        onFormChange={vi.fn()}
        isLoading={false}
        isTestingConnection={false}
        isSaving={false}
        onTestConnection={vi.fn()}
        onSaveConfiguration={vi.fn()}
      />
    );
    expect(container).toBeTruthy();
  });

  it('shows loading spinner when isLoading is true', () => {
    const configRef = React.createRef<HTMLDivElement>();
    const { getByTestId } = wrap(
      <MpesaConfigCard
        configRef={configRef}
        mpesaForm={defaultForm}
        onFormChange={vi.fn()}
        isLoading={true}
        isTestingConnection={false}
        isSaving={false}
        onTestConnection={vi.fn()}
        onSaveConfiguration={vi.fn()}
      />
    );
    expect(getByTestId('loadingspinner')).toBeTruthy();
  });

  it('renders M-Pesa Configuration heading', () => {
    const configRef = React.createRef<HTMLDivElement>();
    const { getByText } = wrap(
      <MpesaConfigCard
        configRef={configRef}
        mpesaForm={defaultForm}
        onFormChange={vi.fn()}
        isLoading={false}
        isTestingConnection={false}
        isSaving={false}
        onTestConnection={vi.fn()}
        onSaveConfiguration={vi.fn()}
      />
    );
    expect(getByText('M-Pesa Configuration')).toBeTruthy();
  });

  it('renders Test Connection and Save Configuration buttons', () => {
    const configRef = React.createRef<HTMLDivElement>();
    const { getByText } = wrap(
      <MpesaConfigCard
        configRef={configRef}
        mpesaForm={defaultForm}
        onFormChange={vi.fn()}
        isLoading={false}
        isTestingConnection={false}
        isSaving={false}
        onTestConnection={vi.fn()}
        onSaveConfiguration={vi.fn()}
      />
    );
    expect(getByText('Test Connection')).toBeTruthy();
    expect(getByText('Save Configuration')).toBeTruthy();
  });
});
