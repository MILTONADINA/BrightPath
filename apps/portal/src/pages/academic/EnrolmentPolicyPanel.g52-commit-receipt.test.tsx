/**
 * G5.2 / INV-VERIFY-191, enrolment-prerequisite policy: a draft is "saved" only
 * with its receipt; a 5xx, a 408 or a lost answer is "not confirmed" (never
 * "nothing changed") and the retry reuses the intent; a coded refusal is not success.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { EnrolmentPolicyPanel } from './EnrolmentPolicyPanel';

const { post } = vi.hoisted(() => ({ post: vi.fn() }));
vi.mock('@/lib/api/backend-api-client', () => ({ backendApi: { post } }));

const answered = (status: number, code?: string) =>
  Object.assign(new Error('answered'), { response: { status, data: { code } } });
const DRAFT = { data: { id: 'draft-1', version_no: 1, status: 'draft', prerequisite_kinds: ['ACCEPTED_OFFER'] } };

function saveDraft() {
  fireEvent.click(screen.getByRole('button', { name: /save draft/i }));
}

function mountAndType() {
  render(<EnrolmentPolicyPanel organizationId="school-1" />);
  fireEvent.change(screen.getByLabelText(/prerequisite kinds/i), { target: { value: 'ACCEPTED_OFFER' } });
}

describe('G5.2 enrolment policy: saved only with the receipt', () => {
  beforeEach(() => post.mockReset());

  it.each([
    ['no answer', Object.assign(new Error('Network Error'), { code: 'ERR_NETWORK' })],
    ['a 408', answered(408)],
    ['a 503', answered(503)],
  ])('%s is "not confirmed" and the retry reuses the intent', async (_label, failure) => {
    post.mockRejectedValueOnce(failure).mockResolvedValueOnce(DRAFT);
    mountAndType();
    saveDraft();
    expect(await screen.findByText(/not confirmed/i)).toBeInTheDocument();
    expect(screen.queryByText(/nothing changed/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/draft saved/i)).not.toBeInTheDocument();
    saveDraft();
    await waitFor(() => expect(screen.getByText(/draft saved/i)).toBeInTheDocument());
    expect(post.mock.calls[1][1].intent_id).toBe(post.mock.calls[0][1].intent_id);
  });

  it('a coded 409 refusal is shown with its reason and no saved state', async () => {
    post.mockRejectedValueOnce(answered(409, 'ENROLMENT_POLICY_INTENT_REUSED'));
    mountAndType();
    saveDraft();
    expect(await screen.findByText(/already saved with different kinds/i)).toBeInTheDocument();
    expect(screen.queryByText(/draft saved/i)).not.toBeInTheDocument();
  });
});
