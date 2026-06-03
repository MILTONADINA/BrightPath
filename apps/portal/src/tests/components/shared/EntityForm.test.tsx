import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}) };
});

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1' }, roles: [], hasRole: () => false, isLoading: false }),
}));

vi.mock('@/lib/production-logger', () => ({
  prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() },
}));

vi.mock('sonner', () => ({ toast: { error: vi.fn(), success: vi.fn(), info: vi.fn() } }));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, onClick, type, disabled, ...props }: any) => (
    <button onClick={onClick} type={type} disabled={disabled} data-testid="button" {...props}>{children}</button>
  ),
}));

vi.mock('@/components/ui/form', () => ({
  Form: ({ children }: any) => <div data-testid="form-wrapper">{children}</div>,
  FormField: ({ render: renderFn }: any) => renderFn ? renderFn({ field: {} }) : null,
  FormItem: ({ children }: any) => <div>{children}</div>,
  FormLabel: ({ children }: any) => <label>{children}</label>,
  FormControl: ({ children }: any) => <div>{children}</div>,
  FormMessage: () => <span />,
}));

vi.mock('@/components/ui/card', () => ({
  Card: ({ children, ...props }: any) => <div data-testid="card" {...props}>{children}</div>,
  CardContent: ({ children, ...props }: any) => <div data-testid="card-content" {...props}>{children}</div>,
  CardHeader: ({ children, ...props }: any) => <div data-testid="card-header" {...props}>{children}</div>,
  CardTitle: ({ children, ...props }: any) => <div data-testid="card-title" {...props}>{children}</div>,
  CardDescription: ({ children, ...props }: any) => <div data-testid="card-description" {...props}>{children}</div>,
  CardFooter: ({ children, ...props }: any) => <div data-testid="card-footer" {...props}>{children}</div>,
}));

import { EntityForm, InlineEntityForm, MultiStepEntityForm } from '@/components/shared/EntityForm';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) =>
  render(<QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>);

const makeForm = (overrides: any = {}) => ({
  handleSubmit: (fn: any) => (e: any) => { e?.preventDefault?.(); fn({}); },
  formState: { isSubmitting: false, errors: {} },
  register: () => ({}),
  ...overrides,
});

describe('EntityForm', () => {
  it('renders card with title', () => {
    wrap(<EntityForm form={makeForm()} onSubmit={vi.fn()} title="My Form"><div>content</div></EntityForm>);
    expect(screen.getByTestId('card')).toBeTruthy();
    expect(screen.getByText('My Form')).toBeTruthy();
  });

  it('renders description when provided', () => {
    wrap(<EntityForm form={makeForm()} onSubmit={vi.fn()} title="T" description="Some description"><div /></EntityForm>);
    expect(screen.getByText('Some description')).toBeTruthy();
  });

  it('renders children content', () => {
    wrap(<EntityForm form={makeForm()} onSubmit={vi.fn()} title="T"><span data-testid="child">child</span></EntityForm>);
    expect(screen.getByTestId('child')).toBeTruthy();
  });

  it('shows loading spinner when isLoading', () => {
    wrap(<EntityForm form={makeForm()} onSubmit={vi.fn()} title="T" isLoading><div /></EntityForm>);
    expect(screen.getByText('Loading form...')).toBeTruthy();
  });

  it('shows default submit label Save', () => {
    wrap(<EntityForm form={makeForm()} onSubmit={vi.fn()} title="T"><div /></EntityForm>);
    expect(screen.getByText('Save')).toBeTruthy();
  });

  it('shows custom submit label', () => {
    wrap(<EntityForm form={makeForm()} onSubmit={vi.fn()} title="T" submitLabel="Create"><div /></EntityForm>);
    expect(screen.getByText('Create')).toBeTruthy();
  });

  it('shows cancel button when onCancel provided', () => {
    wrap(<EntityForm form={makeForm()} onSubmit={vi.fn()} title="T" onCancel={vi.fn()}><div /></EntityForm>);
    expect(screen.getByText('Cancel')).toBeTruthy();
  });

  it('does not show cancel button when onCancel not provided', () => {
    wrap(<EntityForm form={makeForm()} onSubmit={vi.fn()} title="T"><div /></EntityForm>);
    expect(screen.queryByText('Cancel')).toBeNull();
  });

  it('calls onCancel when cancel clicked', () => {
    const onCancel = vi.fn();
    wrap(<EntityForm form={makeForm()} onSubmit={vi.fn()} title="T" onCancel={onCancel}><div /></EntityForm>);
    fireEvent.click(screen.getByText('Cancel'));
    expect(onCancel).toHaveBeenCalled();
  });

  it('disables buttons when isSubmitting', () => {
    wrap(<EntityForm form={makeForm()} onSubmit={vi.fn()} title="T" isSubmitting onCancel={vi.fn()}><div /></EntityForm>);
    const buttons = screen.getAllByTestId('button');
    const disabled = buttons.filter((b: any) => b.disabled);
    expect(disabled.length).toBeGreaterThan(0);
  });

  it('renders footerActions when provided', () => {
    wrap(
      <EntityForm form={makeForm()} onSubmit={vi.fn()} title="T" footerActions={<span data-testid="footer-action">action</span>}>
        <div />
      </EntityForm>
    );
    expect(screen.getByTestId('footer-action')).toBeTruthy();
  });

  it('calls onSubmit when form submitted', () => {
    const onSubmit = vi.fn();
    wrap(<EntityForm form={makeForm()} onSubmit={onSubmit} title="T"><div /></EntityForm>);
    fireEvent.submit(screen.getByTestId('form-wrapper').querySelector('form')!);
    expect(onSubmit).toHaveBeenCalled();
  });
});

