/**
 * US-48.9: a permitted author composes minimum approved content; a separately
 * authorized dispatcher sends it. Author and dispatcher are separate
 * capabilities, a stale change denies the dispatch, and a PENDING delivery is
 * reconciled with the same request (original delivery identity).
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import { ThanksTab } from '@/pages/events/alumni-event-ops/ThanksTab';
import {
  EVENT_ID,
  PARTICIPANT_ID,
  THANKS_ID,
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

const delivery = (state: 'PENDING' | 'SENT' | 'FAILED') => ({
  thanks_id: THANKS_ID,
  dispatch_id: 'eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee',
  delivery_identity: 'ffffffff-ffff-4fff-8fff-ffffffffffff',
  delivery_state: state,
});

async function dispatchThanks() {
  await userEvent.type(screen.getByLabelText(/Thank-you ID/), THANKS_ID);
  await userEvent.click(screen.getByRole('button', { name: 'Dispatch thank-you' }));
}

describe('US-48.9 thank-you under separate author and dispatcher authority', () => {
  beforeEach(() => {
    api.post.mockReset();
    setOnline(true);
  });

  it('lets an author compose without sending anything', async () => {
    api.post.mockResolvedValueOnce(
      ok({
        id: THANKS_ID, event_id: EVENT_ID, content_ref: 'thanks_basic', channel: 'EMAIL',
        purpose_approval_id: '12121212-1212-4212-8212-121212121212', created_at: '2026-12-02T10:00:00.000Z',
      }),
    );
    renderInOps(<ThanksTab />, ['alumni.event.thanks.author']);
    expect(screen.queryByRole('button', { name: 'Dispatch thank-you' })).not.toBeInTheDocument();
    await userEvent.type(screen.getByLabelText(/Recipient participant/), PARTICIPANT_ID);
    await userEvent.type(screen.getByLabelText(/Approved message template/), 'thanks_basic');
    await userEvent.click(screen.getByRole('button', { name: 'Compose thank-you' }));
    expect(await screen.findByText(/It has not been sent; a separate dispatcher must send it/)).toBeInTheDocument();
    const call = postCall(api.post);
    expect(call.path).toBe(`/alumni/events/${EVENT_ID}/thanks`);
    expect(call.body).toMatchObject({ recipient_participant_id: PARTICIPANT_ID, content_ref: 'thanks_basic' });
    expect(call.body).not.toHaveProperty('channel');
    expectIdempotent(api.post);
  });

  it('lets a dispatcher send without author capability', async () => {
    api.post.mockResolvedValueOnce(ok(delivery('SENT')));
    renderInOps(<ThanksTab />, ['alumni.event.thanks.dispatch']);
    expect(screen.queryByRole('button', { name: 'Compose thank-you' })).not.toBeInTheDocument();
    await dispatchThanks();
    await screen.findByText(/Sent\./);
    const call = postCall(api.post);
    expect(call.path).toBe(`/alumni/events/${EVENT_ID}/thanks/${THANKS_ID}/dispatch`);
    expect(Object.keys(call.body).sort()).toEqual(['intent_id', 'organization_id']);
    expectIdempotent(api.post);
  });

  it('reconciles a PENDING delivery with the same intent instead of sending again', async () => {
    api.post.mockResolvedValueOnce(ok(delivery('PENDING'))).mockResolvedValueOnce(ok(delivery('SENT')));
    renderInOps(<ThanksTab />, ['alumni.event.thanks.dispatch']);
    await dispatchThanks();
    await screen.findByText(/Delivery is pending/);
    expect(screen.getByRole('button', { name: 'Dispatch thank-you' })).toBeDisabled();
    await userEvent.click(screen.getByRole('button', { name: 'Check delivery' }));
    await screen.findByText(/Sent\./);
    expect(postCall(api.post, 1).body.intent_id).toBe(postCall(api.post, 0).body.intent_id);
    expect(postCall(api.post, 1).headers['Idempotency-Key']).toBe(postCall(api.post, 0).headers['Idempotency-Key']);
  });

  it('shows a stale dispatch (consent changed) as refused with nothing sent', async () => {
    api.post.mockRejectedValueOnce(envelopeError('ALUMNI.VERSION.STALE'));
    renderInOps(<ThanksTab />, ['alumni.event.thanks.dispatch']);
    await dispatchThanks();
    const refusal = await screen.findByText(/Someone changed this first. Nothing was saved/);
    expect(refusal.closest('[role="alert"]')).toHaveTextContent('Review the versions below before deciding again.');
    expect(refusal.closest('[role="alert"]')).toHaveFocus();
  });

  it('shows the same person acting as author and dispatcher as denied', async () => {
    api.post.mockRejectedValueOnce(envelopeError('ALUMNI.EVENT.SEPARATION_REQUIRED'));
    renderInOps(<ThanksTab />, ['alumni.event.thanks.author', 'alumni.event.thanks.dispatch']);
    await dispatchThanks();
    const refusal = await screen.findByText(/do not have permission/);
    expect(refusal.closest('[role="alert"]')).toHaveTextContent('Nothing was changed.');
    expect(refusal.closest('[role="alert"]')).toHaveFocus();
  });

  it('has no axe violations', async () => {
    const { container } = renderInOps(<ThanksTab />, ['alumni.event.thanks.author', 'alumni.event.thanks.dispatch']);
    await expectNoAxeViolations(container);
  });
});
