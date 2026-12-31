import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

// The page reads which routes it may use from the capability projection.
vi.mock('@/hooks/useClassFormAccess', () => ({
  useClassFormAccess: () => ({ granted: false, ready: true }),
}));
vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useSearchParams: () => [new URLSearchParams(), vi.fn()], useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

vi.mock('@/hooks/useClasses', () => ({
  useClasses: () => ({
    classes: [
      { id: 'c1', name: 'Grade 1A', capacity: 30, room_number: 'R101', grade_levels: { name: 'Grade 1' }, _count: { student_enrollments: 25 } },
    ],
    isLoading: false,
    error: null,
    createClass: vi.fn(),
    isCreating: false,
  }),
}));

vi.mock('@/components/shared/ErrorState', () => ({ ErrorState: ({ title }: any) => <div data-testid="error-state">{title}</div> }));
vi.mock('@/components/shared/PageHeader', () => ({ PageHeader: ({ title }: any) => <div data-testid="page-header">{title}</div> }));
vi.mock('@/components/ui/button', () => ({ Button: ({ children, onClick, disabled, ...p }: any) => <button onClick={onClick} disabled={disabled} {...p}>{children}</button> }));
vi.mock('@/components/ui/badge', () => ({ Badge: ({ children }: any) => <span>{children}</span> }));
vi.mock('@/components/ui/card', () => ({
  Card: ({ children, ...p }: any) => <div data-testid="card" {...p}>{children}</div>,
  CardContent: ({ children }: any) => <div>{children}</div>,
  CardDescription: ({ children }: any) => <div>{children}</div>,
  CardHeader: ({ children }: any) => <div>{children}</div>,
  CardTitle: ({ children }: any) => <div>{children}</div>,
}));
vi.mock('@/components/ui/table', () => ({
  Table: ({ children }: any) => <table>{children}</table>,
  TableBody: ({ children }: any) => <tbody>{children}</tbody>,
  TableCell: ({ children }: any) => <td>{children}</td>,
  TableHead: ({ children }: any) => <th>{children}</th>,
  TableHeader: ({ children }: any) => <thead>{children}</thead>,
  TableRow: ({ children }: any) => <tr>{children}</tr>,
}));
vi.mock('@/components/ui/dialog', () => ({
  Dialog: ({ children, open }: any) => open ? <div data-testid="dialog">{children}</div> : null,
  DialogContent: ({ children }: any) => <div>{children}</div>,
  DialogFooter: ({ children }: any) => <div>{children}</div>,
  DialogHeader: ({ children }: any) => <div>{children}</div>,
  DialogTitle: ({ children }: any) => <div>{children}</div>,
}));
vi.mock('@/components/ui/input', () => ({ Input: (p: any) => <input {...p} /> }));
vi.mock('@/components/ui/label', () => ({ Label: ({ children, ...p }: any) => <label {...p}>{children}</label> }));
vi.mock('@/components/ui/select', () => ({
  Select: ({ children }: any) => <div data-testid="select">{children}</div>,
  SelectContent: ({ children }: any) => <div>{children}</div>,
  SelectItem: ({ children }: any) => <div>{children}</div>,
  SelectTrigger: ({ children }: any) => <div>{children}</div>,
  SelectValue: ({ placeholder }: any) => <span>{placeholder}</span>,
}));
vi.mock('@/hooks/useGradeLevels', () => ({
  useGradeLevels: () => ({
    gradeLevels: [{ id: 'g1', name: 'Grade 1', organization_id: 'org1' }],
    isLoading: false,
  }),
}));
vi.mock('@/hooks/useAcademicData/academic-years', () => ({
  useAcademicYears: () => ({
    data: [{ id: 'y1', name: '2026', school_id: 'org1', is_current: true }],
  }),
}));

import ClassesManagement from '@/pages/admin/ClassesManagement';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('ClassesManagement', () => {
  it('renders page header', () => {
    wrap(<ClassesManagement />);
    expect(screen.getByTestId('page-header')).toBeTruthy();
    expect(screen.getByText('Classes Management')).toBeTruthy();
  });

  it('renders class name in table', () => {
    wrap(<ClassesManagement />);
    expect(screen.getByText('Grade 1A')).toBeTruthy();
  });

  it('renders stat cards', () => {
    wrap(<ClassesManagement />);
    expect(screen.getByText('Total Classes')).toBeTruthy();
    expect(screen.getByText('Total Students')).toBeTruthy();
    expect(screen.getByText('Avg Class Size')).toBeTruthy();
  });

  it('opens create dialog when Add Class is clicked', () => {
    wrap(<ClassesManagement />);
    fireEvent.click(screen.getByLabelText('Create new class'));
    expect(screen.getByTestId('dialog')).toBeTruthy();
  });

  it('renders classes count in description', () => {
    wrap(<ClassesManagement />);
    expect(screen.getByText('1 classes configured')).toBeTruthy();
  });
});
