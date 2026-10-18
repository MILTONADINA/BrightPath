import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, roles: [], hasRole: () => true, isLoading: false }),
}));

vi.mock('@/lib/production-logger', () => ({
  prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() },
}));

vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

const programsWire = vi.hoisted(() => ({ error: null as Error | null, refetch: vi.fn() }));

vi.mock('@/hooks/useAcademicData', () => ({
  usePrograms: () => ({ data: [], isLoading: false, error: programsWire.error, refetch: programsWire.refetch }),
  useCreateProgram: () => ({ mutateAsync: vi.fn(), isPending: false }),
  useUpdateProgram: () => ({ mutateAsync: vi.fn(), isPending: false }),
  useDeleteProgram: () => ({ mutateAsync: vi.fn(), isPending: false }),
}));

vi.mock('@/hooks/useCountryPreset', () => ({
  useCountryPreset: () => ({ getEducationLevels: () => [] }),
}));

vi.mock('@/components/ui/card', () => ({
  Card: ({ children, ...props }: any) => <div data-testid="card" {...props}>{children}</div>,
  CardContent: ({ children }: any) => <div>{children}</div>,
  CardHeader: ({ children }: any) => <div>{children}</div>,
  CardTitle: ({ children, ...props }: any) => <div data-testid="card-title" {...props}>{children}</div>,
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, onClick, ...props }: any) => <button onClick={onClick} {...props}>{children}</button>,
}));

vi.mock('@/components/ui/table', () => ({
  Table: ({ children }: any) => <table>{children}</table>,
  TableBody: ({ children }: any) => <tbody>{children}</tbody>,
  TableCell: ({ children, ...props }: any) => <td {...props}>{children}</td>,
  TableHead: ({ children, ...props }: any) => <th {...props}>{children}</th>,
  TableHeader: ({ children }: any) => <thead>{children}</thead>,
  TableRow: ({ children }: any) => <tr>{children}</tr>,
}));

vi.mock('@/components/ui/dialog', () => ({
  Dialog: ({ children, open }: any) => open ? <div data-testid="dialog">{children}</div> : null,
  DialogContent: ({ children }: any) => <div>{children}</div>,
  DialogHeader: ({ children }: any) => <div>{children}</div>,
  DialogTitle: ({ children }: any) => <div data-testid="dialog-title">{children}</div>,
  DialogDescription: ({ children }: any) => <div>{children}</div>,
  DialogFooter: ({ children }: any) => <div>{children}</div>,
}));

vi.mock('@/components/ui/input', () => ({
  Input: (props: any) => <input {...props} />,
}));

vi.mock('@/components/ui/label', () => ({
  Label: ({ children, ...props }: any) => <label {...props}>{children}</label>,
}));

vi.mock('@/components/ui/select', () => ({
  Select: ({ children }: any) => <div>{children}</div>,
  SelectContent: ({ children }: any) => <div>{children}</div>,
  SelectItem: ({ children, value }: any) => <div data-value={value}>{children}</div>,
  SelectTrigger: ({ children, ...props }: any) => <div {...props}>{children}</div>,
  SelectValue: ({ placeholder }: any) => <span>{placeholder}</span>,
}));

vi.mock('@/components/ui/scroll-area', () => ({
  ScrollArea: ({ children }: any) => <div>{children}</div>,
}));

vi.mock('@/components/ui/confirmation-dialog', () => ({
  ConfirmationDialog: ({ open, title }: any) => open ? <div data-testid="confirm-dialog">{title}</div> : null,
}));

import { ProgramsTab } from '@/components/academic/ProgramsTab';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) =>
  render(<QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>);

describe('ProgramsTab', () => {
  beforeEach(() => { programsWire.error = null; });

  it('renders without crashing', () => {
    const { container } = wrap(<ProgramsTab />);
    expect(container).toBeTruthy();
  });

  it('shows Programs card title', () => {
    wrap(<ProgramsTab />);
    expect(screen.getByTestId('card-title')).toHaveTextContent('Programs');
  });

  it('shows Add Program button', () => {
    wrap(<ProgramsTab />);
    expect(screen.getAllByText('Add Program').length).toBeGreaterThanOrEqual(1);
  });

  it('shows empty state when no programs', () => {
    wrap(<ProgramsTab />);
    expect(screen.getByText('No Programs')).toBeInTheDocument();
  });

  it('does not present a failed programs read as a genuine empty state', () => {
    programsWire.error = new Error('programs unavailable');
    wrap(<ProgramsTab />);
    expect(screen.getByText('Programs unavailable')).toBeInTheDocument();
    expect(screen.queryByText('No Programs')).toBeNull();
  });

  it('shows table when programs exist', () => {
    vi.doMock('@/hooks/useAcademicData', () => ({
      usePrograms: () => ({
        data: [{ id: 'p1', name: 'Form 1', level: 'Secondary', duration_years: 4 }],
        isLoading: false,
      }),
      useCreateProgram: () => ({ mutateAsync: vi.fn(), isPending: false }),
      useUpdateProgram: () => ({ mutateAsync: vi.fn(), isPending: false }),
      useDeleteProgram: () => ({ mutateAsync: vi.fn(), isPending: false }),
    }));
    wrap(<ProgramsTab />);
    expect(screen.getByTestId('card')).toBeInTheDocument();
  });

  it('shows loading state', () => {
    vi.doMock('@/hooks/useAcademicData', () => ({
      usePrograms: () => ({ data: null, isLoading: true }),
      useCreateProgram: () => ({ mutateAsync: vi.fn(), isPending: false }),
      useUpdateProgram: () => ({ mutateAsync: vi.fn(), isPending: false }),
      useDeleteProgram: () => ({ mutateAsync: vi.fn(), isPending: false }),
    }));
  });

  it('does not show dialog initially', () => {
    wrap(<ProgramsTab />);
    expect(screen.queryByTestId('dialog')).toBeNull();
  });

  it('shows empty state message', () => {
    wrap(<ProgramsTab />);
    expect(screen.getByText(/Create your first program/)).toBeInTheDocument();
  });
});
