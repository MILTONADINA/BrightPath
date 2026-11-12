/**
 * FR-006 (BP-BLUEPRINT-0722-001): withdrawing a purpose before queued
 * dispatch denies the stale message and preserves event and alumni history.
 * The portal confirms the effect first, sends one withdrawal for that purpose
 * and channel only, and reports the dropped queue without touching history.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { screen, fireEvent, waitFor, within } from '@testing-library/react';

const api = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn(), put: vi.fn() }));
vi.mock('@/lib/api/backendApi', () => ({ backendApi: api }));

import { CommunicationPreferencesPanel } from '@/pages/alumni/preferences';
import { apiError, card, choose, consentResult, wrap } from './preferences-test-fixtures';

describe('FR-006 withdraw drops queued messages and keeps history', () => {
  beforeEach(() => {
    api.get.mockReset();
    api.post.mockReset();
    api.put.mockReset();
  });

  it('needs a channel before withdrawing, because consent is per purpose and channel', () => {
    wrap(<CommunicationPreferencesPanel />);
    expect(card('NEWSLETTER').getByRole('button', { name: 'Withdraw Newsletter' })).toBeDisabled();
    choose('NEWSLETTER', { channel: 'EMAIL' });
    expect(card('NEWSLETTER').getByRole('button', { name: 'Withdraw Newsletter' })).toBeEnabled();
  });

  it('confirms the effect on queued messages and history before sending anything', () => {
    wrap(<CommunicationPreferencesPanel />);
    choose('NEWSLETTER', { channel: 'EMAIL' });
    fireEvent.click(card('NEWSLETTER').getByRole('button', { name: 'Withdraw Newsletter' }));
    const dialog = screen.getByRole('dialog');
    expect(within(dialog).getByTestId('withdraw-NEWSLETTER-effect').textContent).toMatch(
      /already waiting to be sent by Email will be dropped and not sent/,
    );
    expect(within(dialog).getByTestId('withdraw-NEWSLETTER-keeps').textContent).toMatch(
      /event registrations and alumni record are kept/,
    );
    expect(api.put).not.toHaveBeenCalled();
    fireEvent.click(within(dialog).getByRole('button', { name: 'Keep it' }));
    expect(api.put).not.toHaveBeenCalled();
  });

  it('sends exactly one withdrawal for that purpose and channel, with one intent in header and body', async () => {
    api.put.mockResolvedValueOnce(consentResult('NEWSLETTER', 'EMAIL', { withdrawn: true, queued: 2 }));
    wrap(<CommunicationPreferencesPanel />);
    choose('NEWSLETTER', { channel: 'EMAIL' });
    fireEvent.click(card('NEWSLETTER').getByRole('button', { name: 'Withdraw Newsletter' }));
    fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Stop these messages' }));
    await waitFor(() => expect(api.put).toHaveBeenCalledTimes(1));
    const [path, body, config] = api.put.mock.calls[0];
    expect(path).toBe('/alumni/me/communication-consents/NEWSLETTER');
    expect(Object.keys(body).sort()).toEqual(['channel', 'granted', 'intent_id']);
    expect(body).toMatchObject({ channel: 'EMAIL', granted: false });
    expect(config.headers['Idempotency-Key']).toBe(body.intent_id);
    expect(await card('NEWSLETTER').findByTestId('pref-NEWSLETTER-notice')).toHaveTextContent(
      'Stopped. Messages already waiting will not be sent. 2 waiting messages will be dropped.',
    );
    expect(api.post).not.toHaveBeenCalled();
  });

  it('does not report a dropped count on a replayed withdrawal', async () => {
    api.put.mockResolvedValueOnce(consentResult('NEWSLETTER', 'EMAIL', { withdrawn: true, queued: 0, replayed: true }));
    wrap(<CommunicationPreferencesPanel />);
    choose('NEWSLETTER', { channel: 'EMAIL' });
    fireEvent.click(card('NEWSLETTER').getByRole('button', { name: 'Withdraw Newsletter' }));
    fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Stop these messages' }));
    const notice = await card('NEWSLETTER').findByTestId('pref-NEWSLETTER-notice');
    expect(notice.textContent).toBe('Stopped. Messages already waiting will not be sent.');
  });

  it('treats "no active consent" as information, not an error', async () => {
    api.put.mockRejectedValueOnce(apiError(404, 'ALUMNI.CONSENT.NOT_FOUND'));
    wrap(<CommunicationPreferencesPanel />);
    choose('FUNDRAISING', { channel: 'EMAIL' });
    fireEvent.click(card('FUNDRAISING').getByRole('button', { name: 'Withdraw Fundraising' }));
    fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Stop these messages' }));
    const notice = await card('FUNDRAISING').findByTestId('pref-FUNDRAISING-notice');
    expect(notice).toHaveTextContent(/nothing active to stop/);
    expect(notice).toHaveAttribute('role', 'status');
    expect(screen.getByTestId('preferences-panel')).toBeInTheDocument();
  });
});
