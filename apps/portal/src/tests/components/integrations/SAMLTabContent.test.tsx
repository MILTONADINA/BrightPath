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
  Input: ({ value, onChange, placeholder, id, required, ...props }: any) => (
    <input data-testid={`input-${id}`} value={value} onChange={onChange} placeholder={placeholder} id={id} required={required} {...props} />
  ),
}));

vi.mock('@/components/ui/label', () => ({
  Label: ({ children, htmlFor, ...props }: any) => <label htmlFor={htmlFor} {...props}>{children}</label>,
}));

vi.mock('@/components/ui/switch', () => ({
  Switch: ({ checked, onCheckedChange, ...props }: any) => (
    <input type="checkbox" data-testid="saml-switch" checked={checked} onChange={(e) => onCheckedChange?.(e.target.checked)} {...props} />
  ),
}));

vi.mock('@/components/ui/textarea', () => ({
  Textarea: ({ value, onChange, placeholder, id, rows, ...props }: any) => (
    <textarea data-testid={`textarea-${id}`} value={value} onChange={onChange} placeholder={placeholder} id={id} rows={rows} {...props} />
  ),
}));

vi.mock('@/components/ui/alert', () => ({
  Alert: ({ children, ...props }: any) => <div data-testid="alert" {...props}>{children}</div>,
  AlertDescription: ({ children, ...props }: any) => <div data-testid="alert-description" {...props}>{children}</div>,
}));

import { SAMLTabContent } from '@/components/integrations/SAMLTabContent';

const makeQC = () => new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={makeQC()}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

const defaultFormData = {
  entity_id: '',
  sso_url: '',
  certificate: '',
  attribute_mapping: '{}',
  is_enabled: false,
};

describe('SAMLTabContent', () => {
  it('renders without crashing', () => {
    const { container } = wrap(<SAMLTabContent formData={defaultFormData} onChange={vi.fn()} />);
    expect(container).toBeTruthy();
  });

  it('renders the info alert', () => {
    wrap(<SAMLTabContent formData={defaultFormData} onChange={vi.fn()} />);
    expect(screen.getAllByTestId('alert').length).toBeGreaterThan(0);
  });

  it('renders Entity ID input', () => {
    wrap(<SAMLTabContent formData={defaultFormData} onChange={vi.fn()} />);
    expect(screen.getByTestId('input-saml-entity-id')).toBeDefined();
  });

  it('renders SSO URL input', () => {
    wrap(<SAMLTabContent formData={defaultFormData} onChange={vi.fn()} />);
    expect(screen.getByTestId('input-saml-sso-url')).toBeDefined();
  });

  it('renders Certificate textarea', () => {
    wrap(<SAMLTabContent formData={defaultFormData} onChange={vi.fn()} />);
    expect(screen.getByTestId('textarea-saml-certificate')).toBeDefined();
  });

  it('renders Attribute Mapping textarea', () => {
    wrap(<SAMLTabContent formData={defaultFormData} onChange={vi.fn()} />);
    expect(screen.getByTestId('textarea-saml-attribute-mapping')).toBeDefined();
  });

  it('renders Enable SAML SSO label', () => {
    wrap(<SAMLTabContent formData={defaultFormData} onChange={vi.fn()} />);
    expect(screen.getByText('Enable SAML SSO')).toBeDefined();
  });

  it('calls onChange when entity_id input changes', () => {
    const onChange = vi.fn();
    wrap(<SAMLTabContent formData={defaultFormData} onChange={onChange} />);
    fireEvent.change(screen.getByTestId('input-saml-entity-id'), { target: { value: 'https://idp.example.com' } });
    expect(onChange).toHaveBeenCalledWith(expect.objectContaining({ entity_id: 'https://idp.example.com' }));
  });

  it('calls onChange when sso_url changes', () => {
    const onChange = vi.fn();
    wrap(<SAMLTabContent formData={defaultFormData} onChange={onChange} />);
    fireEvent.change(screen.getByTestId('input-saml-sso-url'), { target: { value: 'https://idp.example.com/sso' } });
    expect(onChange).toHaveBeenCalledWith(expect.objectContaining({ sso_url: 'https://idp.example.com/sso' }));
  });

  it('shows SAML enabled alert when is_enabled is true', () => {
    const enabledFormData = { ...defaultFormData, is_enabled: true };
    wrap(<SAMLTabContent formData={enabledFormData} onChange={vi.fn()} />);
    expect(screen.getByText(/SAML SSO is enabled/i)).toBeDefined();
  });

  it('does not show enabled alert when is_enabled is false', () => {
    wrap(<SAMLTabContent formData={defaultFormData} onChange={vi.fn()} />);
    expect(screen.queryByText(/SAML SSO is enabled/i)).toBeNull();
  });

  it('calls onChange when switch toggled', () => {
    const onChange = vi.fn();
    wrap(<SAMLTabContent formData={defaultFormData} onChange={onChange} />);
    const checkbox = screen.getByTestId('saml-switch');
    fireEvent.click(checkbox);
    expect(onChange).toHaveBeenCalled();
  });
});
