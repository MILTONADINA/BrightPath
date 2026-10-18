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
  fetchITStats,
  fetchITTickets,
  createITTicket,
  updateITTicketStatus,
  fetchITDevices,
} from '@/lib/api/itSupport';

describe('api/itSupport', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockGet.mockResolvedValue({ data: [] });
    mockPost.mockResolvedValue({ data: { id: 'tk1' } });
    mockPatch.mockResolvedValue({ data: { id: 'tk1' } });
  });

  describe('fetchITStats', () => {
    it('calls GET /it-support/stats', async () => {
      mockGet.mockResolvedValue({ data: { openTickets: 3, resolvedToday: 1, activeDevices: 10, criticalIssues: 0 } });
      const result = await fetchITStats();
      expect(mockGet).toHaveBeenCalledWith('/it-support/stats');
      expect(result.openTickets).toBe(3);
    });
  });

  describe('fetchITTickets', () => {
    it('materializes the complete ticket register in bounded pages', async () => {
      await fetchITTickets();
      expect(mockGet).toHaveBeenCalledWith('/it-support/tickets', {
        params: { limit: 100, after: undefined },
      });
    });

    it('does not let a presentation limit truncate the authoritative register', async () => {
      await fetchITTickets(undefined, 10);
      expect(mockGet).toHaveBeenCalledWith('/it-support/tickets', {
        params: { limit: 100, after: undefined },
      });
    });

    it('fails closed when the ticket row array is missing', async () => {
      mockGet.mockResolvedValue({ data: null });
      await expect(fetchITTickets()).rejects.toThrow(
        'IT support tickets pagination omitted its row array',
      );
    });

    it('returns tickets array', async () => {
      mockGet.mockResolvedValue({ data: [{ id: 'tk1', title: 'Broken monitor' }] });
      const result = await fetchITTickets();
      expect(result).toHaveLength(1);
    });
  });

  describe('createITTicket', () => {
    it('calls POST /it-support/tickets with input', async () => {
      const input = { title: 'No internet', category: 'network', priority: 'high' as const };
      await createITTicket('t1', input);
      expect(mockPost).toHaveBeenCalledWith('/it-support/tickets', input);
    });

    it('returns the created ticket', async () => {
      mockPost.mockResolvedValue({ data: { id: 'tk2', title: 'No internet' } });
      const result = await createITTicket('t1', { title: 'No internet', category: 'network', priority: 'high' });
      expect(result.id).toBe('tk2');
    });
  });

  describe('updateITTicketStatus', () => {
    it('calls PATCH /it-support/tickets/:id with status', async () => {
      mockPatch.mockResolvedValue({ data: { id: 'tk1', status: 'resolved' } });
      await updateITTicketStatus('tk1', 'resolved');
      expect(mockPatch).toHaveBeenCalledWith('/it-support/tickets/tk1', { status: 'resolved' });
    });

    it('returns updated ticket', async () => {
      mockPatch.mockResolvedValue({ data: { id: 'tk1', status: 'resolved' } });
      const result = await updateITTicketStatus('tk1', 'resolved');
      expect(result.status).toBe('resolved');
    });
  });

  describe('fetchITDevices', () => {
    it('calls GET /it-support/devices', async () => {
      await fetchITDevices();
      expect(mockGet).toHaveBeenCalledWith('/it-support/devices');
    });

    it('returns empty array when data is falsy', async () => {
      mockGet.mockResolvedValue({ data: null });
      const result = await fetchITDevices();
      expect(result).toEqual([]);
    });
  });
});
