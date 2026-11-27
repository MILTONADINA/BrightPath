/**
 * US-47.6 (AC BP-BLUEPRINT-0725-AC-001) "External community link needs owner,
 * notice and exit": a WhatsApp link without an owner is refused; the complete
 * link is published and listed with its owner, notices and exit shown;
 * BrightPath claims no provider safety; a report starts the review (the link is
 * hidden and the exit path is shown).
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ReactNode } from 'react';

const api = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn() }));
vi.mock('@/lib/api/backendApi', () => ({ backendApi: api }));
vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ user: { id: 'u-staff' }, getCurrentOrganizationId: () => 'org-1' }),
}));

import { AlumniCommunityTab } from '@/pages/alumni/community';
import type { CommunityLink } from '@/lib/api/alumni-community';

const LINK: CommunityLink = {
  id: '44444444-4444-4444-8444-444444444444',
  provider_label: 'WhatsApp',
  title: 'Alumni network',
  url: 'https://chat.example.org/invite/xyz',
  owner_principal_id: 'u-staff',
  privacy_notice_ref: 'Your phone number is visible to members.',
  moderation_notice_ref: 'The alumni office moderates this group.',
  exit_path: 'Leave from the group menu.',
  state: 'PUBLISHED',
  disclaimer: 'This community is run by its owner, not by BrightPath. BrightPath does not vouch for the provider.',
};

let published: CommunityLink[] = [];

function wrap(ui: ReactNode) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
  return render(<QueryClientProvider client={client}>{ui}</QueryClientProvider>);
}

function type(label: RegExp, value: string) {
  fireEvent.change(screen.getByLabelText(label), { target: { value } });
}

describe('US-47.6 External community link needs owner, notice and exit', () => {
  beforeEach(() => {
    published = [];
    api.get.mockReset();
    api.post.mockReset();
    api.get.mockImplementation((path: string) => {
      if (path === '/alumni/community-links') return Promise.resolve({ data: { items: published, next_cursor: null } });
      return Promise.reject(Object.assign(new Error('x'), {
        response: { status: 404, data: { error: { code: 'ALUMNI.COMMUNITY.SPACE_UNAVAILABLE' } } },
      }));
    });
  });

  it('refuses a WhatsApp link without an owner, then publishes and lists the complete link', async () => {
    wrap(<AlumniCommunityTab />);
    await screen.findByText(/No community links are published/);
    type(/^Provider name/, 'WhatsApp');
    type(/^Community name/, LINK.title);
    type(/^Link \(https only\)/, LINK.url);
    type(/^Privacy notice/, LINK.privacy_notice_ref);
    type(/^Moderation notice/, LINK.moderation_notice_ref);
    type(/^Exit path/, LINK.exit_path);
    fireEvent.click(screen.getByRole('button', { name: 'Publish link' }));
    expect(screen.getByTestId('community-link-missing')).toHaveTextContent(/responsible owner/);
    expect(api.post).not.toHaveBeenCalled();

    api.post.mockImplementationOnce(() => {
      published = [LINK];
      return Promise.resolve({ data: LINK });
    });
    fireEvent.click(screen.getByRole('button', { name: 'I am the owner' }));
    fireEvent.click(screen.getByRole('button', { name: 'Publish link' }));
    const card = await screen.findByTestId('community-link-card');
    expect(card).toHaveTextContent('You');
    expect(card).toHaveTextContent(LINK.privacy_notice_ref);
    expect(card).toHaveTextContent(LINK.moderation_notice_ref);
    expect(card).toHaveTextContent(LINK.exit_path);
    expect(card).toHaveTextContent(/does not vouch for the provider/);
    expect(card.textContent).not.toMatch(/\b(safe|verified|trusted)\b/i);
  });

  it('a report hides the link for review and shows the exit path', async () => {
    published = [LINK];
    api.post.mockResolvedValueOnce({ data: { report_id: 'r-1', link_id: LINK.id, exit_path: LINK.exit_path } });
    wrap(<AlumniCommunityTab />);
    const card = await screen.findByTestId('community-link-card');
    fireEvent.click(within(card).getByRole('button', { name: 'Report' }));
    fireEvent.change(within(card).getByLabelText(/What is unsafe/), { target: { value: 'Spam invites' } });
    fireEvent.click(within(card).getByRole('button', { name: 'Send report' }));
    await waitFor(() => expect(api.post).toHaveBeenCalledTimes(1));
    const [path, body, config] = api.post.mock.calls[0];
    expect(path).toBe(`/alumni/community-links/${LINK.id}/reports`);
    expect(body).toMatchObject({ reason: 'Spam invites' });
    expect(config.headers['Idempotency-Key']).toBe(body.intent_id);
    expect(await within(card).findByText(/hidden while it is reviewed/)).toBeInTheDocument();
    expect(within(card).getByText('Hidden for review')).toBeInTheDocument();
    expect(within(card).queryByRole('link')).toBeNull();
  });
});
