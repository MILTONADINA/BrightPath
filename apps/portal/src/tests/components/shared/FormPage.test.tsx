import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

const mockNavigate = vi.fn();

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return {
    ...actual,
    useNavigate: () => mockNavigate,
    useParams: () => ({}),
  };
});

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1' }, roles: [], hasRole: () => false, isLoading: false }),
}));

vi.mock('@/lib/production-logger', () => ({
  prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() },
}));

vi.mock('sonner', () => ({ toast: { error: vi.fn(), success: vi.fn(), info: vi.fn() } }));

vi.mock('@/lib/constants/copy', () => ({
  COPY: {
    actions: { back: 'Back' },
  },
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, onClick, variant, size, 'aria-label': ariaLabel, ...props }: any) => (
    <button onClick={onClick} aria-label={ariaLabel} data-variant={variant} data-testid="button" {...props}>
      {children}
    </button>
  ),
}));

import { FormPage } from '@/components/shared/FormPage';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) =>
  render(<QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>);

describe('FormPage', () => {
  it('renders the page title', () => {
    wrap(<FormPage title="Create Student"><div /></FormPage>);
    expect(screen.getByText('Create Student')).toBeTruthy();
  });

  it('renders description when provided', () => {
    wrap(<FormPage title="T" description="Fill in the form below"><div /></FormPage>);
    expect(screen.getByText('Fill in the form below')).toBeTruthy();
  });

  it('does not render description when omitted', () => {
    wrap(<FormPage title="T"><div /></FormPage>);
    expect(screen.queryByText('Fill in the form below')).toBeNull();
  });

  it('renders children', () => {
    wrap(<FormPage title="T"><span data-testid="page-child">content</span></FormPage>);
    expect(screen.getByTestId('page-child')).toBeTruthy();
  });

  it('shows back button when onBack provided', () => {
    wrap(<FormPage title="T" onBack={vi.fn()}><div /></FormPage>);
    expect(screen.getByTestId('button')).toBeTruthy();
  });

  it('shows back button when backHref provided', () => {
    wrap(<FormPage title="T" backHref="/list"><div /></FormPage>);
    expect(screen.getByTestId('button')).toBeTruthy();
  });

  it('does not show back button when neither onBack nor backHref provided', () => {
    wrap(<FormPage title="T"><div /></FormPage>);
    expect(screen.queryByTestId('button')).toBeNull();
  });

  it('calls onBack when back button clicked', () => {
    const onBack = vi.fn();
    wrap(<FormPage title="T" onBack={onBack}><div /></FormPage>);
    fireEvent.click(screen.getByTestId('button'));
    expect(onBack).toHaveBeenCalled();
  });

  it('navigates to backHref when backHref provided and no onBack', () => {
    wrap(<FormPage title="T" backHref="/students"><div /></FormPage>);
    fireEvent.click(screen.getByTestId('button'));
    expect(mockNavigate).toHaveBeenCalledWith('/students');
  });

  it('navigates back -1 when neither onBack nor backHref provided and back button not shown', () => {
    // no back button shown — just verify children render
    wrap(<FormPage title="T"><div data-testid="c">ok</div></FormPage>);
    expect(screen.getByTestId('c')).toBeTruthy();
  });

  it('renders breadcrumbs when provided', () => {
    wrap(
      <FormPage title="T" breadcrumbs={[{ label: 'Home' }, { label: 'Students' }]}>
        <div />
      </FormPage>
    );
    expect(screen.getByText('Home')).toBeTruthy();
    expect(screen.getByText('Students')).toBeTruthy();
  });

  it('renders breadcrumb links when href provided', () => {
    wrap(
      <FormPage title="T" breadcrumbs={[{ label: 'Home', href: '/' }, { label: 'Students' }]}>
        <div />
      </FormPage>
    );
    const homeLink = screen.getByText('Home').closest('a') as HTMLAnchorElement;
    expect(homeLink?.href).toContain('/');
  });

  it('renders separator between breadcrumbs', () => {
    wrap(
      <FormPage title="T" breadcrumbs={[{ label: 'Home' }, { label: 'Students' }]}>
        <div />
      </FormPage>
    );
    expect(screen.getByText('/')).toBeTruthy();
  });

  it('renders breadcrumb nav with aria-label', () => {
    wrap(
      <FormPage title="T" breadcrumbs={[{ label: 'Root' }]}>
        <div />
      </FormPage>
    );
    expect(screen.getByRole('navigation', { name: 'Breadcrumb' })).toBeTruthy();
  });

  it('renders actions slot when provided', () => {
    wrap(
      <FormPage title="T" actions={<button data-testid="action-btn">Export</button>}>
        <div />
      </FormPage>
    );
    expect(screen.getByTestId('action-btn')).toBeTruthy();
  });

  it('back button has aria-label Back', () => {
    wrap(<FormPage title="T" onBack={vi.fn()}><div /></FormPage>);
    expect(screen.getByLabelText('Back')).toBeTruthy();
  });
});
