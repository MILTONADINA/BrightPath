import { describe, it, expect, vi } from 'vitest';
import { render, fireEvent } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, onClick, disabled, type, ...props }: any) => (
    <button onClick={onClick} disabled={disabled} type={type || 'button'} {...props}>{children}</button>
  ),
}));

vi.mock('@/components/ui/input', () => ({
  Input: ({ ...props }: any) => <input data-testid="input" {...props} />,
}));

vi.mock('@/components/ui/label', () => ({
  Label: ({ children, htmlFor }: any) => <label htmlFor={htmlFor}>{children}</label>,
}));

vi.mock('@/components/ui/select', () => ({
  Select: ({ children, value }: any) => (
    <div data-testid="select" data-value={value}>{children}</div>
  ),
  SelectContent: ({ children }: any) => <div data-testid="select-content">{children}</div>,
  SelectItem: ({ children, value }: any) => <div data-value={value}>{children}</div>,
  SelectTrigger: ({ children }: any) => <button type="button">{children}</button>,
  SelectValue: ({ placeholder }: any) => <span>{placeholder}</span>,
}));

import { SetupWizardSchoolForm } from '@/components/auth/SetupWizardSchoolForm';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

const defaultFormData = {
  schoolName: '',
  currency: '',
  schoolType: '',
  institutionLevel: '' as const,
  firstName: '',
  lastName: '',
};

describe('SetupWizardSchoolForm', () => {
  it('renders without crashing', () => {
    const { container } = wrap(
      <SetupWizardSchoolForm
        formData={defaultFormData}
        setFormData={vi.fn()}
        isGroup={false}
        isLoading={false}
        onBack={vi.fn()}
        onSubmit={vi.fn()}
      />
    );
    expect(container).toBeTruthy();
  });

  it('renders First Name label', () => {
    const { getByText } = wrap(
      <SetupWizardSchoolForm
        formData={defaultFormData}
        setFormData={vi.fn()}
        isGroup={false}
        isLoading={false}
        onBack={vi.fn()}
        onSubmit={vi.fn()}
      />
    );
    expect(getByText('First Name')).toBeTruthy();
  });

  it('renders Last Name label', () => {
    const { getByText } = wrap(
      <SetupWizardSchoolForm
        formData={defaultFormData}
        setFormData={vi.fn()}
        isGroup={false}
        isLoading={false}
        onBack={vi.fn()}
        onSubmit={vi.fn()}
      />
    );
    expect(getByText('Last Name')).toBeTruthy();
  });

  it('renders School Name field when isGroup is false', () => {
    const { getByText } = wrap(
      <SetupWizardSchoolForm
        formData={defaultFormData}
        setFormData={vi.fn()}
        isGroup={false}
        isLoading={false}
        onBack={vi.fn()}
        onSubmit={vi.fn()}
      />
    );
    expect(getByText('School Name')).toBeTruthy();
  });

  it('does not render School Name field when isGroup is true', () => {
    const { queryByText } = wrap(
      <SetupWizardSchoolForm
        formData={defaultFormData}
        setFormData={vi.fn()}
        isGroup={true}
        isLoading={false}
        onBack={vi.fn()}
        onSubmit={vi.fn()}
      />
    );
    expect(queryByText('School Name')).toBeNull();
  });

  it('renders School Type select when isGroup is false', () => {
    const { getByText } = wrap(
      <SetupWizardSchoolForm
        formData={defaultFormData}
        setFormData={vi.fn()}
        isGroup={false}
        isLoading={false}
        onBack={vi.fn()}
        onSubmit={vi.fn()}
      />
    );
    expect(getByText('School Type')).toBeTruthy();
  });

  it('renders Back button', () => {
    const { getByText } = wrap(
      <SetupWizardSchoolForm
        formData={defaultFormData}
        setFormData={vi.fn()}
        isGroup={false}
        isLoading={false}
        onBack={vi.fn()}
        onSubmit={vi.fn()}
      />
    );
    expect(getByText('Back')).toBeTruthy();
  });

  it('renders Complete Setup button', () => {
    const { getByText } = wrap(
      <SetupWizardSchoolForm
        formData={defaultFormData}
        setFormData={vi.fn()}
        isGroup={false}
        isLoading={false}
        onBack={vi.fn()}
        onSubmit={vi.fn()}
      />
    );
    expect(getByText('Complete Setup')).toBeTruthy();
  });

  it('renders Setting up... when isLoading is true', () => {
    const { getByText } = wrap(
      <SetupWizardSchoolForm
        formData={defaultFormData}
        setFormData={vi.fn()}
        isGroup={false}
        isLoading={true}
        onBack={vi.fn()}
        onSubmit={vi.fn()}
      />
    );
    expect(getByText('Setting up...')).toBeTruthy();
  });

  it('submit button is disabled when isLoading is true', () => {
    const { getByText } = wrap(
      <SetupWizardSchoolForm
        formData={defaultFormData}
        setFormData={vi.fn()}
        isGroup={false}
        isLoading={true}
        onBack={vi.fn()}
        onSubmit={vi.fn()}
      />
    );
    const btn = getByText('Setting up...').closest('button');
    expect(btn?.disabled).toBe(true);
  });

  it('calls onBack when Back button is clicked', () => {
    const onBack = vi.fn();
    const { getByText } = wrap(
      <SetupWizardSchoolForm
        formData={defaultFormData}
        setFormData={vi.fn()}
        isGroup={false}
        isLoading={false}
        onBack={onBack}
        onSubmit={vi.fn()}
      />
    );
    fireEvent.click(getByText('Back'));
    expect(onBack).toHaveBeenCalled();
  });

  it('shows school type options like Primary School', () => {
    const { getByText } = wrap(
      <SetupWizardSchoolForm
        formData={defaultFormData}
        setFormData={vi.fn()}
        isGroup={false}
        isLoading={false}
        onBack={vi.fn()}
        onSubmit={vi.fn()}
      />
    );
    expect(getByText('Primary School')).toBeTruthy();
  });
});
