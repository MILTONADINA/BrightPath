import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook, act, waitFor } from '@testing-library/react';
import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

const postMock = vi.fn().mockResolvedValue({ data: { id: 'ann1', title: 'Test', message: 'Hello', created_at: '', updated_at: '' } });
const patchMock = vi.fn().mockResolvedValue({ data: { id: 'ann1' } });

vi.mock('@/lib/backend-api', () => ({
  backendApi: {
    get: vi.fn().mockResolvedValue({ data: [] }),
    post: (...args: unknown[]) => postMock(...args),
    patch: (...args: unknown[]) => patchMock(...args),
    delete: vi.fn().mockResolvedValue({}),
  },
}));

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({
    profile: { id: 'u1', tenant_id: 't1', school_id: 's1' },
    user: { id: 'u1' },
    tenantId: 't1',
    roles: [{ role: 'admin' }],
    hasRole: () => true,
  }),
}));

vi.mock('@/lib/authorization/checkPermissions', () => ({
  requirePermission: vi.fn().mockResolvedValue(true),
}));

vi.mock('@/lib/audit/auditLogger', () => ({
  logAuditEvent: vi.fn().mockResolvedValue(undefined),
}));

vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

vi.mock('@/lib/api/communication', () => ({
  fetchBroadcastRecipientCounts: vi.fn().mockResolvedValue({ students: 0, parents: 0, staff: 0 }),
}));

import { backendApi } from '@/lib/backend-api';
import {
  useAnnouncements,
  useBroadcastRecipientCounts,
  mapCreateAnnouncementToDto,
  mapUpdateAnnouncementToDto,
} from '@/hooks/useAnnouncements';

const getMock = backendApi.get as unknown as ReturnType<typeof vi.fn>;

const wrapper = ({ children }: { children: React.ReactNode }) => {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return React.createElement(QueryClientProvider, { client: qc }, children);
};

describe('mapCreateAnnouncementToDto', () => {
  it('maps message -> content and drops non-DTO fields', () => {
    const dto = mapCreateAnnouncementToDto({
      title: 'Closed Monday',
      message: 'School is closed.',
      type: 'info',
      priority: 'medium',
      is_published: true,
    });
    expect(dto.content).toBe('School is closed.');
    expect(dto).not.toHaveProperty('message');
    expect(dto).not.toHaveProperty('type');
    expect(dto).not.toHaveProperty('is_published');
  });

  it("coerces UI priority 'medium' to DTO enum 'normal'", () => {
    expect(mapCreateAnnouncementToDto({ title: 't', message: 'm', priority: 'medium' }).priority).toBe('normal');
  });

  it('preserves valid DTO priorities and falls back to normal otherwise', () => {
    expect(mapCreateAnnouncementToDto({ title: 't', message: 'm', priority: 'high' }).priority).toBe('high');
    expect(mapCreateAnnouncementToDto({ title: 't', message: 'm', priority: 'low' }).priority).toBe('low');
    expect(mapCreateAnnouncementToDto({ title: 't', message: 'm', priority: 'urgent' }).priority).toBe('normal');
    expect(mapCreateAnnouncementToDto({ title: 't', message: 'm' }).priority).toBe('normal');
  });

  it('defaults target_audience to all and only allows DTO enum values', () => {
    expect(mapCreateAnnouncementToDto({ title: 't', message: 'm' }).target_audience).toBe('all');
    expect(mapCreateAnnouncementToDto({ title: 't', message: 'm', target_audience: 'parents' }).target_audience).toBe('parents');
    expect(mapCreateAnnouncementToDto({ title: 't', message: 'm', target_audience: 'bogus' }).target_audience).toBe('all');
  });

  it('produces a body whose keys are all DTO-whitelisted', () => {
    const dto = mapCreateAnnouncementToDto({ title: 't', message: 'm', type: 'info', is_published: true });
    const allowed = new Set(['title', 'content', 'target_audience', 'class_id', 'priority', 'expires_at']);
    for (const key of Object.keys(dto)) expect(allowed.has(key)).toBe(true);
  });
});

describe('mapUpdateAnnouncementToDto', () => {
  it('maps message -> content (the body column) and drops non-DTO fields', () => {
    const dto = mapUpdateAnnouncementToDto({
      title: 'Updated title',
      message: 'Updated body.',
      type: 'warning',
      priority: 'medium',
      start_date: '2026-01-01',
      end_date: '2026-02-01',
    });
    expect(dto.title).toBe('Updated title');
    expect(dto.content).toBe('Updated body.');
    expect(dto).not.toHaveProperty('message');
    expect(dto).not.toHaveProperty('type');
    expect(dto).not.toHaveProperty('priority');
    expect(dto).not.toHaveProperty('start_date');
    expect(dto).not.toHaveProperty('end_date');
  });

  it('omits keys that are not present so a partial edit stays partial', () => {
    const dto = mapUpdateAnnouncementToDto({ is_published: false });
    expect(dto).toEqual({ is_published: false });
    expect(dto).not.toHaveProperty('title');
    expect(dto).not.toHaveProperty('content');
  });

  it('only allows DTO enum target_audience values', () => {
    expect(mapUpdateAnnouncementToDto({ target_audience: 'parents' }).target_audience).toBe('parents');
    expect(mapUpdateAnnouncementToDto({ target_audience: 'bogus' }).target_audience).toBe('all');
  });

  it('produces a body whose keys are all update-DTO-whitelisted', () => {
    const dto = mapUpdateAnnouncementToDto({
      title: 't',
      message: 'm',
      type: 'info',
      priority: 'high',
      target_audience: 'staff',
      is_published: true,
    });
    const allowed = new Set(['title', 'content', 'target_audience', 'is_published']);
    for (const key of Object.keys(dto)) expect(allowed.has(key)).toBe(true);
  });
});

