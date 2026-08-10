import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook, act } from '@testing-library/react';
import type { ParentRecipient } from '@/components/communication/hooks/useCommunicationDialog';

// Backend GET /communications/recipients/parents returns guardians shaped as
// { id, recipient_id (user_id UUID), full_name, email, phone }. The recipient_id
// is the value the backend @IsUUID() RecipientItemDto.recipient_id accepts.
const PARENT_WITH_ACCOUNT: ParentRecipient = {
  recipient_id: '11111111-1111-1111-1111-111111111111',
  full_name: 'Ada Lovelace',
  email: 'ada@example.com',
  phone: '+254700000001',
};
// A guardian with NO linked user account → recipient_id is null. The backend
// would silently drop it, so the hook must not surface it as selectable.
const PARENT_NO_ACCOUNT: ParentRecipient = {
  recipient_id: null,
  full_name: 'Grace Hopper',
  email: 'grace@example.com',
  phone: '+254700000002',
};

const createMutateAsync = vi.fn();
const addMutateAsync = vi.fn().mockResolvedValue({});
const sendMutateAsync = vi.fn().mockResolvedValue({ id: 'comm-1' });

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', school_id: 's1' } }),
}));

vi.mock('@/hooks/useCommunication', () => ({
  useCreateCommunication: () => ({ mutateAsync: createMutateAsync }),
  useAddCommunicationRecipients: () => ({ mutateAsync: addMutateAsync }),
  useSendCommunication: () => ({ mutateAsync: sendMutateAsync }),
  useStudentsForCommunication: () => ({ data: [] }),
  useParentsForCommunication: () => ({ data: [PARENT_WITH_ACCOUNT, PARENT_NO_ACCOUNT] }),
  useStaffForCommunication: () => ({ data: [] }),
}));

vi.mock('@/hooks/useAcademicData', () => ({ useClassSections: () => ({ data: [] }) }));
vi.mock('@/hooks/queries/useStaff', () => ({ useDepartments: () => ({ data: [] }) }));
vi.mock('@/lib/api/communication', () => ({
  fetchClassEnrollmentIds: vi.fn(),
  fetchDepartmentStaffIds: vi.fn(),
  RECIPIENT_GROUP_RESOLUTION_UNAVAILABLE: 'group-resolution-unavailable',
}));
vi.mock('@/lib/production-logger', () => ({
  prodConsole: { error: vi.fn() },
}));

import { useCommunicationDialog } from '@/components/communication/hooks/useCommunicationDialog';

const options = {
  open: true,
  onOpenChange: vi.fn(),
};

describe('useCommunicationDialog — parent recipients', () => {
  beforeEach(() => {
    createMutateAsync.mockReset().mockResolvedValue({ id: 'comm-1' });
    addMutateAsync.mockReset().mockResolvedValue({});
    sendMutateAsync.mockReset().mockResolvedValue({ id: 'comm-1' });
    options.onOpenChange.mockReset();
  });

  it('getFilteredParents hides guardians without a linked account (null recipient_id)', () => {
    const { result } = renderHook(() => useCommunicationDialog(options));
    const filtered = result.current.getFilteredParents();
    expect(filtered).toHaveLength(1);
    expect(filtered[0].recipient_id).toBe(PARENT_WITH_ACCOUNT.recipient_id);
    expect(filtered[0].full_name).toBe('Ada Lovelace');
  });

  it('handleSelectAll("parents") selects the UUID recipient_id, not the email', () => {
    const { result } = renderHook(() => useCommunicationDialog(options));
    act(() => result.current.handleSelectAll('parents'));
    expect(result.current.formData.recipients.parents).toEqual([
      PARENT_WITH_ACCOUNT.recipient_id,
    ]);
  });

  it('handleSubmit sends parent recipient_id as a real UUID the @IsUUID() backend accepts', async () => {
    const { result } = renderHook(() => useCommunicationDialog(options));
    act(() => result.current.handleSelectAll('parents'));
    await act(async () => {
      await result.current.handleSubmit({ preventDefault: vi.fn() } as unknown as React.FormEvent);
    });
    expect(addMutateAsync).toHaveBeenCalledWith({
      communicationId: 'comm-1',
      recipients: [
        { recipient_id: PARENT_WITH_ACCOUNT.recipient_id, recipient_type: 'parent' },
      ],
    });
    expect(sendMutateAsync).toHaveBeenCalledWith('comm-1');
    expect(addMutateAsync.mock.invocationCallOrder[0]).toBeLessThan(sendMutateAsync.mock.invocationCallOrder[0]);
    expect(options.onOpenChange).toHaveBeenCalledWith(false);
  });

  it('does not send or close if recipient attachment fails', async () => {
    addMutateAsync.mockRejectedValueOnce(new Error('recipient write failed'));
    const { result } = renderHook(() => useCommunicationDialog(options));
    act(() => result.current.handleSelectAll('parents'));

    await act(async () => {
      await result.current.handleSubmit({ preventDefault: vi.fn() } as unknown as React.FormEvent);
    });

    expect(sendMutateAsync).not.toHaveBeenCalled();
    expect(options.onOpenChange).not.toHaveBeenCalled();
  });

  it('getRecipientDetails resolves the parent full_name by recipient_id', () => {
    const { result } = renderHook(() => useCommunicationDialog(options));
    act(() => result.current.handleSelectAll('parents'));
    const details = result.current.getRecipientDetails();
    expect(details).toEqual([{ name: 'Ada Lovelace', type: 'Parent' }]);
  });
});
