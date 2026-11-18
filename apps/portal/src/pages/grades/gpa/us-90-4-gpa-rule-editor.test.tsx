/**
 * US-90.4 (BP-BLUEPRINT-0582-AC-001): the GPA numerator and denominator follow
 * only a named, versioned inclusion and credit rule. The registrar states every
 * treatment; the portal sends exactly those choices (idempotently) and shows
 * the rule version in force. With no rule in force the state is "not
 * configured", never a default rule.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { apiError, renderWithClient } from '../scale/feature90TestUtils';

const { get, post } = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn() }));
vi.mock('@/lib/api/backendApi', () => ({ backendApi: { get, post } }));

import { GpaRuleEditor } from './GpaRuleEditor';

const CHOICES: Record<string, string> = {
  'publication states included': 'Published results only',
  'period scope': 'All terms of the learner record',
  'attempted versus earned credits': 'Attempted credits',
  'transfer and equivalency treatment': 'Include',
  'failed course treatment': 'Include with zero points',
  'withdrawal treatment': 'Exclude',
  'incomplete treatment': 'Exclude',
  'repeat treatment': 'Count every attempt',
  'academic amnesty': 'No amnesty',
  'programme change treatment': 'Carry results forward to the new programme',
  rounding: 'Half up to 2 decimal places',
};

describe('US-90.4 GPA rule editor', () => {
  beforeEach(() => {
    get.mockReset();
    post.mockReset();
  });

  it('sends exactly the stated treatments under one idempotency key', async () => {
    get.mockRejectedValue(apiError(422, 'GPA.RULE.MISSING', 'none'));
    post.mockResolvedValue({ data: { id: 'r1', version_no: 1, treatments: {} } });
    renderWithClient(<GpaRuleEditor />);
    await screen.findByText(/No GPA rule configured yet/);
    for (const [group, option] of Object.entries(CHOICES)) {
      fireEvent.click(within(screen.getByRole('radiogroup', { name: new RegExp(`^${group}`, 'i') })).getByLabelText(option));
    }
    expect(screen.getByText('Every treatment is stated. The rule can be activated.')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Activate GPA rule version' }));
    await waitFor(() => expect(post).toHaveBeenCalledTimes(1));
    const [url, body, config] = post.mock.calls[0];
    expect(url).toBe('/grades/gpa-rules');
    expect(body.treatments).toEqual({
      publication_states: 'published',
      periods: 'all_terms',
      attempted_vs_earned: 'attempted_credits',
      transfer: 'include',
      failed: 'include_zero',
      withdrawn: 'exclude',
      incomplete: 'exclude',
      repeats: 'all_attempts',
      amnesty: 'none',
      programme_change: 'carry_forward',
      rounding: 'half_up_2dp',
    });
    expect(config.headers['Idempotency-Key']).toBe(body.intent_id);
    expect(await screen.findByText('GPA rule version 1 activated.')).toBeTruthy();
  });

  it('shows the rule version in force and can start the next version from it', async () => {
    get.mockResolvedValue({ data: { version_no: 3, treatments: { repeats: 'latest_attempt', transfer: 'exclude' } } });
    renderWithClient(<GpaRuleEditor />);
    expect(await screen.findByText(/GPA rule version 3 is in force/)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Start from this version' }));
    const repeats = screen.getByRole('radiogroup', { name: /^repeat treatment/i });
    expect((within(repeats).getByLabelText('Latest attempt replaces earlier attempts') as HTMLInputElement).checked).toBe(true);
    expect(screen.getAllByText('Required: choose a treatment').length).toBeGreaterThan(0);
  });

  it('shows a denied state when the rule read is forbidden', async () => {
    get.mockRejectedValue(apiError(403, 'FORBIDDEN', 'Forbidden'));
    renderWithClient(<GpaRuleEditor />);
    expect(await screen.findByText('Access denied')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Activate GPA rule version' })).toBeNull();
  });
});
