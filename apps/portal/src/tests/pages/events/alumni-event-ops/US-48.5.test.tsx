/**
 * US-48.5: publish one exact event version to the server-derived audience,
 * then dispatch invitations separately; recipients who withdrew consent are
 * reported as denied counts, never identities. No audience is client-chosen.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import { PublicationPanel } from '@/pages/events/alumni-event-ops/PublicationPanel';
import {
  EVENT_ID,
  EVENT_VERSION,
  PUBLICATION_ID,
  envelopeError,
  expectIdempotent,
  expectNoAxeViolations,
  ok,
  postCall,
  renderInOps,
  setOnline,
} from './ops-harness';

const api = vi.hoisted(() => ({ post: vi.fn() }));
vi.mock('@/lib/api/backendApi', () => ({ backendApi: api }));

const publication = {
  publication_id: PUBLICATION_ID,
  event_id: EVENT_ID,
  event_version: EVENT_VERSION,
  state: 'PUBLISHED',
  audience_size: 40,
  capacity: 50,
  window_start: '2026-12-01T08:00:00.000Z',
  window_end: '2026-12-01T12:00:00.000Z',
  published_at: '2026-11-12T08:00:00.000Z',
};

describe('US-48.5 publish events and invitations to a server-derived audience', () => {
  beforeEach(() => {
    api.post.mockReset();
    setOnline(true);
  });

  it('publishes the exact version with intent + Idempotency-Key and no client audience', async () => {
    api.post.mockResolvedValueOnce(ok(publication));
    renderInOps(<PublicationPanel />, ['alumni.event.publish']);
    await userEvent.click(screen.getByRole('button', { name: `Publish version ${EVENT_VERSION}` }));
    await screen.findByText(/40 invitations queued/);
    const call = postCall(api.post);
    expect(call.path).toBe(`/alumni/events/${EVENT_ID}/versions/${EVENT_VERSION}/publish`);
    // OP-DEDUP-FU-PORTAL-ALUMNI: the survivor takes the school from the event record.
    expect(Object.keys(call.body).sort()).toEqual(['intent_id']);
    expect(call.headers['Idempotency-Key']).toBe(call.body.intent_id);
  });

  it('dispatches invitations as a separate action and reports consent denials as counts only', async () => {
    api.post.mockResolvedValueOnce(ok(publication)).mockResolvedValueOnce(
      ok({
        publication_id: PUBLICATION_ID,
        event_id: EVENT_ID,
        event_version: EVENT_VERSION,
        queued: 0,
        dispatched: 39,
        denied: 1,
        failed: 0,
        denial_code: 'ALUMNI.CONSENT.MISSING',
      }),
    );
    renderInOps(<PublicationPanel />, ['alumni.event.publish']);
    await userEvent.click(screen.getByRole('button', { name: /Publish version/ }));
    await screen.findByText(/40 invitations queued/);
    await userEvent.click(screen.getByRole('button', { name: 'Dispatch invitations' }));
    await screen.findByText(/Sent 39/);
    expect(screen.getByText(/no longer current 1/)).toBeInTheDocument();
    const call = postCall(api.post, 1);
    expect(call.path).toBe(`/alumni/events/${EVENT_ID}/invitations/dispatch`);
    expect(call.body.publication_id).toBe(PUBLICATION_ID);
    expect(call.body).not.toHaveProperty('audience');
    expect(call.body).not.toHaveProperty('recipients');
    expectIdempotent(api.post, 1);
    // A dispatch intent is a new logical change, distinct from the publish intent.
    expect(postCall(api.post, 1).body.intent_id).not.toBe(postCall(api.post, 0).body.intent_id);
  });

  it('renders no publication actions without the publish capability', () => {
    renderInOps(<PublicationPanel />, ['alumni.event.operate']);
    expect(screen.queryByRole('button', { name: /Publish version/ })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Dispatch invitations' })).not.toBeInTheDocument();
    expect(screen.getByText(/No publication actions are available/)).toBeInTheDocument();
  });

  it('treats RELEASE.OPERATION.DISABLED as an absent action, not an error', async () => {
    api.post.mockRejectedValueOnce(envelopeError('RELEASE.OPERATION.DISABLED'));
    renderInOps(<PublicationPanel />, ['alumni.event.publish']);
    await userEvent.click(screen.getByRole('button', { name: /Publish version/ }));
    await screen.findByText(/not enabled in this release/);
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    await waitFor(() => expect(screen.queryByRole('button', { name: /Publish version/ })).not.toBeInTheDocument());
  });

  it('shows an unadmitted provider plainly and sends nothing else', async () => {
    api.post.mockRejectedValueOnce(envelopeError('ALUMNI.PROVIDER.UNADMITTED'));
    renderInOps(<PublicationPanel />, ['alumni.event.publish']);
    await userEvent.click(screen.getByRole('button', { name: /Publish version/ }));
    expect(await screen.findByRole('alert')).toHaveTextContent(/No approved delivery provider/);
    expect(api.post).toHaveBeenCalledTimes(1);
  });

  it('has no axe violations', async () => {
    const { container } = renderInOps(<PublicationPanel />, ['alumni.event.publish']);
    await expectNoAxeViolations(container);
  });
});
