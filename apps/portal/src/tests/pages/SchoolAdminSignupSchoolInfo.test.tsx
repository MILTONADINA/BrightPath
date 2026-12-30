import { describe, it, expect, vi } from 'vitest';
import { fireEvent, render } from '@testing-library/react';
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

vi.mock('@/lib/constants/countryMappings', () => ({
  AFRICAN_COUNTRY_MAPPINGS: {
    KE: { code: 'KE', name: 'Kenya', currency: 'KES', timezone: 'Africa/Nairobi' },
  },
  getCurrencyForCountry: (_code: string) => 'KES',
  getCountryPreset: (_code: string) => ({ name: 'Kenya' }),
  getTimezoneForCountry: (_code: string) => 'Africa/Nairobi',
}));

vi.mock('@/pages/hooks/useSchoolAdminSignup', () => ({
  useSchoolAdminSignup: () => ({
    formData: { firstName: '', lastName: '', email: '', password: '', confirmPassword: '', schoolName: '', schoolType: '', country: '' },
    setFormData: vi.fn(),
    errors: {},
    isLoading: false,
  }),
}));

vi.mock('@mui/material/Box', () => ({ default: ({ children, component, ...props }: any) => { const Tag = component || 'div'; return <Tag {...props}>{children}</Tag>; } }));
vi.mock('@mui/material/TextField', () => ({ default: ({ label, select, children, ...props }: any) => select ? <select aria-label={label} {...props}>{children}</select> : <input aria-label={label} {...props} /> }));
vi.mock('@mui/material/MenuItem', () => ({ default: ({ children, ...props }: any) => <option {...props}>{children}</option> }));
vi.mock('@mui/material/Typography', () => ({ default: ({ children, component, variant, ...props }: any) => { const Tag = component || 'p'; return <Tag {...props}>{children}</Tag>; } }));

import { SchoolAdminSignupSchoolInfo } from '@/pages/SchoolAdminSignupSchoolInfo';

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

describe('SchoolAdminSignupSchoolInfo', () => {
  it('marks the school name required with its error, writes the typed school name and hides the country preview until a country is chosen', () => {
    const setFormData = vi.fn();
    const { getByRole, queryByText } = wrap(
      <SchoolAdminSignupSchoolInfo
        formData={baseFormData as any}
        setFormData={setFormData}
        errors={{ schoolName: 'School name is required' }}
      />
    );
    const name = getByRole('textbox', { name: /School name/ });
    expect(name).toBeRequired();
    expect(name).toHaveAttribute('helpertext', 'School name is required');
    expect(queryByText('Currency')).toBeNull();

    fireEvent.change(name, { target: { value: 'Green Valley High' } });
    expect(setFormData).toHaveBeenCalledWith({ ...baseFormData, schoolName: 'Green Valley High' });
  });

  it('previews the currency, timezone and detected country for the selected country', () => {
    const { getByText } = wrap(
      <SchoolAdminSignupSchoolInfo
        formData={{ ...baseFormData, country: 'KE' } as any}
        setFormData={vi.fn()}
        errors={{}}
      />
    );
    expect(getByText('Currency')).toBeInTheDocument();
    expect(getByText('KES')).toBeInTheDocument();
    expect(getByText('Africa/Nairobi')).toBeInTheDocument();
    expect(getByText('Auto-detected: Kenya')).toBeInTheDocument();
  });
});
