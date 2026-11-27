/**
 * FR-009 (BP-BLUEPRINT-0725-001): an external community link publishes only
 * with a responsible owner, a privacy notice, a moderation notice and an exit
 * path; the 422 refusal reasons are surfaced; each card shows all of them with
 * report and withdraw controls and no provider safety endorsement.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ReactNode } from 'react';

const api = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn() }));
vi.mock('@/lib/api/backendApi', () => ({ backendApi: api }));

import { CommunityLinkCard, CommunityLinkForm } from '@/pages/alumni/community';
import type { CommunityLink } from '@/lib/api/alumni-community';

const OWNER = '22222222-2222-4222-8222-222222222222';
const LINK: CommunityLink = {
  id: '33333333-3333-4333-8333-333333333333',
  provider_label: 'WhatsApp',
  title: 'Class of 2015',
  url: 'https://chat.example.org/invite/abc',
  owner_principal_id: OWNER,
  privacy_notice_ref: 'Phone numbers are visible to group members.',
  moderation_notice_ref: 'Moderated by the alumni office on weekdays.',
  exit_path: 'Leave the group from its settings; ask the office to remove you.',
  state: 'PUBLISHED',
  disclaimer: 'This community is run by its owner, not by BrightPath. BrightPath does not vouch for the provider.',
};

function apiError(status: number, code: string, details?: Record<string, unknown>) {
  return Object.assign(new Error(code), {
    response: { status, data: { success: false, data: null, error: { code, message: code, ...(details ? { details } : {}) } } },
  });
}

function wrap(ui: ReactNode) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
  return render(<QueryClientProvider client={client}>{ui}</QueryClientProvider>);
}

function type(label: RegExp, value: string) {
  fireEvent.change(screen.getByLabelText(label), { target: { value } });
}

function fillComplete() {
  type(/^Provider name/, 'WhatsApp');
  type(/^Community name/, 'Class of 2015');
  type(/^Link \(https only\)/, 'https://chat.example.org/invite/abc');
  type(/^Responsible owner/, OWNER);
  type(/^Privacy notice/, LINK.privacy_notice_ref);
  type(/^Moderation notice/, LINK.moderation_notice_ref);
  type(/^Exit path/, LINK.exit_path);
}

describe('FR-009 external community link publish gate and card', () => {
  beforeEach(() => {
    api.get.mockReset();
    api.post.mockReset();
  });

  it('refuses an incomplete link without sending it and names every missing part', () => {
    wrap(<CommunityLinkForm organizationId="org-1" currentUserId="u-staff" onPublished={vi.fn()} />);
    type(/^Provider name/, 'WhatsApp');
    type(/^Community name/, 'Class of 2015');
    type(/^Link \(https only\)/, 'http://chat.example.org/invite/abc');
    fireEvent.click(screen.getByRole('button', { name: 'Publish link' }));
    expect(api.post).not.toHaveBeenCalled();
    const missing = screen.getByTestId('community-link-missing');
    expect(missing).toHaveTextContent(/responsible owner/);
    expect(missing).toHaveTextContent(/privacy notice/);
    expect(missing).toHaveTextContent(/moderation notice/);
    expect(missing).toHaveTextContent(/exit path/);
    expect(missing).toHaveTextContent(/https:\/\//);
    expect(screen.getByTestId('community-link-status')).toHaveTextContent(/Publication refused/);
  });

  it('surfaces the server 422 refusal reasons by code', async () => {
    api.post.mockRejectedValueOnce(apiError(422, 'ALUMNI.COMMUNITY.LINK_INCOMPLETE', { missing: ['owner'] }));
    wrap(<CommunityLinkForm organizationId="org-1" currentUserId="u-staff" onPublished={vi.fn()} />);
    fillComplete();
    fireEvent.click(screen.getByRole('button', { name: 'Publish link' }));
    expect(await screen.findByTestId('community-link-missing')).toHaveTextContent(/responsible owner/);
    expect(screen.getByTestId('community-link-missing')).not.toHaveTextContent(/privacy notice/);
    expect(screen.getByTestId('community-link-status')).toHaveTextContent(/Publication refused/);
  });

  it('publishes a complete link with one intent in header and body', async () => {
    const onPublished = vi.fn();
    api.post.mockResolvedValueOnce({ data: LINK });
    wrap(<CommunityLinkForm organizationId="org-1" currentUserId="u-staff" onPublished={onPublished} />);
    fillComplete();
    fireEvent.click(screen.getByRole('button', { name: 'Publish link' }));
    await waitFor(() => expect(onPublished).toHaveBeenCalledWith(LINK));
    const [path, body, config] = api.post.mock.calls[0];
    expect(path).toBe('/alumni/community-links');
    expect(body).toMatchObject({
      organization_id: 'org-1',
      owner_principal_id: OWNER,
      privacy_notice_ref: LINK.privacy_notice_ref,
      moderation_notice_ref: LINK.moderation_notice_ref,
      exit_path: LINK.exit_path,
    });
    expect(config.headers['Idempotency-Key']).toBe(body.intent_id);
  });

  it('"I am the owner" fills the owner with the signed-in staff user', () => {
    wrap(<CommunityLinkForm organizationId="org-1" currentUserId="u-staff" onPublished={vi.fn()} />);
    fireEvent.click(screen.getByRole('button', { name: 'I am the owner' }));
    expect(screen.getByLabelText(/^Responsible owner/)).toHaveValue('u-staff');
  });

  it('card shows owner, both notices, exit path, report and withdraw, and no endorsement', () => {
    wrap(<CommunityLinkCard link={LINK} currentUserId="u-other" onChanged={vi.fn()} />);
    const card = screen.getByTestId('community-link-card');
    expect(card).toHaveTextContent(OWNER);
    expect(card).toHaveTextContent(LINK.privacy_notice_ref);
    expect(card).toHaveTextContent(LINK.moderation_notice_ref);
    expect(card).toHaveTextContent(LINK.exit_path);
    expect(within(card).getByRole('button', { name: 'Report' })).toBeEnabled();
    expect(within(card).getByRole('button', { name: 'Withdraw' })).toBeEnabled();
    expect(screen.getByTestId('community-link-disclaimer')).toHaveTextContent(/does not vouch for the provider/);
    expect(card.textContent).not.toMatch(/\b(safe|verified|trusted|official)\b/i);
    expect(card.querySelector('img')).toBeNull();
    const open = within(card).getByRole('link', { name: /leaves BrightPath/ });
    expect(open).toHaveAttribute('rel', expect.stringContaining('noopener'));
  });

  it('withdraw sends a reason with an intent and shows the exit path', async () => {
    const onChanged = vi.fn();
    api.post.mockResolvedValueOnce({ data: { link_id: LINK.id, state: 'WITHDRAWN', exit_path: LINK.exit_path } });
    wrap(<CommunityLinkCard link={LINK} currentUserId={OWNER} onChanged={onChanged} />);
    expect(screen.getByTestId('community-link-card')).toHaveTextContent('You');
    fireEvent.click(screen.getByRole('button', { name: 'Withdraw' }));
    fireEvent.change(screen.getByLabelText(/Reason for withdrawing/), { target: { value: 'Group closed' } });
    fireEvent.click(screen.getByRole('button', { name: 'Confirm withdraw' }));
    await waitFor(() => expect(onChanged).toHaveBeenCalledWith(LINK.id, 'WITHDRAWN', LINK.exit_path));
    const [path, body, config] = api.post.mock.calls[0];
    expect(path).toBe(`/alumni/community-links/${LINK.id}/withdraw`);
    expect(body).toMatchObject({ reason: 'Group closed' });
    expect(config.headers['Idempotency-Key']).toBe(body.intent_id);
    expect(await screen.findByText(/Withdrawn\. Exit path for members/)).toBeInTheDocument();
  });

  it('a link that is not https is never rendered as a clickable link', () => {
    wrap(<CommunityLinkCard link={{ ...LINK, url: 'javascript:alert(1)' }} currentUserId={null} onChanged={vi.fn()} />);
    expect(screen.queryByRole('link')).toBeNull();
  });
});
