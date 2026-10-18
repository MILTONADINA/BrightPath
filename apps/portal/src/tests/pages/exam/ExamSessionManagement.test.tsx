import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useSearchParams: () => [new URLSearchParams(), vi.fn()], useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', school_id: 's1', full_name: 'Test User' }, roles: [{ role: 'admin' }], hasRole: () => true, isLoading: false, user: { id: 'u1' }, tenantId: 't1', getCurrentTenantId: () => 't1' }) }));

vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

const postMock = vi.fn().mockResolvedValue({ data: { id: 'sess1' } });
vi.mock('@/lib/api/backendApi', () => ({ backendApi: { post: (...args: unknown[]) => postMock(...args) } }));

const toastMock = vi.fn();
vi.mock('@/hooks/useToast', () => ({ useToast: () => ({ toast: toastMock }) }));

vi.mock('@/hooks/queries/useAdvancedFeatures', () => ({
  examKeys: { all: ['exam'] },
  useExamSessions: () => ({ data: [], isLoading: false, error: null, refetch: vi.fn() }),
  usePublishExamSession: () => ({ mutate: vi.fn(), isPending: false }),
}));

vi.mock('@/hooks/useAcademicData', () => ({
  useAcademicYears: () => ({ data: [{ id: 'ay-2026', name: '2025/2026' }], isLoading: false }),
}));

vi.mock('@/components/shared/ErrorState', () => ({ ErrorState: (p: any) => <div data-testid="errorstate" {...p} /> }));
vi.mock('@/components/shared/PageHeader', () => ({ PageHeader: () => <div data-testid="pageheader" /> }));
vi.mock('@/components/ui/button', () => ({
  Button: ({ children, onClick, disabled }: any) => <button onClick={onClick} disabled={disabled}>{children}</button>,
}));
vi.mock('@/components/ui/badge', () => ({ Badge: ({ children }: any) => <span>{children}</span> }));
vi.mock('@/components/ui/card', () => ({
  Card: ({ children }: any) => <div>{children}</div>,
  CardContent: ({ children }: any) => <div>{children}</div>,
  CardHeader: ({ children }: any) => <div>{children}</div>,
  CardTitle: ({ children }: any) => <div>{children}</div>,
  CardDescription: ({ children }: any) => <div>{children}</div>,
}));
vi.mock('@/components/ui/table', () => ({
  Table: ({ children }: any) => <div>{children}</div>,
  TableBody: ({ children }: any) => <div>{children}</div>,
  TableCell: ({ children }: any) => <div>{children}</div>,
  TableHead: ({ children }: any) => <div>{children}</div>,
  TableHeader: ({ children }: any) => <div>{children}</div>,
  TableRow: ({ children }: any) => <div>{children}</div>,
}));
vi.mock('@/components/ui/dialog', () => ({
  Dialog: ({ children }: any) => <div>{children}</div>,
  DialogContent: ({ children }: any) => <div>{children}</div>,
  DialogFooter: ({ children }: any) => <div>{children}</div>,
  DialogHeader: ({ children }: any) => <div>{children}</div>,
  DialogTitle: ({ children }: any) => <div>{children}</div>,
  DialogTrigger: ({ children }: any) => <div>{children}</div>,
}));
vi.mock('@/components/ui/input', () => ({
  Input: ({ id, value, onChange, type }: any) => <input data-testid={`input-${id}`} id={id} value={value} type={type} onChange={onChange} />,
}));
vi.mock('@/components/ui/label', () => ({ Label: ({ children, htmlFor }: any) => <label htmlFor={htmlFor}>{children}</label> }));
vi.mock('@/components/ui/select', () => {
  const RR = require('react');
  const Ctx = RR.createContext((_v: string) => {});
  return {
    Select: ({ children, onValueChange }: any) => <Ctx.Provider value={onValueChange || (() => {})}>{children}</Ctx.Provider>,
    SelectContent: ({ children }: any) => <div>{children}</div>,
    SelectTrigger: ({ children }: any) => <div>{children}</div>,
    SelectValue: ({ placeholder }: any) => <div>{placeholder}</div>,
    SelectItem: ({ children, value }: any) => {
      const cb = RR.useContext(Ctx);
      return <button data-testid={`ay-${value}`} onClick={() => cb(value)}>{children}</button>;
    },
  };
});

import ExamSessionManagement from '@/pages/exam/ExamSessionManagement';

const wrap = (ui: React.ReactElement) => {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(<QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>);
};

describe('ExamSessionManagement', () => {
  beforeEach(() => { postMock.mockClear(); toastMock.mockClear(); });

  it('renders without crashing', () => {
    const { container } = wrap(<ExamSessionManagement />);
    expect(container).toBeTruthy();
  });

  it('Create button is disabled until name, academic year, and both dates are set', () => {
    wrap(<ExamSessionManagement />);
    const createBtn = screen.getByText('Create').closest('button');
    expect(createBtn?.disabled).toBe(true);
  });

  it('POSTs a payload with academic_year_id and both dates (matches CreateExamSessionDto)', async () => {
    wrap(<ExamSessionManagement />);
    fireEvent.change(screen.getByTestId('input-session-name'), { target: { value: 'Mid-Term March 2026' } });
    fireEvent.click(screen.getByTestId('ay-ay-2026'));
    fireEvent.change(screen.getByTestId('input-session-start'), { target: { value: '2026-03-25' } });
    fireEvent.change(screen.getByTestId('input-session-end'), { target: { value: '2026-04-05' } });

    const createBtn = screen.getByText('Create').closest('button') as HTMLButtonElement;
    expect(createBtn.disabled).toBe(false);
    fireEvent.click(createBtn);

    await waitFor(() => expect(postMock).toHaveBeenCalledTimes(1));
    expect(postMock).toHaveBeenCalledWith('/exams/sessions', {
      name: 'Mid-Term March 2026',
      academic_year_id: 'ay-2026',
      start_date: '2026-03-25',
      end_date: '2026-04-05',
    });
  });
});
