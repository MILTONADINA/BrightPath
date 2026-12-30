import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, isLoading: false, user: { id: 'u1' } }),
}));

vi.mock('@/lib/production-logger', () => ({
  prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() },
}));

vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn(), info: vi.fn() } }));

vi.mock('@/components/ui/input', () => ({
  Input: ({ value, onChange, placeholder, type, ...props }: any) => (
    <input data-testid="input" value={value} onChange={onChange} placeholder={placeholder} type={type || 'text'} {...props} />
  ),
}));

vi.mock('@/components/ui/label', () => ({
  Label: ({ children, ...props }: any) => <label {...props}>{children}</label>,
}));

vi.mock('@/components/ui/switch', () => ({
  Switch: ({ checked, onCheckedChange, ...props }: any) => (
    <input type="checkbox" checked={checked} onChange={(e) => onCheckedChange(e.target.checked)} {...props} />
  ),
}));

vi.mock('@/components/ui/select', () => ({
  Select: ({ children, value, onValueChange }: any) => (
    <div data-testid="select" data-value={value}>
      <select value={value} onChange={(e) => onValueChange(e.target.value)}>{children}</select>
    </div>
  ),
  SelectContent: ({ children }: any) => <>{children}</>,
  SelectItem: ({ children, value }: any) => <option value={value}>{children}</option>,
  SelectTrigger: ({ children }: any) => <>{children}</>,
  SelectValue: ({ placeholder }: any) => <span>{placeholder}</span>,
}));

vi.mock('@/components/ui/alert', () => ({
  Alert: ({ children, ...props }: any) => <div data-testid="alert" {...props}>{children}</div>,
  AlertDescription: ({ children, ...props }: any) => <div data-testid="alert-description" {...props}>{children}</div>,
}));

import { OAuthTabContent } from '@/components/integrations/OAuthTabContent';

const makeQC = () => new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={makeQC()}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

const defaultFormData = {
  provider: 'google',
  client_id: '',
  client_secret: '',
  redirect_uri: '',
  is_enabled: false,
};

describe('OAuthTabContent', () => {
  it('reflects formData: Google selected, SSO switch off, and emits no change on render', () => {
    const onChange = vi.fn();
    wrap(<OAuthTabContent formData={defaultFormData} onChange={onChange} callbackUrl="https://example.com/callback" />);
    expect(screen.getByRole('combobox')).toHaveValue('google');
    expect(screen.getAllByRole('checkbox')[0]).not.toBeChecked();
    expect(onChange).not.toHaveBeenCalled();
  });

  it('renders info alert with Supabase instructions', () => {
    wrap(<OAuthTabContent formData={defaultFormData} onChange={vi.fn()} callbackUrl="https://example.com/callback" />);
    expect(screen.getAllByTestId('alert').length).toBeGreaterThan(0);
  });

  it('renders callback URL in alert', () => {
    wrap(<OAuthTabContent formData={defaultFormData} onChange={vi.fn()} callbackUrl="https://example.com/callback" />);
    expect(screen.getByText(/https:\/\/example\.com\/callback/i)).toBeDefined();
  });

  it('renders provider select element', () => {
    wrap(<OAuthTabContent formData={defaultFormData} onChange={vi.fn()} callbackUrl="https://example.com/callback" />);
    expect(screen.getByTestId('select')).toBeDefined();
  });

  it('does not show custom OAuth fields when provider is google', () => {
    wrap(<OAuthTabContent formData={defaultFormData} onChange={vi.fn()} callbackUrl="https://example.com/callback" />);
    expect(screen.queryByPlaceholderText('Enter OAuth Client ID')).toBeNull();
  });

  it('shows custom OAuth fields when provider is custom', () => {
    const customFormData = { ...defaultFormData, provider: 'custom' };
    wrap(<OAuthTabContent formData={customFormData} onChange={vi.fn()} callbackUrl="https://example.com/callback" />);
    expect(screen.getByPlaceholderText('Enter OAuth Client ID')).toBeDefined();
  });

  it('calls onChange when provider changes', () => {
    const onChange = vi.fn();
    wrap(<OAuthTabContent formData={defaultFormData} onChange={onChange} callbackUrl="https://example.com/callback" />);
    const select = screen.getByRole('combobox');
    fireEvent.change(select, { target: { value: 'microsoft' } });
    expect(onChange).toHaveBeenCalled();
  });

  it('renders Enable OAuth SSO switch', () => {
    wrap(<OAuthTabContent formData={defaultFormData} onChange={vi.fn()} callbackUrl="https://example.com/callback" />);
    expect(screen.getByText('Enable OAuth SSO')).toBeDefined();
  });

  it('shows enabled alert when is_enabled is true', () => {
    const enabledFormData = { ...defaultFormData, is_enabled: true };
    wrap(<OAuthTabContent formData={enabledFormData} onChange={vi.fn()} callbackUrl="https://example.com/callback" />);
    expect(screen.getByText(/OAuth SSO is enabled/i)).toBeDefined();
  });

  it('does not show enabled alert when is_enabled is false', () => {
    wrap(<OAuthTabContent formData={defaultFormData} onChange={vi.fn()} callbackUrl="https://example.com/callback" />);
    expect(screen.queryByText(/OAuth SSO is enabled/i)).toBeNull();
  });

  it('calls onChange when switch toggled', () => {
    const onChange = vi.fn();
    wrap(<OAuthTabContent formData={defaultFormData} onChange={onChange} callbackUrl="https://example.com/callback" />);
    const checkbox = screen.getAllByRole('checkbox')[0];
    fireEvent.click(checkbox);
    expect(onChange).toHaveBeenCalled();
  });
});
