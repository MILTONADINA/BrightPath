/**
 * FR-012: a currently authorized publisher drafts and then publishes only the
 * approved media fields, version and audience; a withdrawn subject consent
 * (ALUMNI.CONSENT.MISSING) denies the disclosure and is shown plainly.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import { MediaTab } from '@/pages/events/alumni-event-ops/MediaTab';
import {
  EVENT_ID,
  MEDIA_ID,
  PARTICIPANT_ID,
  envelopeError,
  expectIdempotent,
  ok,
  postCall,
  renderInOps,
  setOnline,
} from './ops-harness';

const api = vi.hoisted(() => ({ post: vi.fn() }));
vi.mock('@/lib/api/backendApi', () => ({ backendApi: api }));

const draft = {
  id: MEDIA_ID, event_id: EVENT_ID, version: 1, fields: ['photo', 'caption'], audience: 'SCHOOL_STAFF',
  state: 'DRAFT', subject_count: 1, published_at: null,
};

async function fillDraft() {
  await userEvent.type(screen.getByLabelText(/Media object reference/), 'media/2026/gala-01');
  await userEvent.type(screen.getByLabelText(/Audience code/), 'school_staff');
  await userEvent.type(screen.getByLabelText(/Approved fields/), 'photo, caption');
  await userEvent.type(screen.getByLabelText(/Identifiable participants/), PARTICIPANT_ID);
}

describe('FR-012 media publishes only approved fields, version and audience with current consent', () => {
  beforeEach(() => {
    api.post.mockReset();
    setOnline(true);
  });

  it('drafts the exact fields, audience and identifiable subjects', async () => {
    api.post.mockResolvedValueOnce(ok(draft));
    renderInOps(<MediaTab />, ['alumni.event.media.publish']);
    await fillDraft();
    await userEvent.click(screen.getByRole('button', { name: 'Save media draft' }));
    await screen.findByText(/is draft for audience SCHOOL_STAFF/);
    const call = postCall(api.post);
    expect(call.path).toBe(`/alumni/events/${EVENT_ID}/media`);
    expect(call.body).toMatchObject({
      object_ref: 'media/2026/gala-01',
      fields: ['photo', 'caption'],
      audience: 'SCHOOL_STAFF',
      subject_participant_ids: [PARTICIPANT_ID],
    });
    expectIdempotent(api.post);
  });

  it('refuses to draft invalid field names before sending', async () => {
    renderInOps(<MediaTab />, ['alumni.event.media.publish']);
    await userEvent.type(screen.getByLabelText(/Media object reference/), 'ref');
    await userEvent.type(screen.getByLabelText(/Audience code/), 'SCHOOL_STAFF');
    await userEvent.type(screen.getByLabelText(/Approved fields/), 'Photo!');
    expect(screen.getByRole('button', { name: 'Save media draft' })).toBeDisabled();
    expect(api.post).not.toHaveBeenCalled();
  });

  it('publishes the drafted version with the drafted audience as a separate action', async () => {
    api.post
      .mockResolvedValueOnce(ok(draft))
      .mockResolvedValueOnce(ok({ ...draft, state: 'PUBLISHED', published_at: '2026-12-02T10:00:00.000Z' }));
    renderInOps(<MediaTab />, ['alumni.event.media.publish']);
    await fillDraft();
    await userEvent.click(screen.getByRole('button', { name: 'Save media draft' }));
    await userEvent.click(await screen.findByRole('button', { name: 'Publish media version 1' }));
    await screen.findByText(/is published/);
    const call = postCall(api.post, 1);
    expect(call.path).toBe(`/alumni/events/${EVENT_ID}/media/${MEDIA_ID}/publish`);
    expect(call.body).toMatchObject({ version: 1, audience: 'SCHOOL_STAFF' });
    expectIdempotent(api.post, 1);
  });

  it('shows a withdrawn subject consent plainly and publishes nothing', async () => {
    api.post.mockResolvedValueOnce(ok(draft)).mockRejectedValueOnce(envelopeError('ALUMNI.CONSENT.MISSING'));
    renderInOps(<MediaTab />, ['alumni.event.media.publish']);
    await fillDraft();
    await userEvent.click(screen.getByRole('button', { name: 'Save media draft' }));
    await userEvent.click(await screen.findByRole('button', { name: 'Publish media version 1' }));
    const refusal = await screen.findByText(/consent or grant is missing or was withdrawn/);
    expect(refusal.closest('[role="alert"]')).toHaveTextContent('Nothing was published, collected or sent.');
    expect(refusal.closest('[role="alert"]')).toHaveFocus();
    expect(screen.queryByText(/is published/)).not.toBeInTheDocument();
  });
});
