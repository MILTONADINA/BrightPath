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
  useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1' }, isLoading: false, user: { id: 'u1' } }),
}));

vi.mock('@/lib/production-logger', () => ({
  prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() },
}));

vi.mock('@/components/ui/input', () => ({
  Input: ({ value, onChange, placeholder, id, type, maxLength, required, ...props }: any) => (
    <input
      data-testid={`input-${id}`}
      value={value}
      onChange={onChange}
      placeholder={placeholder}
      id={id}
      type={type || 'text'}
      maxLength={maxLength}
      required={required}
      {...props}
    />
  ),
}));

vi.mock('@/components/ui/label', () => ({
  Label: ({ children, htmlFor, ...props }: any) => <label htmlFor={htmlFor} {...props}>{children}</label>,
}));

import { AfricasTalkingFields, TwilioFields } from '@/components/integrations/SMSProviderFields';

const makeQC = () => new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={makeQC()}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

const defaultFormData = {
  provider: 'africas_talking',
  api_key: '',
  username: '',
  sender_id: '',
  account_sid: '',
  auth_token: '',
  is_enabled: false,
  is_sandbox: true,
};

describe('AfricasTalkingFields', () => {
  it('renders without crashing', () => {
    const { container } = wrap(<AfricasTalkingFields formData={defaultFormData} setFormData={vi.fn()} />);
    expect(container).toBeTruthy();
  });

  it('renders username input', () => {
    wrap(<AfricasTalkingFields formData={defaultFormData} setFormData={vi.fn()} />);
    expect(screen.getByTestId('input-username')).toBeDefined();
  });

  it('renders api_key input', () => {
    wrap(<AfricasTalkingFields formData={defaultFormData} setFormData={vi.fn()} />);
    expect(screen.getByTestId('input-api_key')).toBeDefined();
  });

  it('renders sender_id input', () => {
    wrap(<AfricasTalkingFields formData={defaultFormData} setFormData={vi.fn()} />);
    expect(screen.getByTestId('input-sender_id')).toBeDefined();
  });

  it('calls setFormData when username changes', () => {
    const setFormData = vi.fn();
    wrap(<AfricasTalkingFields formData={defaultFormData} setFormData={setFormData} />);
    fireEvent.change(screen.getByTestId('input-username'), { target: { value: 'myuser' } });
    expect(setFormData).toHaveBeenCalledWith(expect.objectContaining({ username: 'myuser' }));
  });

  it('calls setFormData when api_key changes', () => {
    const setFormData = vi.fn();
    wrap(<AfricasTalkingFields formData={defaultFormData} setFormData={setFormData} />);
    fireEvent.change(screen.getByTestId('input-api_key'), { target: { value: 'mykey' } });
    expect(setFormData).toHaveBeenCalledWith(expect.objectContaining({ api_key: 'mykey' }));
  });

  it('renders Africa\'s Talking username label', () => {
    wrap(<AfricasTalkingFields formData={defaultFormData} setFormData={vi.fn()} />);
    expect(screen.getByText(/Username/i)).toBeDefined();
  });
});

describe('TwilioFields', () => {
  it('renders without crashing', () => {
    const { container } = wrap(<TwilioFields formData={defaultFormData} setFormData={vi.fn()} />);
    expect(container).toBeTruthy();
  });

  it('renders account_sid input', () => {
    wrap(<TwilioFields formData={defaultFormData} setFormData={vi.fn()} />);
    expect(screen.getByTestId('input-account_sid')).toBeDefined();
  });

  it('renders auth_token input', () => {
    wrap(<TwilioFields formData={defaultFormData} setFormData={vi.fn()} />);
    expect(screen.getByTestId('input-auth_token')).toBeDefined();
  });

  it('renders phone number (sender_id) input', () => {
    wrap(<TwilioFields formData={defaultFormData} setFormData={vi.fn()} />);
    // sender_id is used for phone number in TwilioFields
    const inputs = screen.getAllByTestId('input-sender_id');
    expect(inputs.length).toBeGreaterThan(0);
  });

  it('calls setFormData when account_sid changes', () => {
    const setFormData = vi.fn();
    wrap(<TwilioFields formData={defaultFormData} setFormData={setFormData} />);
    fireEvent.change(screen.getByTestId('input-account_sid'), { target: { value: 'AC123' } });
    expect(setFormData).toHaveBeenCalledWith(expect.objectContaining({ account_sid: 'AC123' }));
  });

  it('calls setFormData when auth_token changes', () => {
    const setFormData = vi.fn();
    wrap(<TwilioFields formData={defaultFormData} setFormData={setFormData} />);
    fireEvent.change(screen.getByTestId('input-auth_token'), { target: { value: 'tok123' } });
    expect(setFormData).toHaveBeenCalledWith(expect.objectContaining({ auth_token: 'tok123' }));
  });

  it('renders Account SID label', () => {
    wrap(<TwilioFields formData={defaultFormData} setFormData={vi.fn()} />);
    // Multiple elements may match — use getAllByText
    const matches = screen.getAllByText(/Account SID/i);
    expect(matches.length).toBeGreaterThan(0);
  });
});
