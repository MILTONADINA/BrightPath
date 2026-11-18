/**
 * FR-008 (BP-BLUEPRINT-0724-001): news, forum and gallery are available only
 * through an accepted moderated service; every other answer fails closed to the
 * unavailable state. The panel never offers posting or uploading itself.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ReactNode } from 'react';

const api = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn() }));
vi.mock('@/lib/api/backendApi', () => ({ backendApi: api }));

import { CommunitySpacePanel } from '@/pages/alumni/community';
import { isModeratedSpaceAvailable } from '@/lib/api/alumni-community';

function apiError(status: number, code: string) {
  return Object.assign(new Error(code), {
    response: { status, data: { success: false, data: null, error: { code, message: code } } },
  });
}

function wrap(ui: ReactNode) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(<QueryClientProvider client={client}>{ui}</QueryClientProvider>);
}

function answer(map: Record<string, () => Promise<unknown>>) {
  api.get.mockImplementation((path: string) => {
    const space = path.split('/').pop() as string;
    return map[space]();
  });
}

describe('FR-008 moderated community spaces, deny by default', () => {
  beforeEach(() => {
    api.get.mockReset();
    api.post.mockReset();
  });

  it('isModeratedSpaceAvailable accepts only an explicit, matching, bound binding', () => {
    expect(isModeratedSpaceAvailable('forum', null)).toBe(false);
    expect(isModeratedSpaceAvailable('forum', { space: 'forum', available: false, moderated_service_ref: 'svc' })).toBe(false);
    expect(isModeratedSpaceAvailable('forum', { space: 'news', available: true, moderated_service_ref: 'svc' })).toBe(false);
    expect(isModeratedSpaceAvailable('forum', { space: 'forum', available: true, moderated_service_ref: '  ' })).toBe(false);
    expect(isModeratedSpaceAvailable('forum', { space: 'forum', available: true, moderated_service_ref: 'svc-1' })).toBe(true);
  });

  it('fails closed on a disabled operation, a network failure and a malformed body', async () => {
    answer({
      news: () => Promise.reject(apiError(404, 'RELEASE.OPERATION.DISABLED')),
      forum: () => Promise.reject(new Error('Network Error')),
      gallery: () => Promise.resolve({ data: { space: 'gallery', available: true } }),
    });
    wrap(<CommunitySpacePanel />);
    expect(await screen.findByTestId('community-space-news-unavailable')).toHaveTextContent(/not switched on/);
    expect(await screen.findByTestId('community-space-forum-unavailable')).toHaveTextContent(/Unavailable/);
    expect(await screen.findByTestId('community-space-gallery-unavailable')).toHaveTextContent(/Unavailable/);
    expect(screen.queryByTestId(/-available$/)).toBeNull();
  });

  it('never offers posting, uploading or a text box for a space, even when available', async () => {
    answer({
      news: () => Promise.resolve({ data: { space: 'news', available: true, moderated_service_ref: 'svc-1' } }),
      forum: () => Promise.resolve({ data: { space: 'forum', available: true, moderated_service_ref: 'svc-1' } }),
      gallery: () => Promise.reject(apiError(404, 'ALUMNI.COMMUNITY.SPACE_UNAVAILABLE')),
    });
    const { container } = wrap(<CommunitySpacePanel />);
    expect(await screen.findByTestId('community-space-forum-available')).toHaveTextContent(/moderated service \(svc-1\)/);
    expect(await screen.findByTestId('community-space-gallery-unavailable')).toBeInTheDocument();
    expect(screen.queryByRole('textbox')).toBeNull();
    expect(screen.queryByRole('button')).toBeNull();
    expect(container.querySelector('input[type="file"]')).toBeNull();
  });

  it('only calls the read-only space route', async () => {
    answer({
      news: () => Promise.reject(apiError(404, 'ALUMNI.COMMUNITY.SPACE_UNAVAILABLE')),
      forum: () => Promise.reject(apiError(404, 'ALUMNI.COMMUNITY.SPACE_UNAVAILABLE')),
      gallery: () => Promise.reject(apiError(404, 'ALUMNI.COMMUNITY.SPACE_UNAVAILABLE')),
    });
    wrap(<CommunitySpacePanel />);
    await screen.findByTestId('community-space-gallery-unavailable');
    expect(api.post).not.toHaveBeenCalled();
    expect(api.get.mock.calls.map(([p]) => p).sort()).toEqual([
      '/alumni/community/forum',
      '/alumni/community/gallery',
      '/alumni/community/news',
    ]);
  });
});
