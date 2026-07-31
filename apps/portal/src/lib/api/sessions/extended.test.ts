import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('../backendApi', () => ({
  backendApi: {
    get: vi.fn(),
  },
}));

import { backendApi } from '../backendApi';
import { fetchAuditLogs } from './extended';
import type { BackendAuditLogRow } from './audit-log-mapper';

const mockGet = vi.mocked(backendApi.get);

describe('fetchAuditLogs', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('sends filters to the paginated backend before mapping its page', async () => {
    const rows: BackendAuditLogRow[] = [
      {
        id: 'audit-1',
        tenant_id: 'tenant-1',
        user_id: 'user-1',
        action: 'delete',
        resource_type: 'invoice',
        resource_id: 'invoice-1',
        changes: { reason: 'duplicate' },
        ip_address: '192.0.2.1',
        user_agent: 'test-agent',
        status: 'success',
        error_message: null,
        created_at: '2026-07-26T08:00:00.000Z',
        updated_at: '2026-07-26T08:00:00.000Z',
      },
      {
        id: 'audit-2',
        tenant_id: 'tenant-1',
        user_id: 'user-2',
        action: 'update',
        resource_type: 'student',
        resource_id: 'student-1',
        changes: null,
        ip_address: null,
        user_agent: null,
        status: 'success',
        error_message: null,
        created_at: '2026-07-26T07:00:00.000Z',
        updated_at: null,
      },
    ];
    mockGet.mockResolvedValueOnce({
      data: {
        data: [rows[0]],
        meta: { page: 2, limit: 25, hasMore: false },
      },
    } as never);

    const result = await fetchAuditLogs({
      action: 'delete',
      entity_type: 'invoice',
      user_id: 'user-1',
      dateFrom: '2026-07-01',
      dateTo: '2026-07-31',
      limit: 25,
      page: 2,
    });

    expect(mockGet).toHaveBeenCalledWith('/settings/audit-logs', {
      params: {
        action: 'delete',
        entity_type: 'invoice',
        user_id: 'user-1',
        dateFrom: '2026-07-01',
        dateTo: '2026-07-31',
        limit: 25,
        page: 2,
      },
    });
    expect(result).toEqual([
      expect.objectContaining({
        id: 'audit-1',
        action: 'delete',
        entity_type: 'invoice',
        entity_id: 'invoice-1',
      }),
    ]);
  });
});
