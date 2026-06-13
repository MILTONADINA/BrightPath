/**
 * Regression tests for ExamSessionManagement (R9-27).
 * The "Create Session" button previously had no handler. It must now open a
 * dialog and POST a whitelist-valid payload to /exams/sessions.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import React from 'react';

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

  it('disables Create until a name is entered, then POSTs only whitelist-valid fields', async () => {
    renderPage();
    const createBtn = screen.getByText('Create') as HTMLButtonElement;
    // No name yet -> disabled (proves the button is wired to validation, not dead).
    expect(createBtn).toBeDisabled();

    fireEvent.change(screen.getByLabelText('Name'), { target: { value: 'Mid-Term' } });
    fireEvent.change(screen.getByLabelText('Start Date'), { target: { value: '2026-03-25' } });
    fireEvent.click(screen.getByText('Create'));

    await waitFor(() => expect(mockPost).toHaveBeenCalledTimes(1));
    expect(mockPost).toHaveBeenCalledWith('/exams/sessions', {
      name: 'Mid-Term',
      start_date: '2026-03-25',
    });
    // No organization_id / exam_type / created_by — those would 400 (forbidNonWhitelisted).
    const payload = mockPost.mock.calls[0][1];
    expect(payload).not.toHaveProperty('organization_id');
    expect(payload).not.toHaveProperty('created_by');
    await waitFor(() =>
      expect(mockToast).toHaveBeenCalledWith(expect.objectContaining({ title: 'Exam session created' }))
    );
  });
});
