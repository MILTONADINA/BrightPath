import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { EnrolmentPolicyPanel } from './EnrolmentPolicyPanel';

// Row BP-ENROLMENT-CREATE-001 (LB-07-ACADEMIC). The panel posts the school's kinds
// as a draft, publishes only a saved draft, keeps each intent for retries, and
// shows a coded refusal without claiming a save.

const { post } = vi.hoisted(() => ({ post: vi.fn() }));
vi.mock('@/lib/api/backend-api-client', () => ({ backendApi: { post } }));

const SCHOOL = '22222222-2222-4222-8222-222222222222';
const DRAFT_ID = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';

function typeKinds(value: string) {
  fireEvent.change(screen.getByLabelText(/prerequisite kinds/i), {
    target: { value },
  });
}

describe('BP-ENROLMENT-CREATE-001 EnrolmentPolicyPanel', () => {
  beforeEach(() => {
    post.mockReset();
  });

  it('keeps Save draft disabled until the kinds are valid, and Publish disabled until a draft exists', () => {
    render(<EnrolmentPolicyPanel organizationId={SCHOOL} />);
    expect(screen.getByRole('button', { name: /save draft/i })).toBeDisabled();
    expect(screen.getByRole('button', { name: /publish draft/i })).toBeDisabled();

    typeKinds('accepted offer');
    expect(screen.getByRole('button', { name: /save draft/i })).toBeDisabled();

    typeKinds('ACCEPTED_OFFER');
    expect(screen.getByRole('button', { name: /save draft/i })).toBeEnabled();
  });

  it('drafts with the school kinds and a client intent, then publishes that draft with its own intent', async () => {
    post
      .mockResolvedValueOnce({
        data: {
          id: DRAFT_ID,
          version_no: 1,
          status: 'draft',
          prerequisite_kinds: ['ACCEPTED_OFFER'],
        },
      })
      .mockResolvedValueOnce({
        data: {
          id: DRAFT_ID,
          version_no: 1,
          status: 'published',
          prerequisite_kinds: ['ACCEPTED_OFFER'],
        },
      });
    render(<EnrolmentPolicyPanel organizationId={SCHOOL} />);
    typeKinds('ACCEPTED_OFFER');
    fireEvent.click(screen.getByRole('button', { name: /save draft/i }));

    await waitFor(() =>
      expect(screen.getByRole('button', { name: /publish draft/i })).toBeEnabled(),
    );
    expect(post).toHaveBeenNthCalledWith(
      1,
      '/enrolment-prerequisite-policies',
      expect.objectContaining({
        organization_id: SCHOOL,
        prerequisite_kinds: ['ACCEPTED_OFFER'],
        intent_id: expect.any(String),
      }),
    );

    fireEvent.click(screen.getByRole('button', { name: /publish draft/i }));
    await waitFor(() =>
      expect(screen.getByText(/version 1 is published/i)).toBeInTheDocument(),
    );
    expect(post).toHaveBeenNthCalledWith(
      2,
      `/enrolment-prerequisite-policies/${DRAFT_ID}/publish`,
      expect.objectContaining({ organization_id: SCHOOL, intent_id: expect.any(String) }),
    );
  });

  it('reuses the same draft intent when the same draft is retried after a lost response', async () => {
    post
      .mockRejectedValueOnce(new Error('network'))
      .mockResolvedValueOnce({
        data: { id: DRAFT_ID, version_no: 1, status: 'draft', prerequisite_kinds: ['ACCEPTED_OFFER'] },
      });
    render(<EnrolmentPolicyPanel organizationId={SCHOOL} />);
    typeKinds('ACCEPTED_OFFER');
    fireEvent.click(screen.getByRole('button', { name: /save draft/i }));
    await waitFor(() =>
      expect(screen.getByText(/could not confirm whether this was saved/i)).toBeInTheDocument(),
    );
    expect(screen.queryByText(/nothing changed/i)).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: /save draft/i }));
    await waitFor(() =>
      expect(screen.getByRole('button', { name: /publish draft/i })).toBeEnabled(),
    );
    expect(post.mock.calls[0][1].intent_id).toBe(post.mock.calls[1][1].intent_id);
  });

  it('shows the coded refusal and does not claim a save when the server refuses a reused intent', async () => {
    post.mockRejectedValueOnce({
      response: { data: { code: 'ENROLMENT_POLICY_INTENT_REUSED' } },
    });
    render(<EnrolmentPolicyPanel organizationId={SCHOOL} />);
    typeKinds('ACCEPTED_OFFER');
    fireEvent.click(screen.getByRole('button', { name: /save draft/i }));
    await waitFor(() =>
      expect(
        screen.getByText(/already saved with different kinds/i),
      ).toBeInTheDocument(),
    );
    expect(screen.getByRole('button', { name: /publish draft/i })).toBeDisabled();
    expect(screen.queryByText(/draft saved/i)).toBeNull();
  });
});
