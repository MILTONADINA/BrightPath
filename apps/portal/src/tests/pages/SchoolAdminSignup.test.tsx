import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, fireEvent } from '@testing-library/react';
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

vi.mock('@/components/admin/CleanupTestUsers', () => ({ CleanupTestUsers: () => <div>CleanupTestUsers</div> }));
vi.mock('@/components/auth/PasswordInput', () => ({ PasswordInput: ({ id, label, ...props }: any) => <input id={id} aria-label={label} {...props} /> }));

// Mock the hooks/useSchoolAdminSignup relative path
const signup = vi.hoisted(() => ({
  setupType: 'standalone' as 'standalone' | 'group',
  isLoading: false,
  errors: {} as Record<string, string>,
  setFormData: vi.fn(),
  handleSignup: vi.fn((e: { preventDefault: () => void }) => e.preventDefault()),
}));
vi.mock('@/pages/hooks/useSchoolAdminSignup', () => ({
  useSchoolAdminSignup: () => ({
    setupType: signup.setupType,
    setSetupType: vi.fn(),
    formData: { fullName: 'Amina Yusuf', email: '', password: '', schoolName: '', country: '', schoolLevel: '', acceptedTerms: false },
    setFormData: signup.setFormData,
    isLoading: signup.isLoading,
    errors: signup.errors,
    handleSocialSignup: vi.fn(),
    handleSignup: signup.handleSignup,
    navigate: vi.fn(),
  }),
}));

vi.mock('@/pages/SignupSocialButtons', () => ({
  SignupSocialButtons: () => <div>SignupSocialButtons</div>,
  SCHOOL_LEVELS: [{ value: 'primary', label: 'Primary' }],
  COUNTRIES: [{ code: 'KE', name: 'Kenya' }],
}));

vi.mock('@mui/icons-material/School', () => ({ default: (props: any) => <svg {...props} /> }));
vi.mock('@mui/material/CircularProgress', () => ({ default: (props: any) => <span {...props} /> }));
vi.mock('@mui/material/Box', () => ({ default: ({ children, component, ...props }: any) => { const Tag = component || 'div'; return <Tag {...props}>{children}</Tag>; } }));
vi.mock('@mui/material/Typography', () => ({ default: ({ children, component, variant, ...props }: any) => { const Tag = component || 'p'; return <Tag {...props}>{children}</Tag>; } }));
vi.mock('@mui/material/TextField', () => ({ default: ({ label, select, children, ...props }: any) => select ? <select aria-label={label} {...props}>{children}</select> : <input aria-label={label} {...props} /> }));
vi.mock('@mui/material/Button', () => ({ default: ({ children, ...props }: any) => <button {...props}>{children}</button> }));
vi.mock('@mui/material/Radio', () => ({ default: (props: any) => <input type="radio" {...props} /> }));
vi.mock('@mui/material/RadioGroup', () => ({ default: ({ children, ...props }: any) => <div {...props}>{children}</div> }));
vi.mock('@mui/material/FormControlLabel', () => ({ default: ({ label, control }: any) => <label>{label}{control}</label> }));
vi.mock('@mui/material/FormControl', () => ({ default: ({ children, ...props }: any) => <div {...props}>{children}</div> }));
vi.mock('@mui/material/FormLabel', () => ({ default: ({ children, ...props }: any) => <label {...props}>{children}</label> }));
vi.mock('@mui/material/MenuItem', () => ({ default: ({ children, ...props }: any) => <option {...props}>{children}</option> }));
vi.mock('@mui/material/Paper', () => ({ default: ({ children, ...props }: any) => <div {...props}>{children}</div> }));
vi.mock('@mui/material/Link', () => ({ default: ({ children, component: Comp, ...props }: any) => { if (Comp) return <Comp {...props}>{children}</Comp>; return <a {...props}>{children}</a>; } }));

import SchoolAdminSignup from '@/pages/SchoolAdminSignup';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('SchoolAdminSignup', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    signup.setupType = 'standalone';
    signup.isLoading = false;
    signup.errors = {};
  });

  it('shows the standalone signup form fields and submits through the signup hook', () => {
    const { getByLabelText, getByRole, container } = wrap(<SchoolAdminSignup />);
    expect(getByLabelText('Full Name')).toHaveValue('Amina Yusuf');
    expect(getByLabelText('Email')).toBeInTheDocument();
    expect(getByLabelText('School Name')).toBeInTheDocument();
    expect(getByRole('option', { name: 'Kenya' })).toBeInTheDocument();
    expect(getByRole('option', { name: 'Primary' })).toBeInTheDocument();
    const form = container.querySelector('form');
    expect(form).not.toBeNull();
    expect(container.querySelector('button[type="submit"]')).toHaveTextContent('Create My School');
    fireEvent.submit(form as HTMLFormElement);
    expect(signup.handleSignup).toHaveBeenCalledTimes(1);
  });

  it('reports field edits to the hook with the merged form data', () => {
    const { getByLabelText } = wrap(<SchoolAdminSignup />);
    fireEvent.change(getByLabelText('Email'), { target: { value: 'head@school.ke' } });
    expect(signup.setFormData).toHaveBeenCalledWith(expect.objectContaining({ fullName: 'Amina Yusuf', email: 'head@school.ke' }));
  });

  it('asks for an Organization Name when setting up a group of schools', () => {
    signup.setupType = 'group';
    const { getByLabelText, queryByLabelText } = wrap(<SchoolAdminSignup />);
    expect(getByLabelText('Organization Name')).toBeInTheDocument();
    expect(queryByLabelText('School Name')).toBeNull();
  });

  it('disables the submit button while the signup is in flight', () => {
    signup.isLoading = true;
    const { container } = wrap(<SchoolAdminSignup />);
    const submit = container.querySelector('button[type="submit"]');
    expect(submit).toBeDisabled();
    expect(submit).toHaveTextContent('Creating your school...');
  });
});
