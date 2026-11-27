/**
 * US-48.7: publish event media only with publisher authority and subject
 * consent. Attendance or consent never creates publisher capability (no
 * capability, no action); a retry after an unknown outcome preserves one
 * attributable version by resending the same intent.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import { MediaTab } from '@/pages/events/alumni-event-ops/MediaTab';
import {
  EVENT_ID,
  MEDIA_ID,
  envelopeError,
  expectNoAxeViolations,
  ok,
  postCall,
  renderInOps,
  setOnline,
  transportError,
} from './ops-harness';

const api = vi.hoisted(() => ({ post: vi.fn() }));
vi.mock('@/lib/api/backendApi', () => ({ backendApi: api }));

const draft = {
  id: MEDIA_ID, event_id: EVENT_ID, version: 1, fields: ['photo'], audience: 'SCHOOL_STAFF',
  state: 'DRAFT', subject_count: 0, published_at: null,
};

async function saveDraft() {
  await userEvent.type(screen.getByLabelText(/Media object reference/), 'media/ref');
  await userEvent.type(screen.getByLabelText(/Audience code/), 'SCHOOL_STAFF');
  await userEvent.type(screen.getByLabelText(/Approved fields/), 'photo');
  await userEvent.click(screen.getByRole('button', { name: 'Save media draft' }));
}

describe('US-48.7 media needs publisher authority and current subject consent', () => {
  beforeEach(() => {
    api.post.mockReset();
    setOnline(true);
  });

  it('offers no media action to operators or deciders without the publisher capability', () => {
    renderInOps(<MediaTab />, ['alumni.event.operate', 'alumni.event.attendance']);
    expect(screen.queryByRole('button', { name: 'Save media draft' })).not.toBeInTheDocument();
    expect(screen.getByText(/No media actions are available/)).toBeInTheDocument();
    expect(screen.getByTestId('consent-indicator-media')).toBeInTheDocument();
  });

  it('reconciles an unknown publish outcome with the same intent (one attributable version)', async () => {
    api.post
      .mockResolvedValueOnce(ok(draft))
      .mockRejectedValueOnce(transportError())
      .mockResolvedValueOnce(ok({ ...draft, state: 'PUBLISHED', published_at: '2026-12-02T10:00:00.000Z' }));
    renderInOps(<MediaTab />, ['alumni.event.media.publish']);
    await saveDraft();
    await userEvent.click(await screen.findByRole('button', { name: 'Publish media version 1' }));
    await screen.findByText(/could not confirm the outcome/);
    expect(screen.getByRole('button', { name: 'Publish media version 1' })).toBeDisabled();
    await userEvent.click(screen.getByRole('button', { name: 'Check outcome' }));
    await screen.findByText(/is published/);
    expect(postCall(api.post, 2).body.intent_id).toBe(postCall(api.post, 1).body.intent_id);
    expect(api.post).toHaveBeenCalledTimes(3);
  });

  it('shows a substituted audience or actor refusal as denied', async () => {
    api.post.mockResolvedValueOnce(ok(draft)).mockRejectedValueOnce(envelopeError('ALUMNI.CAPABILITY.MISSING'));
    renderInOps(<MediaTab />, ['alumni.event.media.publish']);
    await saveDraft();
    await userEvent.click(await screen.findByRole('button', { name: 'Publish media version 1' }));
    const refusal = await screen.findByText(/do not have permission/);
    expect(refusal.closest('[role="alert"]')).toHaveTextContent('Nothing was changed.');
    expect(refusal.closest('[role="alert"]')).toHaveFocus();
  });

  it('has no axe violations', async () => {
    const { container } = renderInOps(<MediaTab />, ['alumni.event.media.publish']);
    await expectNoAxeViolations(container);
  });
});
