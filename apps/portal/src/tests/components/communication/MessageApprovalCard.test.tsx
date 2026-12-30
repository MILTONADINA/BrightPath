import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, within } from '@testing-library/react';
import type { MessageApprovalWithDetails } from '@/types/communication';

const ap = vi.hoisted(() => ({
  approvals: undefined as MessageApprovalWithDetails[] | undefined,
  isLoading: false,
  isPending: false,
  mutate: vi.fn(),
}));

vi.mock('@/hooks/useCommunicationPermissions', () => ({
  useMessageApprovals: () => ({ data: ap.approvals, isLoading: ap.isLoading }),
  useApproveMessage: () => ({ mutate: ap.mutate, isPending: ap.isPending }),
}));

vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

import { MessageApprovalCard } from '@/components/communication/MessageApprovalCard';

const approval = (id: string, status: MessageApprovalWithDetails['status'], preview: string, recipient_count: number | null): MessageApprovalWithDetails => ({
  id, tenant_id: 't1', message_id: `msg-${id}`, reviewer_role: 'principal', status,
  created_at: new Date().toISOString(), updated_at: new Date().toISOString(),
  recipient_count, message_preview: preview, requested_by_profile: { full_name: 'Jane Teacher' },
});

beforeEach(() => {
  ap.approvals = [
    approval('a1', 'pending', 'Trip to the museum on Friday', 42),
    approval('a2', 'approved', 'Already approved notice', 10),
  ];
  ap.isLoading = false;
  ap.isPending = false;
  ap.mutate.mockReset();
});

describe('MessageApprovalCard', () => {
  it('shows a loading message while approvals load', () => {
    ap.isLoading = true;
    render(<MessageApprovalCard />);
    expect(screen.getByText('Loading approvals...')).toBeInTheDocument();
  });

  it('renders nothing when there are no pending approvals', () => {
    ap.approvals = [approval('a2', 'approved', 'Already approved notice', 10)];
    const { container } = render(<MessageApprovalCard />);
    expect(container).toBeEmptyDOMElement();
  });

  it('lists only pending approvals with requester, preview and recipient count', () => {
    render(<MessageApprovalCard />);
    expect(screen.getByText('1 pending')).toBeInTheDocument();
    expect(screen.getByText('Jane Teacher')).toBeInTheDocument();
    expect(screen.getByText('Trip to the museum on Friday')).toBeInTheDocument();
    expect(screen.getByText('42 recipients')).toBeInTheDocument();
    expect(screen.queryByText('Already approved notice')).not.toBeInTheDocument();
  });

  it('approves the pending approval by id', () => {
    render(<MessageApprovalCard />);
    fireEvent.click(screen.getByRole('button', { name: 'Approve' }));
    expect(ap.mutate).toHaveBeenCalledWith({ approvalId: 'a1', status: 'approved' });
  });

  it('rejects only after a reason is entered, sending the reason with the approval id', () => {
    render(<MessageApprovalCard />);
    fireEvent.click(screen.getByRole('button', { name: 'Reject' }));
    const dialog = screen.getByRole('dialog');
    const confirm = within(dialog).getByRole('button', { name: 'Reject Message' });
    expect(confirm).toBeDisabled();
    expect(ap.mutate).not.toHaveBeenCalled();

    fireEvent.change(within(dialog).getByPlaceholderText('Enter reason for rejection...'), { target: { value: 'Wrong date' } });
    fireEvent.click(confirm);
    expect(ap.mutate).toHaveBeenCalledWith(
      { approvalId: 'a1', status: 'rejected', rejectionReason: 'Wrong date' },
      expect.objectContaining({ onSuccess: expect.any(Function) }),
    );
  });
});
