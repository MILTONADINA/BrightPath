import { describe, it, expect, vi } from 'vitest';
import { render, fireEvent } from '@testing-library/react';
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
// Modelled on the real Switch contract: `onCheckedChange` is NOT a DOM handler,
// so it must be wired explicitly for a click to be observable.
vi.mock('@/components/ui/switch', () => ({
  Switch: ({ checked, disabled, onCheckedChange }: any) => (
    <button
      role="switch"
      aria-checked={!!checked}
      disabled={!!disabled}
      onClick={() => onCheckedChange?.(!checked)}
    />
  ),
}));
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

// F0308 — secrets are write-only, so a configured tenant's secret inputs are
// ALWAYS blank. Gating the enable switch / test button on those blanks made both
// controls permanently dead for exactly the tenants collecting real money.
describe('IntegrationsMpesaConfig — controls stay usable when secrets are write-only', () => {
  const configuredBlankSecrets = {
    shortcode: '174379',
    consumer_key: 'ck-stored',
    consumer_secret: '',
    passkey: '',
    is_sandbox: false,
    is_enabled: false,
  };

  const renderCard = (props: Partial<React.ComponentProps<typeof MpesaConfigCard>> = {}) => {
    const configRef = React.createRef<HTMLDivElement>();
    return wrap(
      <MpesaConfigCard
        configRef={configRef}
        mpesaForm={defaultForm}
        onFormChange={vi.fn()}
        isLoading={false}
        isTestingConnection={false}
        isSaving={false}
        onTestConnection={vi.fn()}
        onSaveConfiguration={vi.fn()}
        {...props}
      />
    );
  };

  it('REGRESSION: lets a configured tenant toggle "Enable M-Pesa Payments" with blank secret inputs', () => {
    const onFormChange = vi.fn();
    const { getAllByRole } = renderCard({
      mpesaForm: configuredBlankSecrets,
      isConfigured: true,
      onFormChange,
    });
    const switches = getAllByRole('switch');
    expect(switches.length).toBe(2); // sandbox + enable
    const enableSwitch = switches[1];
    expect(enableSwitch).not.toBeDisabled();

    fireEvent.click(enableSwitch);
    expect(onFormChange).toHaveBeenCalledTimes(1);
    expect(onFormChange).toHaveBeenCalledWith(
      expect.objectContaining({ is_enabled: true, consumer_key: 'ck-stored' })
    );
  });

  it('REGRESSION: lets a configured tenant run Test Connection with blank secret inputs', () => {
    const { getByText } = renderCard({ mpesaForm: configuredBlankSecrets, isConfigured: true });
    expect(getByText('Test Connection').closest('button')).not.toBeDisabled();
  });

  it('PRESERVATION: still blocks enabling during first-time setup before credentials are entered', () => {
    const onFormChange = vi.fn();
    const { getAllByRole } = renderCard({ isConfigured: false, onFormChange });
    const enableSwitch = getAllByRole('switch')[1];
    expect(enableSwitch).toBeDisabled();
    fireEvent.click(enableSwitch);
    expect(onFormChange).not.toHaveBeenCalled();
  });

  it('PRESERVATION: a first-time setup with every field filled can be enabled without isConfigured', () => {
    const onFormChange = vi.fn();
    const { getAllByRole } = renderCard({
      mpesaForm: {
        shortcode: '111222',
        consumer_key: 'ck-new',
        consumer_secret: 'cs-new',
        passkey: 'pk-new',
        is_sandbox: true,
        is_enabled: false,
      },
      isConfigured: false,
      onFormChange,
    });
    const enableSwitch = getAllByRole('switch')[1];
    expect(enableSwitch).not.toBeDisabled();
    fireEvent.click(enableSwitch);
    expect(onFormChange).toHaveBeenCalledWith(
      expect.objectContaining({ is_enabled: true, shortcode: '111222' })
    );
  });
});