describe('InlineEntityForm', () => {
  it('renders children', () => {
    wrap(<InlineEntityForm form={makeForm()} onSubmit={vi.fn()}><span data-testid="inline-child">c</span></InlineEntityForm>);
    expect(screen.getByTestId('inline-child')).toBeTruthy();
  });

  it('shows save button', () => {
    wrap(<InlineEntityForm form={makeForm()} onSubmit={vi.fn()}><div /></InlineEntityForm>);
    expect(screen.getByText('Save')).toBeTruthy();
  });

  it('shows cancel button when onCancel provided', () => {
    wrap(<InlineEntityForm form={makeForm()} onSubmit={vi.fn()} onCancel={vi.fn()}><div /></InlineEntityForm>);
    expect(screen.getByText('Cancel')).toBeTruthy();
  });
});

describe('MultiStepEntityForm', () => {
  const multiProps = {
    form: makeForm(),
    onSubmit: vi.fn(),
    onNext: vi.fn(),
    currentStep: 0,
    totalSteps: 3,
    title: 'Multi Form',
  };

  it('renders step indicator', () => {
    wrap(<MultiStepEntityForm {...multiProps}><div /></MultiStepEntityForm>);
    expect(screen.getByText('Step 1 of 3')).toBeTruthy();
  });

  it('renders Next button when not last step', () => {
    wrap(<MultiStepEntityForm {...multiProps}><div /></MultiStepEntityForm>);
    expect(screen.getByText('Next')).toBeTruthy();
  });

  it('renders Submit button on last step', () => {
    wrap(<MultiStepEntityForm {...multiProps} currentStep={2}><div /></MultiStepEntityForm>);
    expect(screen.getByText('Submit')).toBeTruthy();
  });

  it('renders progress bar', () => {
    wrap(<MultiStepEntityForm {...multiProps}><div /></MultiStepEntityForm>);
    expect(screen.getByRole('progressbar')).toBeTruthy();
  });

  it('Back button is disabled on first step', () => {
    wrap(<MultiStepEntityForm {...multiProps}><div /></MultiStepEntityForm>);
    const backBtn = screen.getByText('Back').closest('button') as HTMLButtonElement;
    expect(backBtn?.disabled).toBe(true);
  });
});
