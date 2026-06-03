import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({
    user: { id: 'u1' },
    profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' },
    isLoading: false,
  }),
}));

vi.mock('@/lib/production-logger', () => ({
  prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), info: vi.fn(), debug: vi.fn() },
}));

vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn(), info: vi.fn() } }));

vi.mock('@/hooks/queries/useAdvancedFeatures', () => ({
  useRecordClinicVisit: () => ({ mutateAsync: vi.fn().mockResolvedValue({}), isPending: false }),
  useRecordImmunization: () => ({ mutateAsync: vi.fn().mockResolvedValue({}), isPending: false }),
}));

vi.mock('@/components/ui/dialog', () => ({
  Dialog: ({ children, open }: any) => open ? <div data-testid="dialog">{children}</div> : null,
  DialogContent: ({ children }: any) => <div>{children}</div>,
  DialogHeader: ({ children }: any) => <div>{children}</div>,
  DialogTitle: ({ children }: any) => <h2>{children}</h2>,
  DialogDescription: ({ children }: any) => <p>{children}</p>,
  DialogFooter: ({ children }: any) => <div>{children}</div>,
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, onClick, disabled }: any) => (
    <button onClick={onClick} disabled={disabled}>{children}</button>
  ),
}));

vi.mock('@/components/ui/input', () => ({
  Input: ({ value, onChange, placeholder, type, ...props }: any) => (
    <input value={value ?? ''} onChange={onChange} placeholder={placeholder} type={type || 'text'} {...props} />
  ),
}));

vi.mock('@/components/ui/label', () => ({
  Label: ({ children, htmlFor }: any) => <label htmlFor={htmlFor}>{children}</label>,
}));

vi.mock('@/components/ui/textarea', () => ({
  Textarea: ({ value, onChange, placeholder, rows }: any) => (
    <textarea value={value} onChange={onChange} placeholder={placeholder} rows={rows} />
  ),
}));

const makeQC = () => new QueryClient({ defaultOptions: { queries: { retry: false } } });
const Wrapper = ({ children }: { children: React.ReactNode }) => (
  <QueryClientProvider client={makeQC()}>
    <MemoryRouter>{children}</MemoryRouter>
  </QueryClientProvider>
);

describe('RecordImmunizationDialog', () => {
  beforeEach(() => vi.clearAllMocks());

  it('renders nothing when open=false', async () => {
    const { RecordImmunizationDialog } = await import('@/components/health/RecordImmunizationDialog');
    const { container } = render(
      <Wrapper>
        <RecordImmunizationDialog open={false} onOpenChange={vi.fn()} />
      </Wrapper>
    );
    expect(container.querySelector('[data-testid="dialog"]')).toBeNull();
  });

  it('renders dialog when open=true', async () => {
    const { RecordImmunizationDialog } = await import('@/components/health/RecordImmunizationDialog');
    render(
      <Wrapper>
        <RecordImmunizationDialog open={true} onOpenChange={vi.fn()} />
      </Wrapper>
    );
    expect(screen.getByTestId('dialog')).toBeDefined();
    expect(screen.getByText('Record Immunization/Vaccination')).toBeDefined();
  });

  it('renders vaccine name and administration date fields', async () => {
    const { RecordImmunizationDialog } = await import('@/components/health/RecordImmunizationDialog');
    render(
      <Wrapper>
        <RecordImmunizationDialog open={true} onOpenChange={vi.fn()} />
      </Wrapper>
    );
    expect(screen.getByText(/vaccine name/i)).toBeDefined();
    expect(screen.getByText(/administration date/i)).toBeDefined();
  });

  it('Record Immunization button disabled when vaccine_name empty', async () => {
    const { RecordImmunizationDialog } = await import('@/components/health/RecordImmunizationDialog');
    render(
      <Wrapper>
        <RecordImmunizationDialog open={true} onOpenChange={vi.fn()} />
      </Wrapper>
    );
    const btn = screen.getByText('Record Immunization');
    expect((btn as HTMLButtonElement).disabled).toBe(true);
  });

  it('Record Immunization button enabled after vaccine_name is entered', async () => {
    const { RecordImmunizationDialog } = await import('@/components/health/RecordImmunizationDialog');
    render(
      <Wrapper>
        <RecordImmunizationDialog open={true} onOpenChange={vi.fn()} />
      </Wrapper>
    );
    const vaccineInput = screen.getByPlaceholderText(/e\.g\., COVID-19/i);
    fireEvent.change(vaccineInput, { target: { value: 'COVID-19' } });
    const btn = screen.getByText('Record Immunization');
    expect((btn as HTMLButtonElement).disabled).toBe(false);
  });

  it('calls onOpenChange(false) when Cancel clicked', async () => {
    const { RecordImmunizationDialog } = await import('@/components/health/RecordImmunizationDialog');
    const onOpenChange = vi.fn();
    render(
      <Wrapper>
        <RecordImmunizationDialog open={true} onOpenChange={onOpenChange} />
      </Wrapper>
    );
    fireEvent.click(screen.getByText('Cancel'));
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });

  it('renders batch number and side effects fields', async () => {
    const { RecordImmunizationDialog } = await import('@/components/health/RecordImmunizationDialog');
    render(
      <Wrapper>
        <RecordImmunizationDialog open={true} onOpenChange={vi.fn()} />
      </Wrapper>
    );
    expect(screen.getByText(/batch number/i)).toBeDefined();
    expect(screen.getByText(/side effects/i)).toBeDefined();
  });

  it('renders description about documenting vaccination', async () => {
    const { RecordImmunizationDialog } = await import('@/components/health/RecordImmunizationDialog');
    render(
      <Wrapper>
        <RecordImmunizationDialog open={true} onOpenChange={vi.fn()} />
      </Wrapper>
    );
    expect(screen.getByText(/document a student's vaccination/i)).toBeDefined();
  });
});
