import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, fireEvent, waitFor } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, user: { id: 'u1' } }),
}));

const createMutateAsync = vi.fn().mockResolvedValue({ id: 'lr-new' });
vi.mock('@/hooks/queries/useStaff', () => ({
  useCreateLeaveRequest: () => ({ mutateAsync: createMutateAsync, isPending: false }),
  useApproveLeaveRequest: () => ({ mutateAsync: vi.fn(), isPending: false }),
  useRejectLeaveRequest: () => ({ mutateAsync: vi.fn(), isPending: false }),
}));

vi.mock('@/components/ui/card', () => ({
  Card: ({ children, ...props }: any) => <div data-testid="card" {...props}>{children}</div>,
  CardContent: ({ children, ...props }: any) => <div data-testid="cardcontent" {...props}>{children}</div>,
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, ...props }: any) => <button data-testid="button" {...props}>{children}</button>,
}));

vi.mock('@/components/ui/badge', () => ({
  Badge: ({ children, ...props }: any) => <div data-testid="badge" {...props}>{children}</div>,
}));

vi.mock('@/components/ui/input', () => ({
  Input: ({ ...props }: any) => <input data-testid="input" {...props} />,
}));

vi.mock('@/components/ui/label', () => ({
  Label: ({ children, ...props }: any) => <label data-testid="label" {...props}>{children}</label>,
}));

vi.mock('@/components/ui/textarea', () => ({
  Textarea: ({ ...props }: any) => <textarea data-testid="textarea" {...props} />,
}));

vi.mock('@/components/ui/dialog', () => ({
  Dialog: ({ children, ...props }: any) => <div data-testid="dialog" {...props}>{children}</div>,
  DialogContent: ({ children, ...props }: any) => <div data-testid="dialogcontent" {...props}>{children}</div>,
  DialogDescription: ({ children, ...props }: any) => <div data-testid="dialogdescription" {...props}>{children}</div>,
  DialogFooter: ({ children, ...props }: any) => <div data-testid="dialogfooter" {...props}>{children}</div>,
  DialogHeader: ({ children, ...props }: any) => <div data-testid="dialogheader" {...props}>{children}</div>,
  DialogTitle: ({ children, ...props }: any) => <div data-testid="dialogtitle" {...props}>{children}</div>,
}));

vi.mock('@/components/ui/select', () => ({
  Select: ({ children, ...props }: any) => <div data-testid="select" {...props}>{children}</div>,
  SelectContent: ({ children, ...props }: any) => <div data-testid="selectcontent" {...props}>{children}</div>,
  SelectItem: ({ children, ...props }: any) => <div data-testid="selectitem" {...props}>{children}</div>,
  SelectTrigger: ({ children, ...props }: any) => <div data-testid="selecttrigger" {...props}>{children}</div>,
  SelectValue: ({ ...props }: any) => <div data-testid="selectvalue" {...props} />,
}));

vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));
vi.mock('date-fns', () => ({ format: vi.fn(() => 'Jan 01, 2025') }));

import { LeaveRequestsList, CreateLeaveRequestDialog } from '@/pages/staff/LeaveManagementComponents';
import type { LeaveRequest } from '@/pages/staff/LeaveManagementComponents';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

// REAL backend shape: leave-requests.service returns
// staff:{ id, staff_number, profiles:{ full_name } } — profiles is a SIBLING of
// users on the staff row, NOT nested under users. The previous fixtures used a
// fabricated users.profiles.full_name path, which is why this suite passed green
// while production rendered a blank staff name.
const sampleRequests: LeaveRequest[] = [
  {
    id: 'lr1',
    staff_id: 's1',
    leave_type: 'annual',
    start_date: '2025-02-01',
    end_date: '2025-02-05',
    days_count: 5,
    created_at: '2025-01-01T00:00:00Z',
    reason: 'Family vacation',
    status: 'pending',
    staff: { id: 's1', staff_number: 'EMP-001', profiles: { full_name: 'Jane Smith' } },
  },
  {
    id: 'lr2',
    staff_id: 's2',
    leave_type: 'sick',
    start_date: '2025-01-10',
    end_date: '2025-01-12',
    days_count: 3,
    created_at: '2025-01-01T00:00:00Z',
    reason: 'Medical leave',
    status: 'approved',
    staff: { id: 's2', staff_number: 'EMP-002', profiles: { full_name: 'John Doe' } },
  },
];

