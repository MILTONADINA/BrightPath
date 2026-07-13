/**
 * Tests for lib/api/security.ts
 */

import { describe, it, expect, beforeEach, vi } from 'vitest';

const mockGet = vi.fn();
const mockPost = vi.fn();
const mockPatch = vi.fn();

vi.mock('@/lib/api/backendApi', () => ({
  backendApi: {
    get: (...args: unknown[]) => mockGet(...args),
    post: (...args: unknown[]) => mockPost(...args),
    patch: (...args: unknown[]) => mockPatch(...args),
  },
}));

import {
  fetchSecurityStats,
  fetchVisitorLogs,
  fetchCurrentVisitors,
  checkInVisitor,
  checkOutVisitor,
  fetchGatePasses,
  processGatePass,
  fetchSecurityIncidents,
  createSecurityIncident,
  updateSecurityIncident,
  fetchTwoFactorStatus,
  enableTwoFactor,
  disableTwoFactor,
  verifyTwoFactorCode,
  regenerateBackupCodes,
  VISITOR_WRITE_AVAILABLE,
} from '@/lib/api/security';

describe('api/security', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockGet.mockResolvedValue({ data: {} });
    mockPost.mockResolvedValue({ data: {} });
    mockPatch.mockResolvedValue({ data: {} });
  });

  // ---- Stats ----

  it('fetchSecurityStats calls GET /security/stats', async () => {
    mockGet.mockResolvedValue({ data: { todayCheckIns: 12, onSite: 5, pendingPasses: 2, incidents: 1 } });
    const result = await fetchSecurityStats();
    expect(mockGet).toHaveBeenCalledWith('/security/stats');
    expect(result.todayCheckIns).toBe(12);
  });

  // ---- Visitor Logs ----

  it('fetchVisitorLogs calls GET /security/visitors with params', async () => {
    const visitors = [{ id: 'v1', visitor_name: 'John', status: 'checked_in' }];
    mockGet.mockResolvedValue({ data: visitors });
    const result = await fetchVisitorLogs(undefined, 'John', 20);
    expect(mockGet).toHaveBeenCalledWith('/security/visitors', {
      params: { search: 'John', limit: 20 },
    });
    expect(result[0].visitor_name).toBe('John');
  });

  it('fetchVisitorLogs uses default limit of 50', async () => {
    mockGet.mockResolvedValue({ data: [] });
    await fetchVisitorLogs();
    expect(mockGet).toHaveBeenCalledWith('/security/visitors', {
      params: { search: undefined, limit: 50 },
    });
  });

  it('fetchCurrentVisitors calls GET /security/visitors/current', async () => {
    mockGet.mockResolvedValue({ data: [{ id: 'v1', status: 'checked_in' }] });
    const result = await fetchCurrentVisitors();
    expect(mockGet).toHaveBeenCalledWith('/security/visitors/current');
    expect(result[0].status).toBe('checked_in');
  });

  it('checkInVisitor calls POST /security/visitors/check-in', async () => {
    const visitor = { id: 'v1', visitor_name: 'Jane', purpose: 'Meeting', status: 'checked_in' };
    mockPost.mockResolvedValue({ data: visitor });
    const result = await checkInVisitor('t1', { visitor_name: 'Jane', purpose: 'Meeting', phone_number: '0700000000' } as never);
    expect(mockPost).toHaveBeenCalledWith('/security/visitors/check-in', expect.objectContaining({ visitor_name: 'Jane' }));
    expect(result.id).toBe('v1');
  });

  it('checkOutVisitor calls POST /security/visitors/:id/check-out', async () => {
    const visitor = { id: 'v1', status: 'checked_out', check_out_time: '2026-01-01T17:00:00Z' };
    mockPost.mockResolvedValue({ data: visitor });
    const result = await checkOutVisitor('v1');
    expect(mockPost).toHaveBeenCalledWith('/security/visitors/v1/check-out');
    expect(result.status).toBe('checked_out');
  });

  // ---- Dead write-path guard (R17-08) ----
  // The backend has no POST /security/visitors/check-in or :id/check-out handler,
  // so the dashboard must disable those controls via this flag rather than POST a
  // request that always 404s. Keep this false until the backend write routes land.
  it('VISITOR_WRITE_AVAILABLE is false while the backend write routes are absent', () => {
    expect(VISITOR_WRITE_AVAILABLE).toBe(false);
  });

  // ---- Gate Passes ----

  it('fetchGatePasses calls GET /security/gate-passes with optional status', async () => {
    const passes = [{ id: 'gp1', status: 'pending', pass_type: 'exit' }];
    mockGet.mockResolvedValue({ data: passes });
    const result = await fetchGatePasses(undefined, 'pending');
    expect(mockGet).toHaveBeenCalledWith('/security/gate-passes', { params: { status: 'pending' } });
    expect(result[0].status).toBe('pending');
  });

  it('processGatePass calls POST /security/gate-passes/:id/process with status', async () => {
    mockPost.mockResolvedValue({});
    await processGatePass('gp1', 'approved');
    expect(mockPost).toHaveBeenCalledWith('/security/gate-passes/gp1/process', { status: 'approved' });
  });

  // ---- Security Incidents ----

  it('fetchSecurityIncidents calls GET /security/incidents with limit', async () => {
    mockGet.mockResolvedValue({ data: [{ id: 'si1', title: 'Break-in', severity: 'high' }] });
    const result = await fetchSecurityIncidents(undefined, 10);
    expect(mockGet).toHaveBeenCalledWith('/security/incidents', { params: { limit: 10 } });
    expect(result[0].severity).toBe('high');
  });

  it('createSecurityIncident calls POST /security/incidents', async () => {
    const incident = { id: 'si1', title: 'Vandalism', severity: 'medium', status: 'reported' };
    mockPost.mockResolvedValue({ data: incident });
    const result = await createSecurityIncident({
      title: 'Vandalism',
      incident_type: 'vandalism',
      severity: 'medium',
      status: 'reported',
    });
    expect(mockPost).toHaveBeenCalledWith('/security-ops/incidents', expect.objectContaining({ title: 'Vandalism' }));
    expect(result.id).toBe('si1');
  });

  it('updateSecurityIncident calls PATCH /security/incidents/:id', async () => {
    const updated = { id: 'si1', status: 'resolved' };
    mockPatch.mockResolvedValue({ data: updated });
    const result = await updateSecurityIncident('si1', { status: 'resolved' });
    expect(mockPatch).toHaveBeenCalledWith('/security/incidents/si1', { status: 'resolved' });
    expect(result.status).toBe('resolved');
  });

  // ---- Two-Factor Authentication ----

  it('fetchTwoFactorStatus calls GET /security/2fa/status', async () => {
    mockGet.mockResolvedValue({ data: { id: '2fa1', user_id: 'u1', enabled: true } });
    const result = await fetchTwoFactorStatus();
    expect(mockGet).toHaveBeenCalledWith('/security/2fa/status');
    expect(result?.enabled).toBe(true);
  });

  it('fetchTwoFactorStatus returns null when not configured', async () => {
    mockGet.mockResolvedValue({ data: null });
    const result = await fetchTwoFactorStatus();
    expect(result).toBeNull();
  });

  it('enableTwoFactor calls POST /security/2fa/enable', async () => {
    mockPost.mockResolvedValue({ data: { id: '2fa1', enabled: true } });
    const result = await enableTwoFactor();
    expect(mockPost).toHaveBeenCalledWith('/security/2fa/enable');
    expect(result.enabled).toBe(true);
  });

  it('disableTwoFactor calls POST /security/2fa/disable', async () => {
    mockPost.mockResolvedValue({});
    await disableTwoFactor();
    expect(mockPost).toHaveBeenCalledWith('/security/2fa/disable');
  });

  it('verifyTwoFactorCode calls POST /security/2fa/verify with code', async () => {
    mockPost.mockResolvedValue({ data: { valid: true } });
    const result = await verifyTwoFactorCode('123456');
    expect(mockPost).toHaveBeenCalledWith('/security/2fa/verify', { code: '123456' });
    expect(result.valid).toBe(true);
  });

  it('regenerateBackupCodes calls POST /security/2fa/regenerate-backup-codes and returns codes array', async () => {
    mockPost.mockResolvedValue({ data: { codes: ['abc', 'def', 'ghi'] } });
    const result = await regenerateBackupCodes();
    expect(mockPost).toHaveBeenCalledWith('/security/2fa/regenerate-backup-codes');
    expect(result).toEqual(['abc', 'def', 'ghi']);
  });
});
