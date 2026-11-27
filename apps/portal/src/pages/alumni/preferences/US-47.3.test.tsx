/**
 * US-47.3 (AC BP-BLUEPRINT-0722-AC-001): an alumnus subscribes to the
 * newsletter purpose with a monthly frequency cap and can withdraw before a
 * queued dispatch. The portal sends the explicit purpose and frequency only,
 * keeps one intent per change (replay-safe retry), refreshes it after success
 * or an idempotency conflict, and shows loading and conflict states.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { screen, fireEvent, waitFor, within } from '@testing-library/react';

const api = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn(), put: vi.fn() }));
vi.mock('@/lib/api/backendApi', () => ({ backendApi: api }));

import { CommunicationPreferencesPanel } from '@/pages/alumni/preferences';
import { apiError, card, choose, consentResult, noResponse, rawConflict, wrap } from './preferences-test-fixtures';

function optIn() {
  fireEvent.click(card('NEWSLETTER').getByRole('button', { name: 'Opt in to Newsletter' }));
}

describe('US-47.3 newsletter purpose with a monthly frequency cap', () => {
  beforeEach(() => {
    api.get.mockReset();
    api.post.mockReset();
    api.put.mockReset();
  });

  it('subscribes with exactly channel, granted, cap and period, then states the consented frequency', async () => {
    api.put.mockResolvedValueOnce(consentResult('NEWSLETTER', 'EMAIL', { max: 1, period: 'MONTH' }));
    wrap(<CommunicationPreferencesPanel />);
    choose('NEWSLETTER', { channel: 'EMAIL', max: '1', period: 'MONTH' });
    optIn();
    await waitFor(() => expect(api.put).toHaveBeenCalledTimes(1));
    const [path, body, config] = api.put.mock.calls[0];
    expect(path).toBe('/alumni/me/communication-consents/NEWSLETTER');
    expect(Object.keys(body).sort()).toEqual(['channel', 'granted', 'intent_id', 'max_per_period', 'period']);
    expect(body).toMatchObject({ channel: 'EMAIL', granted: true, max_per_period: 1, period: 'MONTH' });
    expect(config.headers['Idempotency-Key']).toBe(body.intent_id);
    expect(await card('NEWSLETTER').findByTestId('pref-NEWSLETTER-notice')).toHaveTextContent(
      'We will only send this kind of message: Newsletter, by Email, at most once a month.',
    );
  });

  it('withdraws before dispatch with a fresh intent after the committed grant', async () => {
    api.put
      .mockResolvedValueOnce(consentResult('NEWSLETTER', 'EMAIL'))
      .mockResolvedValueOnce(consentResult('NEWSLETTER', 'EMAIL', { withdrawn: true, queued: 1 }));
    wrap(<CommunicationPreferencesPanel />);
    choose('NEWSLETTER', { channel: 'EMAIL', max: '1', period: 'MONTH' });
    optIn();
    await card('NEWSLETTER').findByTestId('pref-NEWSLETTER-notice');
    fireEvent.click(card('NEWSLETTER').getByRole('button', { name: 'Withdraw Newsletter' }));
    fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Stop these messages' }));
    await waitFor(() => expect(api.put).toHaveBeenCalledTimes(2));
    expect(api.put.mock.calls[1][1].intent_id).not.toBe(api.put.mock.calls[0][1].intent_id);
    expect(await card('NEWSLETTER').findByText(/1 waiting message will be dropped/)).toBeInTheDocument();
  });

  it('shows a loading state while the change is in flight', async () => {
    let resolve: (v: unknown) => void = () => undefined;
    api.put.mockReturnValueOnce(new Promise((r) => (resolve = r)));
    wrap(<CommunicationPreferencesPanel />);
    choose('NEWSLETTER', { channel: 'EMAIL', max: '1', period: 'MONTH' });
    optIn();
    expect(await card('NEWSLETTER').findByTestId('pref-NEWSLETTER-saving')).toHaveTextContent(/Saving your choice/);
    expect(card('NEWSLETTER').getByRole('button', { name: 'Opt in to Newsletter' })).toBeDisabled();
    resolve(consentResult('NEWSLETTER', 'EMAIL'));
    await waitFor(() => expect(card('NEWSLETTER').queryByTestId('pref-NEWSLETTER-saving')).toBeNull());
  });

  it('reuses the same intent when retrying after no response (replay, never applied twice)', async () => {
    api.put.mockRejectedValueOnce(noResponse()).mockResolvedValueOnce(consentResult('NEWSLETTER', 'EMAIL'));
    wrap(<CommunicationPreferencesPanel />);
    choose('NEWSLETTER', { channel: 'EMAIL', max: '1', period: 'MONTH' });
    optIn();
    expect(await card('NEWSLETTER').findByTestId('pref-NEWSLETTER-notice')).toHaveTextContent(/could not confirm/);
    optIn();
    await waitFor(() => expect(api.put).toHaveBeenCalledTimes(2));
    expect(api.put.mock.calls[1][1].intent_id).toBe(api.put.mock.calls[0][1].intent_id);
  });

  it('shows the conflict state for a reused intent and mints a new one for the next attempt', async () => {
    api.put.mockRejectedValueOnce(rawConflict()).mockResolvedValueOnce(consentResult('NEWSLETTER', 'EMAIL'));
    wrap(<CommunicationPreferencesPanel />);
    choose('NEWSLETTER', { channel: 'EMAIL', max: '1', period: 'MONTH' });
    optIn();
    const notice = await card('NEWSLETTER').findByTestId('pref-NEWSLETTER-notice');
    expect(notice).toHaveTextContent(/changed after it was sent. Nothing was saved/);
    expect(notice).toHaveAttribute('role', 'alert');
    optIn();
    await waitFor(() => expect(api.put).toHaveBeenCalledTimes(2));
    expect(api.put.mock.calls[1][1].intent_id).not.toBe(api.put.mock.calls[0][1].intent_id);
  });

  it('keeps opt-in disabled without a valid frequency and maps the frequency-required code', async () => {
    api.put.mockRejectedValueOnce(apiError(422, 'ALUMNI.CONSENT.FREQUENCY_REQUIRED'));
    wrap(<CommunicationPreferencesPanel />);
    choose('NEWSLETTER', { channel: 'EMAIL', max: '0', period: 'MONTH' });
    expect(card('NEWSLETTER').getByRole('button', { name: 'Opt in to Newsletter' })).toBeDisabled();
    choose('NEWSLETTER', { max: '32' });
    expect(card('NEWSLETTER').getByRole('button', { name: 'Opt in to Newsletter' })).toBeDisabled();
    choose('NEWSLETTER', { max: '1' });
    optIn();
    expect(await card('NEWSLETTER').findByTestId('pref-NEWSLETTER-notice')).toHaveTextContent(/Choose how often/);
  });
});
