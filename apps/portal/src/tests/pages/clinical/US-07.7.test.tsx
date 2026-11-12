/**
 * US-07.7 (BP-HEALTH-REFERRAL-001): referral screen behaviour.
 * Written for the batch run; not executed by the authoring group.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('@/lib/api/backendApi', () => ({
  backendApi: { post: vi.fn(), patch: vi.fn() },
}));

import { backendApi } from '@/lib/api/backendApi';
import ReferralPage from '@/pages/clinical/referrals/ReferralPage';

const LEARNER = '6f1c2d3e-4a5b-4c6d-8e7f-901234567890';
const REFERRAL = '8b1c2d3e-4a5b-4c6d-8e7f-901234567892';
const post = backendApi.post as unknown as ReturnType<typeof vi.fn>;
const patch = backendApi.patch as unknown as ReturnType<typeof vi.fn>;

function renderPage() {
  const client = new QueryClient({ defaultOptions: { mutations: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={[`/clinical/referrals?learner_id=${LEARNER}`]}>
        <ReferralPage />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

async function fill(user: ReturnType<typeof userEvent.setup>, summary: string) {
  const recipient = screen.getByRole('textbox', { name: /recipient reference/i });
  const purpose = screen.getByRole('textbox', { name: /purpose code/i });
  const minimum = screen.getByRole('textbox', { name: /minimum information/i });
  await user.clear(recipient);
  await user.type(recipient, 'eye-clinic-01');
  await user.clear(purpose);
  await user.type(purpose, 'vision_follow_up');
  await user.clear(minimum);
  await user.type(minimum, summary);
}

const referral = (over: Record<string, unknown>) => ({
  data: {
    id: REFERRAL,
    version_no: 1,
    dispatch_state: 'pending',
    follow_up_state: 'open',
    replayed: false,
    ...over,
  },
});

describe('BPA-CLINICAL US-07.7', () => {
  beforeEach(() => {
    post.mockReset();
    patch.mockReset();
  });

  it('BP-HEALTH-REFERRAL-AC-001: sends only the minimum fields with an Idempotency-Key bound to the intent', async () => {
    post.mockResolvedValueOnce(referral({}));
    renderPage();
    const user = userEvent.setup();
    await fill(user, 'Reduced distance vision on screening');
    await user.click(screen.getByRole('button', { name: 'Issue referral' }));
    await screen.findByTestId('referral-status');

    const [path, body, config] = post.mock.calls[0];
    expect(path).toBe('/clinical/referrals');
    expect(Object.keys(body).sort()).toEqual(
      ['intent_id', 'learner_id', 'minimum_summary', 'purpose_code', 'recipient_ref'].sort(),
    );
    expect(config.headers['Idempotency-Key']).toBe(body.intent_id);
  });

  it('BP-HEALTH-REFERRAL-AC-001: shows dispatch outcome and follow-up as separate chips and never claims receipt', async () => {
    post.mockResolvedValueOnce(referral({ dispatch_state: 'sent', follow_up_state: 'open' }));
    renderPage();
    const user = userEvent.setup();
    await fill(user, 'Reduced distance vision on screening');
    await user.click(screen.getByRole('button', { name: 'Issue referral' }));

    const status = await screen.findByTestId('referral-status');
    expect(screen.getByTestId('referral-dispatch-chip')).toHaveTextContent('Sent, not confirmed');
    expect(screen.getByTestId('referral-follow-up-chip')).toHaveTextContent('Follow-up pending');
    expect(status).toHaveTextContent("BrightPath can't confirm the external clinician received this referral.");
    expect(status).not.toHaveTextContent(/\breceived\b(?! this referral)/i);
    expect(status).not.toHaveTextContent(/delivered|acknowledged by/i);
  });

  it('BP-HEALTH-REFERRAL-AC-001: an outcome_unknown dispatch shows "dispatch unconfirmed" and blocks any update', async () => {
    post.mockResolvedValueOnce(referral({ dispatch_state: 'outcome_unknown' }));
    renderPage();
    const user = userEvent.setup();
    await fill(user, 'Reduced distance vision on screening');
    await user.click(screen.getByRole('button', { name: 'Issue referral' }));

    expect(await screen.findByTestId('referral-dispatch-chip')).toHaveTextContent('Dispatch unconfirmed');
    expect(screen.getByTestId('referral-follow-up-chip')).toHaveTextContent('Follow-up pending');
    expect(screen.getByTestId('referral-unreconciled')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Save update' })).toBeDisabled();
    expect(patch).not.toHaveBeenCalled();
  });

  it('BP-HEALTH-REFERRAL-AC-001: a 409 on update is shown as non-repeatable until reconciled', async () => {
    post.mockResolvedValueOnce(referral({ dispatch_state: 'pending' }));
    patch.mockRejectedValueOnce({ response: { data: { error: { code: 'CONFLICT' } } } });
    renderPage();
    const user = userEvent.setup();
    await fill(user, 'Reduced distance vision on screening');
    await user.click(screen.getByRole('button', { name: 'Issue referral' }));
    await screen.findByTestId('referral-status');

    await fill(user, 'Updated minimum information');
    await user.click(screen.getByRole('button', { name: 'Save update' }));

    expect(await screen.findByTestId('referral-unreconciled')).toHaveTextContent(
      "can't be changed or sent again until its dispatch is reconciled",
    );
    const [path, body, config] = patch.mock.calls[0];
    expect(path).toBe(`/clinical/referrals/${REFERRAL}`);
    expect(body).toMatchObject({ base_version_no: 1 });
    expect(body).not.toHaveProperty('learner_id');
    expect(config.headers['Idempotency-Key']).toBe(body.intent_id);
    expect(screen.getByRole('button', { name: 'Save update' })).toBeDisabled();
  });

  it('BP-HEALTH-REFERRAL-AC-001: a lost response offers only a replay of the same intent', async () => {
    post.mockRejectedValueOnce({ request: {}, message: 'Network Error' });
    post.mockResolvedValueOnce(referral({ replayed: true }));
    renderPage();
    const user = userEvent.setup();
    await fill(user, 'Reduced distance vision on screening');
    await user.click(screen.getByRole('button', { name: 'Issue referral' }));

    await screen.findByTestId('not-confirmed');
    expect(screen.getByRole('button', { name: 'Issue referral' })).toBeDisabled();
    await user.click(screen.getByRole('button', { name: 'Retry the same request' }));
    await screen.findByTestId('referral-status');
    expect(post.mock.calls[1][1]).toEqual(post.mock.calls[0][1]);
    expect(screen.getByText(/nothing was sent twice/)).toBeInTheDocument();
  });

  it('BP-HEALTH-REFERRAL-AC-001: shows the release-disabled response as not available in this release', async () => {
    post.mockRejectedValueOnce({ response: { data: { error: { code: 'RELEASE_AUTHORITY_UNAVAILABLE' } } } });
    renderPage();
    const user = userEvent.setup();
    await fill(user, 'Reduced distance vision on screening');
    await user.click(screen.getByRole('button', { name: 'Issue referral' }));
    expect(await screen.findByTestId('release-unavailable')).toHaveTextContent('Not available in this release');
    expect(screen.getByRole('button', { name: 'Issue referral' })).toBeDisabled();
  });
});
