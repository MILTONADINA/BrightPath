import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, waitFor } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useSearchParams: () => [new URLSearchParams(), vi.fn()], useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, roles: [{ role: 'admin' }], hasRole: () => true, isLoading: false, user: { id: 'u1' }, tenantId: 't1', getCurrentTenantId: () => 't1' }) }));

vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

const reads = vi.hoisted(() => ({ term: vi.fn(), courses: vi.fn(), slots: vi.fn() }));
vi.mock('@/lib/api/exams', () => ({
  fetchCurrentTermForExams: (...args: unknown[]) => reads.term(...args),
  fetchCoursesForExams: (...args: unknown[]) => reads.courses(...args),
}));
vi.mock('@/lib/api/teacher', () => ({
  fetchExamSlots: (...args: unknown[]) => reads.slots(...args),
  saveExamSlot: vi.fn(), deleteExamSlotById: vi.fn(),
}));
vi.mock('@/components/shared/ErrorState', () => ({
  ErrorState: ({ title }: any) => <div data-testid="exam-error">{title}</div>,
}));

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, roles: [{ role: 'admin' }], hasRole: () => true, isLoading: false, user: { id: 'u1' }, tenantId: 't1', getCurrentTenantId: () => 't1' }) }));

vi.mock('@/components/ui/card', () => ({
  Card: ({ children, ...props }: any) => <div data-testid="card" {...props}>{children}</div>,
  CardContent: ({ children, ...props }: any) => <div data-testid="cardcontent" {...props}>{children}</div>,
  CardDescription: ({ children, ...props }: any) => <div data-testid="carddescription" {...props}>{children}</div>,
  CardHeader: ({ children, ...props }: any) => <div data-testid="cardheader" {...props}>{children}</div>,
  CardTitle: ({ children, ...props }: any) => <div data-testid="cardtitle" {...props}>{children}</div>
}));

vi.mock('@/components/ui/badge', () => ({
  Badge: ({ children, ...props }: any) => <div data-testid="badge" {...props}>{children}</div>
}));

vi.mock('@/components/ui/alert', () => ({
  Alert: ({ children, ...props }: any) => <div data-testid="alert" {...props}>{children}</div>,
  AlertDescription: ({ children, ...props }: any) => <div data-testid="alertdescription" {...props}>{children}</div>
}));

vi.mock('@/pages/exam/ExamSlotDialog', () => ({
  ExamSlotDialog: (props: any) => <div data-testid="ExamSlotDialog">{props.children || 'ExamSlotDialog'}</div>
}));

vi.mock('@/pages/exam/ExamSlotsTable', () => ({
  ExamSlotsTable: (props: any) => <div data-testid="ExamSlotsTable">{props.children || 'ExamSlotsTable'}</div>
}));

import ExamTimetable from '@/pages/exam/ExamTimetable';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

beforeEach(() => {
  qc.clear();
  reads.term.mockResolvedValue({ id: 'term-1', name: 'Term 1' });
  reads.courses.mockResolvedValue([]);
  reads.slots.mockResolvedValue([]);
});

describe('ExamTimetable', () => {
  it('loads the tenant\'s current term and courses, then that term\'s exam slots, and shows the scheduled-exams card', async () => {
    const { findByText, getByText } = wrap(<ExamTimetable />);
    expect(await findByText('Term 1 - Create and manage exam schedules')).toBeTruthy();
    await waitFor(() => expect(reads.slots).toHaveBeenCalledWith('term-1'));
    expect(reads.term).toHaveBeenCalledWith('t1');
    expect(reads.courses).toHaveBeenCalledWith('t1');
    expect(getByText('Scheduled Exams')).toBeTruthy();
  });

  it.each(Object.entries(reads))('renders a distinct error when the %s timetable read rejects', async (_name, read) => {
    read.mockRejectedValue(new Error('database unavailable'));
    const { getByTestId, queryByText } = wrap(<ExamTimetable />);
    await waitFor(() => expect(getByTestId('exam-error')).toHaveTextContent('Failed to load exam timetable'));
    expect(queryByText('No active term found. Please set a current term to manage exams.')).toBeNull();
    expect(queryByText('Scheduled Exams')).toBeNull();
  });
});
