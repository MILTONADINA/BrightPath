import { describe, it, expect, beforeEach, vi } from 'vitest';

const mockGet = vi.fn();
const mockPost = vi.fn();
const mockPatch = vi.fn();
const mockDelete = vi.fn();

vi.mock('@/lib/api/backendApi', () => ({
  backendApi: {
    get: (...args: unknown[]) => mockGet(...args),
    post: (...args: unknown[]) => mockPost(...args),
    patch: (...args: unknown[]) => mockPatch(...args),
    delete: (...args: unknown[]) => mockDelete(...args),
  },
}));

import {
  fetchMaintenanceStats,
  fetchMaintenanceRequests,
  fetchMaintenanceRequest,
  createMaintenanceRequest,
  updateMaintenanceRequestStatus,
  updateMaintenanceRequest,
  fetchFacilities,
  fetchFacility,
  createFacility,
  updateFacility,
  MAINTENANCE_WRITE_AVAILABLE,
} from '@/lib/api/maintenance';

describe('api/maintenance', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockGet.mockResolvedValue({ data: [] });
    mockPost.mockResolvedValue({ data: { id: 'req1' } });
    mockPatch.mockResolvedValue({ data: { id: 'req1' } });
  });

  describe('fetchMaintenanceStats', () => {
    it('calls GET /maintenance/stats', async () => {
      mockGet.mockResolvedValue({
        data: { pending: 3, inProgress: 1, completedThisMonth: 10, urgent: 0 },
      });
      const result = await fetchMaintenanceStats();
      expect(mockGet).toHaveBeenCalledWith('/maintenance/stats');
      expect(result.pending).toBe(3);
    });
  });

  describe('fetchMaintenanceRequests', () => {
    it('requests the maximum bounded page and carries the cursor', async () => {
      mockGet
        .mockResolvedValueOnce({
          data: {
            data: [{ id: 'req1', title: 'Broken door' }],
            meta: { hasMore: true, nextCursor: 'req1' },
          },
        })
        .mockResolvedValueOnce({
          data: {
            data: [{ id: 'req2', title: 'Leaking roof' }],
            meta: { hasMore: false, nextCursor: null },
          },
        });

      await fetchMaintenanceRequests();
      expect(mockGet).toHaveBeenNthCalledWith(1, '/maintenance/requests', {
        params: { limit: 100, after: undefined },
      });
      expect(mockGet).toHaveBeenNthCalledWith(2, '/maintenance/requests', {
        params: { limit: 100, after: 'req1' },
      });
    });

    it('returns array', async () => {
      mockGet.mockResolvedValue({ data: [{ id: 'req1', title: 'Broken door' }] });
      const result = await fetchMaintenanceRequests();
      expect(result).toHaveLength(1);
    });
  });

  describe('fetchMaintenanceRequest', () => {
    it('calls GET /maintenance/requests/:id', async () => {
      mockGet.mockResolvedValue({ data: { id: 'req1' } });
      await fetchMaintenanceRequest('req1');
      expect(mockGet).toHaveBeenCalledWith('/maintenance/requests/req1');
    });
  });

  describe('createMaintenanceRequest', () => {
    it('calls POST /maintenance/requests', async () => {
      const input = { title: 'Leaking roof', category: 'plumbing', priority: 'high' as const };
      await createMaintenanceRequest('t1', input);
      expect(mockPost).toHaveBeenCalledWith('/maintenance/requests', input);
    });

    it('returns created request', async () => {
      mockPost.mockResolvedValue({ data: { id: 'req2', title: 'Leaking roof' } });
      const result = await createMaintenanceRequest('t1', {
        title: 'Leaking roof',
        category: 'plumbing',
        priority: 'high',
      });
      expect(result.id).toBe('req2');
    });
  });

  describe('updateMaintenanceRequestStatus', () => {
    it('calls PATCH /maintenance/requests/:id with status', async () => {
      mockPatch.mockResolvedValue({ data: { id: 'req1', status: 'in_progress' } });
      await updateMaintenanceRequestStatus('req1', 'in_progress');
      expect(mockPatch).toHaveBeenCalledWith('/maintenance/requests/req1', {
        status: 'in_progress',
      });
    });
  });

  describe('updateMaintenanceRequest', () => {
    it('calls PATCH /maintenance/requests/:id with arbitrary updates', async () => {
      mockPatch.mockResolvedValue({ data: { id: 'req1' } });
      await updateMaintenanceRequest('req1', { notes: 'Contractor called' });
      expect(mockPatch).toHaveBeenCalledWith('/maintenance/requests/req1', {
        notes: 'Contractor called',
      });
    });
  });

  describe('fetchFacilities', () => {
    it('calls GET /maintenance/facilities', async () => {
      await fetchFacilities();
      expect(mockGet).toHaveBeenCalledWith('/maintenance/facilities');
    });
  });

  describe('fetchFacility', () => {
    it('calls GET /maintenance/facilities/:id', async () => {
      mockGet.mockResolvedValue({ data: { id: 'fac1', name: 'Main Hall' } });
      await fetchFacility('fac1');
      expect(mockGet).toHaveBeenCalledWith('/maintenance/facilities/fac1');
    });
  });

  describe('createFacility', () => {
    it('calls POST /maintenance/facilities', async () => {
      const input = { name: 'Library', status: 'active' as const };
      await createFacility('t1', input);
      expect(mockPost).toHaveBeenCalledWith('/maintenance/facilities', input);
    });
  });

  describe('updateFacility', () => {
    it('calls PATCH /maintenance/facilities/:id', async () => {
      mockPatch.mockResolvedValue({ data: { id: 'fac1' } });
      await updateFacility('fac1', { status: 'maintenance' });
      expect(mockPatch).toHaveBeenCalledWith('/maintenance/facilities/fac1', {
        status: 'maintenance',
      });
    });
  });

  describe('read failure truth', () => {
    it('does not turn a failed statistics read into healthy zeros', async () => {
      mockGet.mockRejectedValueOnce(new Error('Request failed with status code 404'));
      await expect(fetchMaintenanceStats()).rejects.toThrow('404');
    });

    it('does not turn a failed work-order read into an empty register', async () => {
      mockGet.mockRejectedValueOnce(new Error('Request failed with status code 404'));
      await expect(fetchMaintenanceRequests()).rejects.toThrow('404');
    });

    it('does not turn a failed facility read into an empty register', async () => {
      mockGet.mockRejectedValueOnce(new Error('Request failed with status code 404'));
      await expect(fetchFacilities()).rejects.toThrow('404');
    });

    it('rejects a malformed null work-order payload', async () => {
      mockGet.mockResolvedValueOnce({ data: null });
      await expect(fetchMaintenanceRequests()).rejects.toThrow();
    });
  });

  // ---- Write-path availability (R17-09) ----
  // The @Controller('maintenance') backend (requests + facilities) now ships, so
  // the dashboard's write controls are enabled via this flag.
  it('MAINTENANCE_WRITE_AVAILABLE is true now that the backend ships', () => {
    expect(MAINTENANCE_WRITE_AVAILABLE).toBe(true);
  });
});