describe('LeaveRequestsList', () => {
  it('renders without crashing with empty requests', () => {
    const { container } = wrap(<LeaveRequestsList requests={[]} showActions={false} />);
    expect(container).toBeTruthy();
  });

  it('shows empty state message when no requests', () => {
    const { container } = wrap(<LeaveRequestsList requests={[]} showActions={false} />);
    expect(container.textContent).toContain('No leave requests found');
  });

  it('renders a list of requests', () => {
    const { container } = wrap(<LeaveRequestsList requests={sampleRequests} showActions={false} />);
    expect(container.textContent).toContain('Jane Smith');
    expect(container.textContent).toContain('John Doe');
  });

  it('reads a partially approved status as words, not snake_case', () => {
    const partial: LeaveRequest = { ...sampleRequests[0], status: 'partially_approved' };
    const { container } = wrap(<LeaveRequestsList requests={[partial]} showActions={false} />);
    expect(container.textContent).toContain('partially approved');
    expect(container.textContent).not.toContain('partially_approved');
  });

  it('falls back to staff_number when profiles.full_name is missing', () => {
    const noName: LeaveRequest = {
      ...sampleRequests[0],
      id: 'lr3',
      staff: { id: 's3', staff_number: 'EMP-003', profiles: null },
    };
    const { container } = wrap(<LeaveRequestsList requests={[noName]} showActions={false} />);
    expect(container.textContent).toContain('EMP-003');
  });

  it('shows the category, not a blank line, for a manager row without a reason', () => {
    const managerRow: LeaveRequest = {
      ...sampleRequests[0],
      reason: undefined,
      reason_category: 'family',
    };
    const { container } = wrap(<LeaveRequestsList requests={[managerRow]} showActions={false} />);
    expect(container.textContent).toContain('family');
    expect(container.textContent).not.toContain('Family vacation');
  });

  it('renders no blank reason line when the row carries neither reason nor category', () => {
    const bare: LeaveRequest = { ...sampleRequests[0], reason: undefined };
    const { container } = wrap(<LeaveRequestsList requests={[bare]} showActions={false} />);
    const empty = Array.from(container.querySelectorAll('div')).filter(
      (el) => el.childElementCount === 0 && el.textContent === '',
    );
    expect(empty).toHaveLength(0);
  });

  it('renders no day count when the row carries none instead of "0 days"', () => {
    const noDays: LeaveRequest = { ...sampleRequests[0], days_count: null };
    const { container } = wrap(<LeaveRequestsList requests={[noDays]} showActions={false} />);
    expect(container.textContent).not.toContain('days)');
  });

  it('renders approve/reject buttons when showActions is true and status is pending', () => {
    const { container } = wrap(<LeaveRequestsList requests={sampleRequests} showActions={true} />);
    const buttons = container.querySelectorAll('[data-testid="button"]');
    expect(buttons.length).toBeGreaterThan(0);
  });

  it('renders no approve/reject buttons when showActions is false', () => {
    const { container } = wrap(<LeaveRequestsList requests={sampleRequests} showActions={false} />);
    // With showActions=false there are no Approve/Reject action buttons in the list rows.
    // The reject dialog (always mounted) may render Cancel/Reject buttons — just verify
    // that the list items themselves have no approve/reject controls by checking text.
    expect(container.textContent).not.toContain('Approve');
  });
});

describe('CreateLeaveRequestDialog', () => {
  beforeEach(() => createMutateAsync.mockClear());

  it('submits WITHOUT staff_id — it is resolved server-side from the JWT (R-LEAVE self-service)', async () => {
    // Regression guard: the dialog previously sent `staff_id: user?.staff_id ||
    // ''` (the Supabase User has no staff_id), so every submit shipped an empty
    // string the backend @IsUUID rejected with a 400. The create endpoint now
    // resolves the caller's own staff PK server-side, so the client must send
    // ONLY the form fields and never a (junk) staff_id.
    const { container } = wrap(<CreateLeaveRequestDialog open={true} onOpenChange={vi.fn()} />);
    const dateInputs = container.querySelectorAll('[data-testid="input"]');
    fireEvent.change(dateInputs[0], { target: { value: '2026-07-01' } });
    fireEvent.change(dateInputs[1], { target: { value: '2026-07-05' } });
    const reason = container.querySelector('[data-testid="textarea"]')!;
    fireEvent.change(reason, { target: { value: 'Family vacation' } });

    const submitBtn = Array.from(
      container.querySelectorAll('[data-testid="button"]'),
    ).find((b) => b.textContent?.includes('Submit Request'))!;
    fireEvent.click(submitBtn);

    await waitFor(() => expect(createMutateAsync).toHaveBeenCalledTimes(1));
    const payload = createMutateAsync.mock.calls[0][0];
    expect(payload).not.toHaveProperty('staff_id');
    expect(payload).toEqual({
      leave_type: 'annual',
      start_date: '2026-07-01',
      end_date: '2026-07-05',
      reason: 'Family vacation',
      intent_id: expect.any(String),
    });
  });

  it('renders without crashing when closed', () => {
    const { container } = wrap(<CreateLeaveRequestDialog open={false} onOpenChange={vi.fn()} />);
    expect(container).toBeTruthy();
  });

  it('renders dialog structure', () => {
    const { container } = wrap(<CreateLeaveRequestDialog open={false} onOpenChange={vi.fn()} />);
    expect(container.querySelector('[data-testid="dialog"]')).toBeTruthy();
  });

  it('offers only backend-valid leave types (bereavement, not compassionate)', () => {
    // The backend CreateLeaveRequestDto.leave_type is @IsEnum(LeaveType) where
    // LeaveType has no `compassionate` member — the equivalent is `bereavement`.
    // Offering Compassionate Leave would 400 on submit, so it must be gone.
    const { container } = wrap(<CreateLeaveRequestDialog open={true} onOpenChange={vi.fn()} />);
    const options = Array.from(
      container.querySelectorAll('[data-testid="selectitem"]'),
    ).map((el) => (el as HTMLElement).getAttribute('value'));
    expect(options).not.toContain('compassionate');
    expect(options).toContain('bereavement');
    expect(options).toEqual([
      'annual',
      'sick',
      'maternity',
      'paternity',
      'bereavement',
      'study',
      'unpaid',
      'other',
    ]);
  });
});
