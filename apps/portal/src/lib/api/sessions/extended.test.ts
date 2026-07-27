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

  it('maps general audit rows and applies filters the backend route does not support', async () => {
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
      data: rows,
    } as never);

    const result = await fetchAuditLogs({
      action: 'delete',
      entity_type: 'invoice',
    });

    expect(mockGet).toHaveBeenCalledWith('/settings/audit-logs', {
      params: { limit: 100 },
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
