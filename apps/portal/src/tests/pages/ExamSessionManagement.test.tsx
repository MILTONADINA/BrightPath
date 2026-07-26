/**
 * Regression tests for ExamSessionManagement (R9-27).
 * The "Create Session" button previously had no handler. It must now open a
 * dialog and POST a whitelist-valid payload to /exams/sessions.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

const mockPost = vi.fn().mockResolvedValue({ data: { id: 'es-new' } });
vi.mock('@/lib/api/backendApi', () => ({
  backendApi: { post: (...args: unknown[]) => mockPost(...args) },
}));

const mockToast = vi.fn();
vi.mock('@/hooks/useToast', () => ({ useToast: () => ({ toast: mockToast }) }));

let mockSessions: any[] = [];
const mockPublish = vi.fn();
vi.mock('@/hooks/queries/useAdvancedFeatures', () => ({
  useExamSessions: () => ({ data: mockSessions, isLoading: false, error: null }),
  usePublishExamSession: () => ({ mutate: mockPublish }),
  examKeys: { all: ['exams'] },
}));

vi.mock('@/components/shared/PageHeader', () => ({
  PageHeader: ({ title }: any) => <h1>{title}</h1>,
}));
vi.mock('@/components/shared/ErrorState', () => ({
  ErrorState: ({ title }: any) => <div data-testid="error-state">{title}</div>,
}));
vi.mock('@/components/ui/card', () => ({
  Card: ({ children }: any) => <div>{children}</div>,
  CardContent: ({ children }: any) => <div>{children}</div>,
  CardHeader: ({ children }: any) => <div>{children}</div>,
  CardTitle: ({ children }: any) => <h3>{children}</h3>,
  CardDescription: ({ children }: any) => <p>{children}</p>,
}));
vi.mock('@/components/ui/table', () => ({
  Table: ({ children }: any) => <table>{children}</table>,
  TableBody: ({ children }: any) => <tbody>{children}</tbody>,
  TableCell: ({ children }: any) => <td>{children}</td>,
  TableHead: ({ children }: any) => <th>{children}</th>,
  TableHeader: ({ children }: any) => <thead>{children}</thead>,
  TableRow: ({ children }: any) => <tr>{children}</tr>,
}));
// Dialog renders children inline so the form is always queryable in the test.
vi.mock('@/components/ui/dialog', () => ({
  Dialog: ({ children }: any) => <div>{children}</div>,
  DialogContent: ({ children }: any) => <div>{children}</div>,
  DialogHeader: ({ children }: any) => <div>{children}</div>,
  DialogTitle: ({ children }: any) => <h2>{children}</h2>,
  DialogFooter: ({ children }: any) => <div>{children}</div>,
  DialogTrigger: ({ children }: any) => <div>{children}</div>,
}));
vi.mock('@/components/ui/button', () => ({
  Button: ({ children, onClick, disabled }: any) => (
    <button onClick={onClick} disabled={disabled}>{children}</button>
  ),
}));
vi.mock('@/components/ui/badge', () => ({ Badge: ({ children }: any) => <span>{children}</span> }));
vi.mock('@/components/ui/input', () => ({ Input: (props: any) => <input {...props} /> }));
vi.mock('@/components/ui/label', () => ({ Label: ({ children, ...p }: any) => <label {...p}>{children}</label> }));

// academic_year_id is a required NOT-NULL FK on CreateExamSessionDto — the create
// dialog now loads academic years and forces a selection before enabling Create.
vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', school_id: 's1' }, user: { id: 'u1' }, hasRole: () => true }),
}));
vi.mock('@/hooks/useAcademicData', () => ({
  useAcademicYears: () => ({ data: [{ id: 'ay-2026', name: '2025/2026' }], isLoading: false }),
}));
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

function renderPage() {
  const qc = new QueryClient({ defaultOptions: { mutations: { retry: false } } });
  return render(
    <QueryClientProvider client={qc}>
      <ExamSessionManagement />
    </QueryClientProvider>
  );
}

describe('ExamSessionManagement (R9-27)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockSessions = [];
    mockPost.mockResolvedValue({ data: { id: 'es-new' } });
  });

  it('renders a Create Session control', () => {
    renderPage();
    expect(screen.getByText('Create Session')).toBeInTheDocument();
  });

  it('disables Create until name + academic year + both dates are set, then POSTs all required fields', async () => {
    renderPage();
    const createBtn = screen.getByText('Create') as HTMLButtonElement;
    // Nothing entered -> disabled (proves the button is wired to validation, not dead).
    expect(createBtn).toBeDisabled();

    // Name alone is not enough — academic_year_id and both dates are required server-side.
    fireEvent.change(screen.getByLabelText('Name'), { target: { value: 'Mid-Term' } });
    fireEvent.change(screen.getByLabelText('Start Date'), { target: { value: '2026-03-25' } });
    expect(createBtn).toBeDisabled();

    fireEvent.click(screen.getByTestId('ay-ay-2026'));
    fireEvent.change(screen.getByLabelText('End Date'), { target: { value: '2026-04-05' } });
    expect(createBtn).not.toBeDisabled();

    fireEvent.click(screen.getByText('Create'));

    await waitFor(() => expect(mockPost).toHaveBeenCalledTimes(1));
    expect(mockPost).toHaveBeenCalledWith('/exams/sessions', {
      name: 'Mid-Term',
      academic_year_id: 'ay-2026',
      start_date: '2026-03-25',
      end_date: '2026-04-05',
    });
    // No organization_id / exam_type / created_by — those would 400 (forbidNonWhitelisted).
    const payload = mockPost.mock.calls[0][1];
    expect(payload).not.toHaveProperty('organization_id');
    expect(payload).not.toHaveProperty('created_by');
    await waitFor(() =>
      expect(mockToast).toHaveBeenCalledWith(expect.objectContaining({ title: 'Exam session created' }))
    );
  });

  it('shows a destructive toast when publishing a draft session is rejected', async () => {
    mockSessions = [{
      id: 'es-draft',
      name: 'Mid-Term',
      start_date: '2026-03-25',
      end_date: '2026-04-05',
      status: 'draft',
    }];
    mockPublish.mockImplementationOnce((
      _id: string,
      callbacks: { onError: (error: Error) => void },
    ) => callbacks.onError(new Error('Publish service unavailable')));
    renderPage();

    fireEvent.click(screen.getByText('Publish'));

    await waitFor(() => expect(mockToast).toHaveBeenCalledWith({
      title: 'Failed to publish exam session',
      description: 'Publish service unavailable',
      variant: 'destructive',
    }));
  });

  it('shows publish success only after the publish mutation succeeds', async () => {
    mockSessions = [{
      id: 'es-draft',
      name: 'Mid-Term',
      start_date: '2026-03-25',
      end_date: '2026-04-05',
      status: 'draft',
    }];
    let settlePublish: (() => void) | undefined;
    mockPublish.mockImplementationOnce((
      _id: string,
      callbacks: { onSuccess: () => void },
    ) => { settlePublish = callbacks.onSuccess; });
    renderPage();

    fireEvent.click(screen.getByText('Publish'));
    expect(mockToast).not.toHaveBeenCalled();

    settlePublish?.();
    await waitFor(() => expect(mockToast).toHaveBeenCalledWith({ title: 'Exam session published' }));
  });
});
