import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';

interface WelfareFixture {
  id: string;
  reported_at: string;
  category: string;
  severity: string;
  status: string;
  student: { first_name: string; last_name: string } | null;
}

const h = vi.hoisted(() => ({
  records: [] as WelfareFixture[],
  recordsError: null as Error | null,
  updateStatus: vi.fn(),
  createRecord: vi.fn(),
  refetch: vi.fn(),
}));

vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

vi.mock('@/hooks/useCounseling', () => ({
  useWelfareRecords: () => ({ data: h.records, error: h.recordsError, refetch: h.refetch }),
  useCreateWelfareRecord: () => ({ mutate: h.createRecord }),
  useUpdateWelfareStatus: () => ({ mutate: h.updateStatus }),
}));

vi.mock('@/hooks/useStudents', () => ({
  useStudents: () => ({ data: [], error: null, refetch: h.refetch }),
}));

import StudentWelfare from '@/pages/counselor/StudentWelfare';

const wrap = () => render(<MemoryRouter><StudentWelfare /></MemoryRouter>);

describe('StudentWelfare', () => {
  beforeEach(() => {
    h.records = [];
    h.recordsError = null;
    h.updateStatus.mockReset();
  });

  it('shows the page heading, case table headers and the empty-state row when there are no records', () => {
    wrap();
    expect(screen.getByText('Student Welfare')).toBeInTheDocument();
    expect(screen.getByText('Case Files')).toBeInTheDocument();
    expect(screen.getByText('Severity')).toBeInTheDocument();
    expect(screen.getByText('No welfare records found.')).toBeInTheDocument();
  });

  it('renders a record row and resolves it with the exact status mutation', () => {
    h.records = [{ id: 'w1', reported_at: '2026-03-04T10:00:00Z', category: 'mental_health', severity: 'high', status: 'open', student: { first_name: 'Amina', last_name: 'Okafor' } }];
    wrap();
    expect(screen.getByText('Amina Okafor')).toBeInTheDocument();
    expect(screen.getByText('mental health')).toBeInTheDocument();
    expect(screen.queryByText('No welfare records found.')).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Resolve' }));
    expect(h.updateStatus).toHaveBeenCalledWith({ id: 'w1', status: 'resolved' });
  });

  it('shows a retryable error state instead of an empty case table when the records read fails', () => {
    h.recordsError = new Error('welfare down');
    wrap();
    expect(screen.queryByText('No welfare records found.')).not.toBeInTheDocument();
    expect(screen.queryByText('Case Files')).not.toBeInTheDocument();
    h.refetch.mockClear();
    fireEvent.click(screen.getByRole('button'));
    expect(h.refetch).toHaveBeenCalledTimes(2);
  });
});
