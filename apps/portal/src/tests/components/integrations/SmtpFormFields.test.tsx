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
  Input: ({ value, onChange, placeholder, id, type, required, ...props }: any) => (
    <input
      data-testid={`input-${id}`}
      value={value}
      onChange={onChange}
      placeholder={placeholder}
      id={id}
      type={type || 'text'}
      required={required}
      {...props}
    />
  ),
}));

vi.mock('@/components/ui/label', () => ({
  Label: ({ children, htmlFor, ...props }: any) => <label htmlFor={htmlFor} {...props}>{children}</label>,
}));

vi.mock('@/components/ui/switch', () => ({
  Switch: ({ checked, onCheckedChange, id, ...props }: any) => (
    <input
      type="checkbox"
      data-testid={`switch-${id}`}
      checked={checked}
      onChange={(e) => onCheckedChange?.(e.target.checked)}
      id={id}
      {...props}
    />
  ),
}));

vi.mock('@/components/ui/alert', () => ({
  Alert: ({ children, ...props }: any) => <div data-testid="alert" {...props}>{children}</div>,
  AlertDescription: ({ children, ...props }: any) => <div {...props}>{children}</div>,
}));

import { SmtpFormFields } from '@/components/integrations/SmtpFormFields';

const makeQC = () => new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={makeQC()}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

const defaultFormData = {
  provider: 'smtp',
  smtp_host: '',
  smtp_port: 587,
  smtp_username: '',
  smtp_password: '',
  from_email: '',
  from_name: '',
  use_tls: true,
  use_ssl: false,
  is_enabled: false,
};

describe('SmtpFormFields', () => {
  it('renders without crashing', () => {
    const { container } = wrap(<SmtpFormFields formData={defaultFormData} onChange={vi.fn()} />);
    expect(container).toBeTruthy();
  });

  it('renders info alert about SMTP services', () => {
    wrap(<SmtpFormFields formData={defaultFormData} onChange={vi.fn()} />);
    expect(screen.getByTestId('alert')).toBeDefined();
    expect(screen.getByText(/SendGrid|Mailgun|Amazon SES/i)).toBeDefined();
  });

  it('renders smtp_host input', () => {
    wrap(<SmtpFormFields formData={defaultFormData} onChange={vi.fn()} />);
    expect(screen.getByTestId('input-smtp_host')).toBeDefined();
  });

  it('renders smtp_port input', () => {
    wrap(<SmtpFormFields formData={defaultFormData} onChange={vi.fn()} />);
    expect(screen.getByTestId('input-smtp_port')).toBeDefined();
  });

  it('renders from_email input', () => {
    wrap(<SmtpFormFields formData={defaultFormData} onChange={vi.fn()} />);
    expect(screen.getByTestId('input-from_email')).toBeDefined();
  });

  it('renders smtp_username input', () => {
    wrap(<SmtpFormFields formData={defaultFormData} onChange={vi.fn()} />);
    expect(screen.getByTestId('input-smtp_username')).toBeDefined();
  });

  it('renders smtp_password input', () => {
    wrap(<SmtpFormFields formData={defaultFormData} onChange={vi.fn()} />);
    expect(screen.getByTestId('input-smtp_password')).toBeDefined();
  });

  it('renders from_name input', () => {
    wrap(<SmtpFormFields formData={defaultFormData} onChange={vi.fn()} />);
    expect(screen.getByTestId('input-from_name')).toBeDefined();
  });

  it('renders TLS switch', () => {
    wrap(<SmtpFormFields formData={defaultFormData} onChange={vi.fn()} />);
    expect(screen.getByTestId('switch-use_tls')).toBeDefined();
  });

  it('renders SSL switch', () => {
    wrap(<SmtpFormFields formData={defaultFormData} onChange={vi.fn()} />);
    expect(screen.getByTestId('switch-use_ssl')).toBeDefined();
  });

  it('renders Enable Email Service switch', () => {
    wrap(<SmtpFormFields formData={defaultFormData} onChange={vi.fn()} />);
    expect(screen.getByTestId('switch-is_enabled')).toBeDefined();
  });

  it('calls onChange when smtp_host changes', () => {
    const onChange = vi.fn();
    wrap(<SmtpFormFields formData={defaultFormData} onChange={onChange} />);
    fireEvent.change(screen.getByTestId('input-smtp_host'), { target: { value: 'smtp.gmail.com' } });
    expect(onChange).toHaveBeenCalledWith(expect.objectContaining({ smtp_host: 'smtp.gmail.com' }));
  });

  it('calls onChange when from_email changes', () => {
    const onChange = vi.fn();
    wrap(<SmtpFormFields formData={defaultFormData} onChange={onChange} />);
    fireEvent.change(screen.getByTestId('input-from_email'), { target: { value: 'noreply@school.edu' } });
    expect(onChange).toHaveBeenCalledWith(expect.objectContaining({ from_email: 'noreply@school.edu' }));
  });

  it('calls onChange when TLS switch toggled', () => {
    const onChange = vi.fn();
    wrap(<SmtpFormFields formData={defaultFormData} onChange={onChange} />);
    fireEvent.click(screen.getByTestId('switch-use_tls'));
    expect(onChange).toHaveBeenCalled();
  });
});