describe('useAnnouncements', () => {
  beforeEach(() => {
    postMock.mockClear();
    patchMock.mockClear();
    getMock.mockReset();
    getMock.mockResolvedValue({ data: [] });
  });

  it('updateAnnouncement PATCHes a DTO-shaped body (message mapped to content, dead fields dropped)', async () => {
    const { result } = renderHook(() => useAnnouncements(), { wrapper });
    await act(async () => {
      result.current.updateAnnouncement({
        id: 'ann1',
        data: {
          title: 'Edited',
          message: 'Edited body.',
          type: 'warning',
          priority: 'medium',
          start_date: '2026-01-01',
        },
      });
    });
    await waitFor(() => expect(patchMock).toHaveBeenCalled());
    const [url, body] = patchMock.mock.calls[0];
    expect(url).toBe('/communication/announcements/ann1');
    expect(body.content).toBe('Edited body.');
    expect(body.title).toBe('Edited');
    expect(body).not.toHaveProperty('message');
    expect(body).not.toHaveProperty('type');
    expect(body).not.toHaveProperty('priority');
    expect(body).not.toHaveProperty('start_date');
  });

  it('createAnnouncement POSTs a DTO-shaped body (content not message, valid enum, no dead fields)', async () => {
    const { result } = renderHook(() => useAnnouncements(), { wrapper });
    await act(async () => {
      result.current.createAnnouncement({
        title: 'Closed Monday',
        message: 'School is closed.',
        type: 'info',
        priority: 'medium',
        is_published: true,
      });
    });
    await waitFor(() => expect(postMock).toHaveBeenCalled());
    const [url, body] = postMock.mock.calls[0];
    expect(url).toBe('/communication/announcements');
    expect(body.content).toBe('School is closed.');
    expect(body).not.toHaveProperty('message');
    expect(body).not.toHaveProperty('type');
    expect(body).not.toHaveProperty('is_published');
    expect(['low', 'normal', 'high']).toContain(body.priority);
    expect(body.priority).toBe('normal');
    expect(body.target_audience).toBe('all');
  });

  it('returns query and mutation helpers', () => {
    const { result } = renderHook(() => useAnnouncements(), { wrapper });
    expect(result.current).toBeDefined();
    expect(result.current).toHaveProperty('announcements');
    expect(result.current).toHaveProperty('isLoading');
    expect(result.current).toHaveProperty('createAnnouncement');
    expect(result.current).toHaveProperty('updateAnnouncement');
    expect(result.current).toHaveProperty('deleteAnnouncement');
  });

  it('announcements defaults to empty array', () => {
    const { result } = renderHook(() => useAnnouncements(), { wrapper });
    expect(Array.isArray(result.current.announcements)).toBe(true);
  });

  it('exposes the inner array when the list endpoint returns a paginated { data, meta } envelope', async () => {
    // Backend paginates; backendApi unwraps only the outer {success,data}, so the
    // queryFn receives the inner { data, meta } page. The hook must surface the array.
    getMock.mockResolvedValue({
      data: { data: [{ id: 'a1', title: 'Closed Friday', message: 'x', created_at: '', updated_at: '' }], meta: { total: 1, page: 1, limit: 25, hasMore: false } },
    });
    const { result } = renderHook(() => useAnnouncements(), { wrapper });
    await waitFor(() => expect(result.current.announcements).toHaveLength(1));
    expect(result.current.announcements[0].id).toBe('a1');
  });

  it('preserves pagination metadata and requests the selected server page', async () => {
    const meta = { total: 26, page: 2, limit: 25, hasMore: false };
    getMock.mockResolvedValue({ data: { data: [], meta } });

    const { result } = renderHook(
      () => useAnnouncements(undefined, { page: 2, limit: 25 }),
      { wrapper },
    );
    await waitFor(() => expect(result.current.isLoading).toBe(false));

    expect(getMock).toHaveBeenCalledWith(
      '/communication/announcements?page=2&limit=25',
    );
    expect(result.current.pagination).toEqual(meta);
  });

  it('exposes pending flags', () => {
    const { result } = renderHook(() => useAnnouncements(), { wrapper });
    expect(result.current).toHaveProperty('isCreating');
    expect(result.current).toHaveProperty('isUpdating');
    expect(result.current).toHaveProperty('isDeleting');
  });

  it('accepts targetAudience param', () => {
    const { result } = renderHook(() => useAnnouncements('students'), { wrapper });
    expect(result.current).toBeDefined();
  });
});

describe('useBroadcastRecipientCounts', () => {
  it('returns query result when tenantId provided', () => {
    const { result } = renderHook(() => useBroadcastRecipientCounts('t1'), { wrapper });
    expect(result.current).toBeDefined();
    expect(result.current).toHaveProperty('data');
    expect(result.current).toHaveProperty('isLoading');
  });

  it('is disabled when tenantId is undefined', () => {
    const { result } = renderHook(() => useBroadcastRecipientCounts(undefined), { wrapper });
    expect(result.current.fetchStatus).toBe('idle');
  });
});
