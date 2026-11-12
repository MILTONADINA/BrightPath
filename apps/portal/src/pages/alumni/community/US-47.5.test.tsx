/**
 * US-47.5 (AC BP-BLUEPRINT-0724-AC-001) "News area does not create an
 * unmoderated forum or gallery": with the news area enabled and no accepted
 * moderated service or media grants bound, forum and gallery stay unavailable;
 * once the backend reports a moderated binding the space shows it; a label
 * alone creates nothing.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ReactNode } from 'react';

const api = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn() }));
vi.mock('@/lib/api/backendApi', () => ({ backendApi: api }));
vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ user: { id: 'u-staff' }, getCurrentOrganizationId: () => 'org-1' }),
}));

import { AlumniCommunityTab } from '@/pages/alumni/community';

const unavailable = () =>
  Promise.reject(Object.assign(new Error('unavailable'), {
    response: { status: 404, data: { success: false, data: null, error: { code: 'ALUMNI.COMMUNITY.SPACE_UNAVAILABLE', message: 'x' } } },
  }));

function wrap(ui: ReactNode) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(<QueryClientProvider client={client}>{ui}</QueryClientProvider>);
}

function route(spaces: Record<string, () => Promise<unknown>>) {
  api.get.mockImplementation((path: string) => {
    if (path === '/alumni/community-links') return Promise.resolve({ data: { items: [], next_cursor: null } });
    return spaces[path.split('/').pop() as string]();
  });
}

describe('US-47.5 News area does not create an unmoderated forum or gallery', () => {
  beforeEach(() => {
    api.get.mockReset();
    api.post.mockReset();
  });

  it('keeps forum and gallery unavailable while no moderated service or media grants are bound', async () => {
    route({
      news: () => Promise.resolve({ data: { space: 'news', available: true, moderated_service_ref: 'feature-09-moderation' } }),
      forum: unavailable,
      gallery: unavailable,
    });
    wrap(<AlumniCommunityTab />);
    expect(await screen.findByTestId('community-space-news-available')).toBeInTheDocument();
    expect(await screen.findByTestId('community-space-forum-unavailable')).toHaveTextContent(/only when a moderated service is in place/);
    expect(await screen.findByTestId('community-space-gallery-unavailable')).toHaveTextContent(/Unavailable/);
    expect(screen.queryByRole('button', { name: /post|upload|new topic|add photo/i })).toBeNull();
  });

  it('binds forum and gallery to the moderated service once the backend reports it', async () => {
    route({
      news: () => Promise.resolve({ data: { space: 'news', available: true, moderated_service_ref: 'svc-9' } }),
      forum: () => Promise.resolve({ data: { space: 'forum', available: true, moderated_service_ref: 'svc-9' } }),
      gallery: () => Promise.resolve({ data: { space: 'gallery', available: true, moderated_service_ref: 'svc-9' } }),
    });
    wrap(<AlumniCommunityTab />);
    expect(await screen.findByTestId('community-space-forum-available')).toHaveTextContent(/svc-9/);
    expect(await screen.findByTestId('community-space-gallery-available')).toHaveTextContent(/svc-9/);
  });

  it('a label alone (available flag without a moderated service) creates no space', async () => {
    route({
      news: () => Promise.resolve({ data: { space: 'news', available: true, moderated_service_ref: '' } }),
      forum: () => Promise.resolve({ data: { space: 'forum', available: true, moderated_service_ref: '' } }),
      gallery: () => Promise.resolve({ data: { space: 'gallery', available: false, moderated_service_ref: 'svc-9' } }),
    });
    wrap(<AlumniCommunityTab />);
    expect(await screen.findByTestId('community-space-news-unavailable')).toBeInTheDocument();
    expect(await screen.findByTestId('community-space-forum-unavailable')).toBeInTheDocument();
    expect(await screen.findByTestId('community-space-gallery-unavailable')).toBeInTheDocument();
  });
});
