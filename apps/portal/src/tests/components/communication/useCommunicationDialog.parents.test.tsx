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
const STUDENT_WITH_ACCOUNT = {
  id: 'student-row-1',
  recipient_id: '22222222-2222-2222-2222-222222222222',
  full_name: 'Kofi Mensah',
  admission_number: 'ADM-7',
};
const STUDENT_NO_ACCOUNT = {
  id: 'student-row-2', recipient_id: null, full_name: 'No Profile', admission_number: 'ADM-8',
};
const STAFF_WITH_ACCOUNT = {
  id: 'staff-row-1',
  recipient_id: '33333333-3333-3333-3333-333333333333',
  full_name: 'Amina Yusuf',
  staff_number: 'ST-9',
};
const STAFF_NO_ACCOUNT = {
  id: 'staff-row-2', recipient_id: null, full_name: 'No Staff Profile', staff_number: 'ST-10',
};

const createMutateAsync = vi.fn();
const addMutateAsync = vi.fn().mockResolvedValue({});
const sendMutateAsync = vi.fn().mockResolvedValue({ id: 'comm-1' });
const toastMock = vi.hoisted(() => vi.fn());

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', school_id: 's1' } }),
}));

vi.mock('@/hooks/useCommunication', () => ({
  useCreateCommunication: () => ({ mutateAsync: createMutateAsync }),
  useAddCommunicationRecipients: () => ({ mutateAsync: addMutateAsync }),
  useSendCommunication: () => ({ mutateAsync: sendMutateAsync }),
  useStudentsForCommunication: () => ({ data: [STUDENT_WITH_ACCOUNT, STUDENT_NO_ACCOUNT] }),
  useParentsForCommunication: () => ({ data: [PARENT_WITH_ACCOUNT, PARENT_NO_ACCOUNT] }),
  useStaffForCommunication: () => ({ data: [STAFF_WITH_ACCOUNT, STAFF_NO_ACCOUNT] }),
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
vi.mock('@/hooks/useToast', () => ({ toast: toastMock }));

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
    toastMock.mockReset();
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

  it('reuses one draft idempotency key across repeated submissions of the open dialog', async () => {
    const { result } = renderHook(() => useCommunicationDialog(options));
    act(() => result.current.handleSelectAll('parents'));
    await act(async () => {
      await result.current.handleSubmit({ preventDefault: vi.fn() } as unknown as React.FormEvent);
      await result.current.handleSubmit({ preventDefault: vi.fn() } as unknown as React.FormEvent);
    });
    const firstKey = createMutateAsync.mock.calls[0][0].idempotencyKey;
    const secondKey = createMutateAsync.mock.calls[1][0].idempotencyKey;
    expect(firstKey).toEqual(expect.any(String));
    expect(secondKey).toBe(firstKey);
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

  it('rejects more than 100 recipients before creating an orphan draft', async () => {
    const { result } = renderHook(() => useCommunicationDialog(options));
    act(() => {
      Array.from({ length: 101 }, (_, index) => `recipient-${index}`).forEach((id) => {
        result.current.handleRecipientChange('students', id, true);
      });
    });
    expect(result.current.formData.recipients.students).toHaveLength(101);

    await act(async () => {
      await result.current.handleSubmit({ preventDefault: vi.fn() } as unknown as React.FormEvent);
    });

    expect(createMutateAsync).not.toHaveBeenCalled();
    expect(addMutateAsync).not.toHaveBeenCalled();
    expect(sendMutateAsync).not.toHaveBeenCalled();
    expect(options.onOpenChange).not.toHaveBeenCalled();
    expect(toastMock).toHaveBeenCalledWith(expect.objectContaining({ variant: 'destructive' }));
  });

  it('still accepts the backend maximum of exactly 100 recipients', async () => {
    const { result } = renderHook(() => useCommunicationDialog(options));
    act(() => {
      Array.from({ length: 100 }, (_, index) => `recipient-${index}`).forEach((id) => {
        result.current.handleRecipientChange('students', id, true);
      });
    });
    expect(result.current.formData.recipients.students).toHaveLength(100);

    await act(async () => {
      await result.current.handleSubmit({ preventDefault: vi.fn() } as unknown as React.FormEvent);
    });

    expect(createMutateAsync).toHaveBeenCalledTimes(1);
    expect(addMutateAsync).toHaveBeenCalledWith(expect.objectContaining({
      recipients: expect.any(Array),
    }));
    expect(addMutateAsync.mock.calls[0][0].recipients).toHaveLength(100);
    expect(sendMutateAsync).toHaveBeenCalledWith('comm-1');
    expect(options.onOpenChange).toHaveBeenCalledWith(false);
  });

  it('getRecipientDetails resolves the parent full_name by recipient_id', () => {
    const { result } = renderHook(() => useCommunicationDialog(options));
    act(() => result.current.handleSelectAll('parents'));
    const details = result.current.getRecipientDetails();
    expect(details).toEqual([{ name: 'Ada Lovelace', type: 'Parent' }]);
  });

  it('uses flat student and staff DTOs and selects their profile recipient IDs', async () => {
    const { result } = renderHook(() => useCommunicationDialog(options));

    expect(result.current.getFilteredStudents()).toEqual([STUDENT_WITH_ACCOUNT]);
    expect(result.current.getFilteredStaff()).toEqual([STAFF_WITH_ACCOUNT]);
    act(() => {
      result.current.handleSelectAll('students');
      result.current.handleSelectAll('staff');
    });

    expect(result.current.formData.recipients.students).toEqual([STUDENT_WITH_ACCOUNT.recipient_id]);
    expect(result.current.formData.recipients.staff).toEqual([STAFF_WITH_ACCOUNT.recipient_id]);
    expect(result.current.getRecipientDetails()).toEqual([
      { name: 'Kofi Mensah', type: 'Student' },
      { name: 'Amina Yusuf', type: 'Staff' },
    ]);

    await act(async () => {
      await result.current.handleSubmit({ preventDefault: vi.fn() } as unknown as React.FormEvent);
    });
    expect(addMutateAsync).toHaveBeenCalledWith({
      communicationId: 'comm-1',
      recipients: [
        { recipient_id: STUDENT_WITH_ACCOUNT.recipient_id, recipient_type: 'student' },
        { recipient_id: STAFF_WITH_ACCOUNT.recipient_id, recipient_type: 'staff' },
      ],
    });
  });
});
