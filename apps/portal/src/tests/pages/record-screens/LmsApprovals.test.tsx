import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import LmsApprovals from '@/pages/record-screens/LmsApprovals';

const { request, confirm } = vi.hoisted(() => ({ request: vi.fn(), confirm: vi.fn() }));
vi.mock('@/lib/backend-api', () => ({ backendApi: { request } }));
vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ user: { id: 'reviewer' }, profile: { tenant_id: 'tenant' }, getCurrentOrganizationId: () => 'school' }),
}));
vi.mock('@/lib/web-session/session-mode', () => ({ isBffSessionMode: () => true }));
// FR-009.d sections have their own tests; this one counts the proof requests.
vi.mock('@/pages/record-screens/LmsGovernanceApprovals', () => ({ default: () => null }));
vi.mock('@/pages/record-screens/LmsResourceDrafts', () => ({ default: () => null }));
import { registerStepUpHandler } from '@/lib/web-session/step-up-broker';

it('AC2a reviews a pending proof, retries once with the same intent, then hides revoked data', async () => {
  const row = { id: 'draft-1', action: 'record', proofKind: 'anti_replay', reason: 'Reviewed evidence', version: 1 };
  const unregister = registerStepUpHandler(confirm.mockResolvedValue(true));
  try {
    request.mockResolvedValueOnce({ data: { items: [row], nextAfter: null } })
      .mockRejectedValueOnce({ response: { data: { code: 'AUTH.ELEVATION.REQUIRED' } } })
      .mockResolvedValueOnce({ data: { ...row, stage: 'published' } })
      .mockRejectedValueOnce({ response: { status: 404 } });
    render(<LmsApprovals />);
    fireEvent.click(await screen.findByRole('button', { name: /Reviewed evidence/ }));
    const approve = screen.getByRole('button', { name: 'Approve' });
    fireEvent.click(approve);
    fireEvent.click(approve);
    await waitFor(() => expect(request).toHaveBeenCalledTimes(4));
    expect(confirm).toHaveBeenCalledWith('SCHOOL_DUTY', undefined);
    const [list, first, retry] = request.mock.calls.map(([call]) => call);
    expect(list.params.schoolId).toBe('school');
    expect(first.url).toBe('/lms/governed/offline-quiz-proofs/drafts/draft-1/publication');
    expect(first.data).toEqual({ schoolId: 'school', intentId: expect.any(String) });
    expect(first.headers['Idempotency-Key']).toBe(first.data.intentId);
    expect(retry).toEqual(first);
    expect(await screen.findByText(/Unable to load/)).toBeVisible();
    expect(screen.queryByText(/Reviewed evidence/)).toBeNull();
  } finally {
    unregister();
  }
});
