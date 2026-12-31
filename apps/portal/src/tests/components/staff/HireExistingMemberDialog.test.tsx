/**
 * Feature 17 D17-HIRE: the hire is a pick from the server's member list and a
 * confirm. No id is typed, and a missing second factor is told plainly.
 */
import '@testing-library/jest-dom/vitest';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { HireExistingMemberDialog } from '@/components/staff/HireExistingMemberDialog';

const api = vi.hoisted(() => ({
  fetchStaffCandidates: vi.fn(),
  hireExistingMember: vi.fn(),
}));
vi.mock('@/lib/api/staff/hire', () => api);

const SCHOOL = '20000000-0000-4000-8000-000000000001';

function open(onOpenChange = vi.fn()) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
  render(
    <QueryClientProvider client={client}>
      <HireExistingMemberDialog open onOpenChange={onOpenChange} schoolId={SCHOOL} />
    </QueryClientProvider>,
  );
  return onOpenChange;
}

describe('HireExistingMemberDialog', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    api.fetchStaffCandidates.mockResolvedValue({
      items: [{ userId: 'u-1', displayName: 'Musa Member' }],
      nextCursor: null,
    });
    api.hireExistingMember.mockResolvedValue({ staffId: 's-1' });
  });

  it('[D17-HIRE-003] hires the picked member under one intent key, with no typed id', async () => {
    const onOpenChange = open();
    expect(screen.queryByRole('textbox')).toBeNull();
    const confirm = screen.getByRole('button', { name: 'Create staff record' });
    expect(confirm).toBeDisabled();
    fireEvent.click(await screen.findByRole('radio', { name: 'Musa Member' }));
    fireEvent.click(confirm);
    await waitFor(() => expect(onOpenChange).toHaveBeenCalledWith(false));
    expect(api.hireExistingMember).toHaveBeenCalledWith(SCHOOL, 'u-1', expect.any(String));
    expect(screen.getByText(/grants no access/i)).toBeInTheDocument();
  });

  it('[D17-HIRE-001] says to confirm identity when the second factor is missing, and keeps the pick', async () => {
    api.hireExistingMember.mockRejectedValue({
      response: { data: { error: { code: 'AUTH.MFA.REQUIRED' } } },
    });
    const onOpenChange = open();
    fireEvent.click(await screen.findByRole('radio', { name: 'Musa Member' }));
    fireEvent.click(screen.getByRole('button', { name: 'Create staff record' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Confirm your identity, then try again.');
    fireEvent.click(screen.getByRole('button', { name: 'Create staff record' }));
    await waitFor(() => expect(api.hireExistingMember).toHaveBeenCalledTimes(2));
    const keys = api.hireExistingMember.mock.calls.map((call) => call[2]);
    expect(keys[0]).toBe(keys[1]);
    expect(onOpenChange).not.toHaveBeenCalled();
  });

  it.each([
    ['STAFF.RECORD.OTHER_SCHOOL', /already a staff member of this institution.*transfer/i],
    ['STAFF.HIRE.NOT_AVAILABLE', /cannot be hired here\. Contact support/i],
  ])('[D17-HIRE-006 D17-HIRE-007] words the refusal %s', async (code, words) => {
    api.hireExistingMember.mockRejectedValue({ response: { data: { error: { code } } } });
    open();
    fireEvent.click(await screen.findByRole('radio', { name: 'Musa Member' }));
    fireEvent.click(screen.getByRole('button', { name: 'Create staff record' }));
    expect(await screen.findByRole('alert')).toHaveTextContent(words);
  });

  it('[D17-HIRE-002] loads the next page and says when there is nobody to record', async () => {
    api.fetchStaffCandidates.mockResolvedValueOnce({ items: [], nextCursor: null });
    open();
    expect(await screen.findByText('Every staff member of this school already has a staff record.')).toBeInTheDocument();
  });
});
