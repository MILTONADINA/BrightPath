/**
 * FR-007 (BP-BLUEPRINT-0723-001): event-reminder, emergency and fundraising
 * consents are separate; an opt-in to one purpose never authorizes another,
 * ordinary outreach cannot be marked urgent, and emergency is its own
 * authority. The portal offers separate controls per purpose, issues one PUT
 * to the chosen purpose only and has no urgency control.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { screen, waitFor, fireEvent } from '@testing-library/react';

const api = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn(), put: vi.fn() }));
vi.mock('@/lib/api/backendApi', () => ({ backendApi: api }));

import { CommunicationPreferencesPanel } from '@/pages/alumni/preferences';
import { card, choose, consentResult, wrap } from './preferences-test-fixtures';

const PURPOSES = ['NEWSLETTER', 'EVENT_REMINDER', 'EMERGENCY', 'FUNDRAISING'];

describe('FR-007 separate purposes, no urgency control, distinct emergency authority', () => {
  beforeEach(() => {
    api.get.mockReset();
    api.post.mockReset();
    api.put.mockReset();
  });

  it('renders one separate card per purpose, each with its own channel and frequency', () => {
    wrap(<CommunicationPreferencesPanel />);
    for (const p of PURPOSES) {
      const c = card(p);
      expect(c.getByLabelText('Channel')).toBeInTheDocument();
      expect(c.getByLabelText(/At most/)).toBeInTheDocument();
      expect(c.getByLabelText('Per')).toBeInTheDocument();
      expect(c.getByText(/applies to this kind of message only/)).toBeInTheDocument();
    }
    expect(screen.getAllByRole('heading', { level: 3 }).map((h) => h.textContent)).toEqual([
      'Newsletter',
      'Event reminders',
      'Emergency notices',
      'Fundraising',
    ]);
  });

  it('pre-selects no channel or frequency, so nothing can be granted by default', () => {
    wrap(<CommunicationPreferencesPanel />);
    for (const p of PURPOSES) {
      const c = card(p);
      expect((c.getByLabelText('Channel') as HTMLSelectElement).value).toBe('');
      expect((c.getByLabelText('Per') as HTMLSelectElement).value).toBe('');
      expect(c.getByRole('button', { name: /^Opt in to/ })).toBeDisabled();
    }
  });

  it('granting event reminders calls only the reminder path and leaves every other purpose unknown', async () => {
    api.put.mockResolvedValueOnce(consentResult('EVENT_REMINDER', 'EMAIL', { max: 2, period: 'MONTH' }));
    wrap(<CommunicationPreferencesPanel />);
    choose('EVENT_REMINDER', { channel: 'EMAIL', max: '2', period: 'MONTH' });
    fireEvent.click(card('EVENT_REMINDER').getByRole('button', { name: 'Opt in to Event reminders' }));
    await waitFor(() => expect(api.put).toHaveBeenCalledTimes(1));
    expect(api.put.mock.calls[0][0]).toBe('/alumni/me/communication-consents/EVENT_REMINDER');
    expect(await card('EVENT_REMINDER').findByTestId('pref-EVENT_REMINDER-notice')).toHaveTextContent(
      'Event reminders, by Email, at most 2 times a month',
    );
    for (const p of ['NEWSLETTER', 'EMERGENCY', 'FUNDRAISING']) {
      expect(card(p).getByText(/Current choice: not known/)).toBeInTheDocument();
    }
    expect(api.post).not.toHaveBeenCalled();
    expect(api.get).not.toHaveBeenCalled();
  });

  it('has no control or copy that marks ordinary outreach as urgent', () => {
    wrap(<CommunicationPreferencesPanel />);
    expect(screen.queryByText(/urgent/i)).toBeNull();
    expect(screen.queryByRole('checkbox')).toBeNull();
    expect(screen.queryByRole('switch')).toBeNull();
  });

  it('presents emergency notices as a separate authority not covered by any other choice', () => {
    wrap(<CommunicationPreferencesPanel />);
    const emergency = card('EMERGENCY');
    expect(emergency.getByText(/separate emergency authority/)).toBeInTheDocument();
    expect(emergency.getByText(/never signs you up for these/)).toBeInTheDocument();
    expect(card('EVENT_REMINDER').queryByText(/emergency/i)).toBeNull();
  });

  it('states that a paid channel needs a separate cost approval', () => {
    wrap(<CommunicationPreferencesPanel />);
    choose('FUNDRAISING', { channel: 'SMS' });
    expect(card('FUNDRAISING').getByText(/approve that cost separately/)).toBeInTheDocument();
    expect(card('NEWSLETTER').queryByText(/approve that cost separately/)).toBeNull();
  });
});
