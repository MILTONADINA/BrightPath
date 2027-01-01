/** FR-020: a cohort is frozen with one intent per content and picked, never typed. */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { screen, fireEvent, waitFor } from '@testing-library/react';
import { CohortWorkspace } from '@/pages/alumni/outcomes/CohortWorkspace';
import { envelopeError, ORG, renderWithProviders } from './outcome-test-utils';

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ user: { id: 'person' } }) }));
vi.mock('@/lib/api/backendApi', () => ({ backendApi: { get: vi.fn(), post: vi.fn() } }));
import { backendApi } from '@/lib/api/backendApi';
const get = backendApi.get as unknown as ReturnType<typeof vi.fn>;
const post = backendApi.post as unknown as ReturnType<typeof vi.fn>;

beforeEach(() => {
  vi.clearAllMocks();
  get.mockResolvedValue({ data: { data: [], next_cursor: null } });
});

describe('FR-020 cohort workspace', () => {
  it('resends the same intent after a refusal and picks what the server made', async () => {
    const onPick = vi.fn();
    renderWithProviders(<CohortWorkspace orgId={ORG} cohortId="" onPick={onPick} />);
    for (const [label, value] of [
      ['Period start', '2025-01-01'],
      ['Period end', '2025-12-31'],
      ['Graduated from year', '2020'],
      ['Graduated to year', '2024'],
      ['Provenance record reference', 'survey-1'],
      ['Selection-bias limits', 'urban respondents'],
    ]) {
      fireEvent.change(screen.getByLabelText(new RegExp(label)), { target: { value } });
    }
    post.mockRejectedValueOnce(envelopeError('OPERATION.NOT_PERMITTED'));
    fireEvent.click(screen.getByRole('button', { name: 'Freeze cohort' }));
    expect(await screen.findByText('You do not hold the grant to freeze cohorts.')).toBeInTheDocument();
    post.mockResolvedValueOnce({ data: { id: 'made' } });
    fireEvent.click(screen.getByRole('button', { name: 'Freeze cohort' }));
    await waitFor(() => expect(onPick).toHaveBeenCalledWith('made'));
    expect(post.mock.calls[1][1].intent_id).toBe(post.mock.calls[0][1].intent_id);
    expect(post.mock.calls[1][1].organization_id).toBe(ORG);
  });
});
