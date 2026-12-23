import { describe, it, expect, vi } from 'vitest';
import { fireEvent, render, within } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useSearchParams: () => [new URLSearchParams(), vi.fn()], useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, roles: [{ role: 'admin' }], hasRole: () => true, isLoading: false, user: { id: 'u1' }, tenantId: 't1', getCurrentTenantId: () => 't1' }) }));
vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

vi.mock('@/components/ui/card', () => ({
  Card: ({ children, ...props }: any) => <div {...props}>{children}</div>,
  CardContent: ({ children, ...props }: any) => <div {...props}>{children}</div>,
  CardHeader: ({ children, ...props }: any) => <div {...props}>{children}</div>,
  CardTitle: ({ children, ...props }: any) => <div {...props}>{children}</div>,
}));
vi.mock('@/components/ui/input', () => ({ Input: (props: any) => <input {...props} /> }));
vi.mock('@/components/ui/label', () => ({ Label: ({ children, ...props }: any) => <label {...props}>{children}</label> }));
vi.mock('@/components/ui/table', () => ({
  Table: ({ children, ...props }: any) => <table {...props}>{children}</table>,
  TableBody: ({ children, ...props }: any) => <tbody {...props}>{children}</tbody>,
  TableCell: ({ children, ...props }: any) => <td {...props}>{children}</td>,
  TableHead: ({ children, ...props }: any) => <th {...props}>{children}</th>,
  TableHeader: ({ children, ...props }: any) => <thead {...props}>{children}</thead>,
  TableRow: ({ children, ...props }: any) => <tr {...props}>{children}</tr>,
}));
vi.mock('@/components/ui/select', () => ({
  Select: ({ children, ...props }: any) => <div {...props}>{children}</div>,
  SelectContent: ({ children, ...props }: any) => <div {...props}>{children}</div>,
  SelectItem: ({ children, ...props }: any) => <div {...props}>{children}</div>,
  SelectTrigger: ({ children, ...props }: any) => <button {...props}>{children}</button>,
  SelectValue: (props: any) => <span {...props} />,
}));

vi.mock('@mui/icons-material/AccessTime', () => ({ default: (props: any) => <svg {...props} /> }));
vi.mock('@mui/icons-material/CheckCircle', () => ({ default: (props: any) => <svg {...props} /> }));
vi.mock('@mui/icons-material/HowToReg', () => ({ default: (props: any) => <svg {...props} /> }));
vi.mock('@mui/icons-material/PersonOff', () => ({ default: (props: any) => <svg {...props} /> }));
vi.mock('@mui/material/Box', () => ({ default: ({ children, component, ...props }: any) => { const Tag = component || 'div'; return <Tag {...props}>{children}</Tag>; } }));

import { AttendanceTable, AttendanceStatsCards } from '@/pages/MarkAttendanceTable';
import type { AttendanceDraft } from '@/pages/attendance-marking-guard';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

const sampleEnrollments = [
  {
    student_id: 's1',
    students: { admission_number: 'ADM001', profiles: { full_name: 'John Doe' } },
    class_sections: { name: 'Form 1A' },
  },
];

const sampleAttendance: AttendanceDraft = {
  s1: { status: 'present', remarks: '' },
};

describe('AttendanceTable', () => {
  it('shows the learner row with the drafted mark pressed and reports status and remark edits by student id', () => {
    const onStatusChange = vi.fn();
    const onRemarksChange = vi.fn();
    const { getByText, getByRole } = wrap(
      <AttendanceTable
        enrollments={sampleEnrollments}
        attendance={sampleAttendance}
        onStatusChange={onStatusChange}
        onRemarksChange={onRemarksChange}
      />
    );
    expect(getByRole('heading', { name: 'Student Attendance' })).toBeTruthy();
    expect(getByText('ADM001')).toBeTruthy();
    expect(getByRole('button', { name: 'Present: John Doe' })).toHaveAttribute('aria-pressed', 'true');
    expect(getByRole('button', { name: 'Absent: John Doe' })).toHaveAttribute('aria-pressed', 'false');
    fireEvent.click(getByRole('button', { name: 'Absent: John Doe' }));
    expect(onStatusChange).toHaveBeenCalledExactlyOnceWith('s1', 'absent');
    fireEvent.change(getByRole('textbox', { name: 'Remarks: John Doe' }), { target: { value: 'late bus' } });
    expect(onRemarksChange).toHaveBeenCalledExactlyOnceWith('s1', 'late bus');
  });

  it('tells the teacher to check the roster when no learners are enrolled', () => {
    const { getByText, queryByRole } = wrap(
      <AttendanceTable
        enrollments={[]}
        attendance={{}}
        onStatusChange={vi.fn()}
        onRemarksChange={vi.fn()}
      />
    );
    expect(getByText('No learners are enrolled in this class. Check the class roster.')).toBeTruthy();
    expect(queryByRole('button', { name: /^Present:/ })).toBeNull();
  });

  it('shows a missing draft value as Not marked instead of Present', () => {
    const { getAllByText } = wrap(
      <AttendanceTable
        enrollments={sampleEnrollments}
        attendance={{}}
        onStatusChange={vi.fn()}
        onRemarksChange={vi.fn()}
      />
    );
    expect(getAllByText('Not marked').length).toBeGreaterThan(0);
  });
});

describe('AttendanceStatsCards', () => {
  it('lists the total and each status count as labelled register-summary tiles', () => {
    const { getByRole } = wrap(
      <AttendanceStatsCards
        enrollmentCount={30}
        stats={{ present: 25, absent: 3, late: 1, excused: 2 }}
      />
    );
    const list = getByRole('list', { name: 'Register summary' });
    expect(within(list).getAllByRole('listitem').map((li) => li.textContent)).toEqual([
      'Total Students30', 'Present25', 'Absent3', 'Late1', 'Excused2',
    ]);
  });
});
