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
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

vi.mock('@/components/auth/PasswordInput', () => ({ PasswordInput: ({ id, label, ...props }: any) => <input id={id} aria-label={label} {...props} /> }));

vi.mock('@/pages/hooks/useSchoolAdminSignup', () => ({
  useSchoolAdminSignup: () => ({
    formData: { firstName: '', lastName: '', email: '', password: '', confirmPassword: '', schoolName: '', schoolType: '', country: '' },
    setFormData: vi.fn(),
    errors: {},
    isLoading: false,
    handleSignup: vi.fn(),
    navigate: vi.fn(),
  }),
}));

vi.mock('@mui/material/Box', () => ({ default: ({ children, component, ...props }: any) => { const Tag = component || 'div'; return <Tag {...props}>{children}</Tag>; } }));
vi.mock('@mui/material/TextField', () => ({ default: ({ label, ...props }: any) => <input aria-label={label} {...props} /> }));

import { SchoolAdminSignupPersonalInfo } from '@/pages/SchoolAdminSignupPersonalInfo';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

const baseFormData = {
  firstName: '',
  lastName: '',
  email: '',
  password: '',
  confirmPassword: '',
  schoolName: '',
  schoolType: '',
  country: '',
};

describe('SchoolAdminSignupPersonalInfo', () => {
  it('renders without crashing', () => {
    const { container } = wrap(
      <SchoolAdminSignupPersonalInfo
        formData={baseFormData as any}
        setFormData={vi.fn()}
        errors={{}}
      />
    );
    expect(container).toBeTruthy();
  });

  it('renders with errors', () => {
    const { container } = wrap(
      <SchoolAdminSignupPersonalInfo
        formData={baseFormData as any}
        setFormData={vi.fn()}
        errors={{ firstName: 'Required', email: 'Invalid email' }}
      />
    );
    expect(container).toBeTruthy();
  });
});
