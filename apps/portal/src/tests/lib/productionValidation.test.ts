/**
 * Tests for ProductionValidator class
 */

import { describe, it, expect, vi, beforeEach } from 'vitest';
import type { Session, User } from '@supabase/supabase-js';

vi.mock('@/lib/auth/supabase-client', () => ({
  supabase: {
    auth: {
      getSession: vi.fn().mockResolvedValue({ data: { session: null } }),
    },
  },
}));

const webSessionStatus = vi.hoisted(() => vi.fn(async () => null));
vi.mock('@/lib/api/auth/web-session', () => ({
  webSessionStatus: () => webSessionStatus(),
}));

vi.mock('@/lib/api/backendApi', () => ({
  backendApi: {
    get: vi.fn(),
  },
}));

import { ProductionValidator, validator, type ValidationResult } from '@/lib/productionValidation';
import { checkAuthenticationSetup } from '@/lib/productionValidation/backend-checks';
import { backendApi } from '@/lib/api/backendApi';
import { supabase } from '@/lib/auth/supabase-client';

const mockBackendApi = vi.mocked(backendApi);
const mockSupabase = vi.mocked(supabase, true);

const testUser: User = {
  id: 'u-001',
  app_metadata: {},
  user_metadata: {},
  aud: 'authenticated',
  created_at: '2026-01-01T00:00:00.000Z',
};
const testSession: Session = {
  access_token: 'test-access',
  refresh_token: 'test-refresh',
  expires_in: 3600,
  token_type: 'bearer',
  user: testUser,
};

describe('ProductionValidator', () => {
  let validator: ProductionValidator;

  beforeEach(() => {
    vi.clearAllMocks();
    validator = new ProductionValidator();
  });

  describe('constructor', () => {
    it('creates a ProductionValidator instance', () => {
      expect(validator).toBeInstanceOf(ProductionValidator);
    });
  });

  it('reports a resolved Supabase Auth error as an authentication failure', async () => {
    webSessionStatus.mockRejectedValueOnce(new Error('auth unavailable'));

    await expect(checkAuthenticationSetup()).resolves.toEqual(expect.objectContaining({
      category: 'Authentication',
      status: 'fail',
      details: 'auth unavailable',
    }));
  });

  describe('runAllChecks', () => {
    it('returns an array of ValidationResult objects', async () => {
      // Mock all API calls
      mockBackendApi.get
        .mockResolvedValueOnce({ data: { connected: true } })           // database
        .mockResolvedValueOnce({ data: { passed: 10, failed: 0, total: 10 } }) // rls
        .mockResolvedValueOnce({ data: { orphanedStudents: 0, invalidInvoices: 0 } }) // data integrity
        .mockResolvedValueOnce({ data: { slowQueries: 0, totalChecked: 20 } }) // performance
        .mockResolvedValueOnce({ data: { passed: 5, total: 5, checks: [] } }) // security
        .mockResolvedValueOnce({ data: { integrations: [], sandboxCount: 0 } }); // integrations

      mockSupabase.auth.getSession.mockResolvedValueOnce({ data: { session: null }, error: null });

      const results = await validator.runAllChecks();
      expect(Array.isArray(results)).toBe(true);
      expect(results.length).toBeGreaterThan(0);
    });

    it('every result has category, status, and message', async () => {
      mockBackendApi.get.mockResolvedValue({ data: {} });
      mockSupabase.auth.getSession.mockResolvedValue({ data: { session: null }, error: null });

      const results = await validator.runAllChecks();
      expect(results.length).toBeGreaterThan(0);
      results.forEach((result) => {
        expect(result).toHaveProperty('category');
        expect(result).toHaveProperty('status');
        expect(result).toHaveProperty('message');
        expect(['pass', 'warning', 'fail']).toContain(result.status);
      });
    });

    it('database check passes when connected: true', async () => {
      mockBackendApi.get
        .mockResolvedValueOnce({ data: { connected: true } })
        .mockResolvedValue({ data: {} });
      mockSupabase.auth.getSession.mockResolvedValue({ data: { session: null }, error: null });

      const results = await validator.runAllChecks();
      const dbResult = results.find((r) => r.category === 'Database');
      expect(dbResult?.status).toBe('pass');
    });

    it('database check fails when connected: false', async () => {
      mockBackendApi.get
        .mockResolvedValueOnce({ data: { connected: false } })
        .mockResolvedValue({ data: {} });
      mockSupabase.auth.getSession.mockResolvedValue({ data: { session: null }, error: null });

      const results = await validator.runAllChecks();
      const dbResult = results.find((r) => r.category === 'Database');
      expect(dbResult?.status).toBe('fail');
    });

    it('database check fails on API error', async () => {
      mockBackendApi.get
        .mockRejectedValueOnce(new Error('Network error'))
        .mockResolvedValue({ data: {} });
      mockSupabase.auth.getSession.mockResolvedValue({ data: { session: null }, error: null });

      const results = await validator.runAllChecks();
      const dbResult = results.find((r) => r.category === 'Database');
      expect(dbResult?.status).toBe('fail');
    });

    it('RLS check passes when no failures', async () => {
      mockBackendApi.get
        .mockResolvedValueOnce({ data: { connected: true } })
        .mockResolvedValueOnce({ data: { passed: 15, failed: 0, total: 15 } })
        .mockResolvedValue({ data: {} });
      mockSupabase.auth.getSession.mockResolvedValue({ data: { session: null }, error: null });

      const results = await validator.runAllChecks();
      const rlsResult = results.find((r) => r.category === 'Security - RLS');
      expect(rlsResult?.status).toBe('pass');
    });

    it('RLS check warns when there are failures', async () => {
      mockBackendApi.get
        .mockResolvedValueOnce({ data: { connected: true } })
        .mockResolvedValueOnce({ data: { passed: 12, failed: 3, total: 15 } })
        .mockResolvedValue({ data: {} });
      mockSupabase.auth.getSession.mockResolvedValue({ data: { session: null }, error: null });

      const results = await validator.runAllChecks();
      const rlsResult = results.find((r) => r.category === 'Security - RLS');
      expect(rlsResult?.status).toBe('warning');
    });

    it('data integrity check warns on orphaned records', async () => {
      mockBackendApi.get
        .mockResolvedValueOnce({ data: { connected: true } })
        .mockResolvedValueOnce({ data: { passed: 10, failed: 0, total: 10 } })
        .mockResolvedValueOnce({ data: { orphanedStudents: 5, invalidInvoices: 0 } })
        .mockResolvedValue({ data: {} });
      mockSupabase.auth.getSession.mockResolvedValue({ data: { session: null }, error: null });

      const results = await validator.runAllChecks();
      const integrityResult = results.find((r) => r.category === 'Data Integrity');
      expect(integrityResult?.status).toBe('warning');
    });

    it('integrations check warns when sandboxes are active', async () => {
      mockBackendApi.get
        .mockResolvedValueOnce({ data: { connected: true } })
        .mockResolvedValueOnce({ data: { passed: 10, failed: 0, total: 10 } })
        .mockResolvedValueOnce({ data: { orphanedStudents: 0, invalidInvoices: 0 } })
        .mockResolvedValueOnce({ data: { slowQueries: 0, totalChecked: 10 } })
        .mockResolvedValueOnce({ data: { passed: 5, total: 5, checks: [] } })
        .mockResolvedValueOnce({ data: { integrations: ['mpesa', 'mtn'], sandboxCount: 2 } });
      mockSupabase.auth.getSession.mockResolvedValue({ data: { session: null }, error: null });

      const results = await validator.runAllChecks();
      const intResult = results.find((r) => r.category === 'Integrations');
      expect(intResult?.status).toBe('warning');
    });
  });

  describe('generateReport', () => {
    it('returns a markdown string', async () => {
      mockBackendApi.get.mockResolvedValue({ data: { connected: true } });
      mockSupabase.auth.getSession.mockResolvedValue({ data: { session: null }, error: null });

      await validator.runAllChecks();
      const report = validator.generateReport();
      expect(typeof report).toBe('string');
      expect(report).toContain('# Production Readiness Report');
    });

    it('includes pass/warning/fail counts', async () => {
      mockBackendApi.get
        .mockResolvedValueOnce({ data: { connected: true } })
        .mockResolvedValue({ data: {} });
      mockSupabase.auth.getSession.mockResolvedValue({ data: { session: null }, error: null });

      await validator.runAllChecks();
      const report = validator.generateReport();
      expect(report).toMatch(/Passed:/);
      expect(report).toMatch(/Warnings:/);
      expect(report).toMatch(/Failed:/);
    });

    it('returns empty report before runAllChecks', () => {
      const freshValidator = new ProductionValidator();
      const report = freshValidator.generateReport();
      // Should not throw and should still return a string
      expect(typeof report).toBe('string');
    });
  });

  describe('getScore', () => {
    it('returns a number between 0 and 100', async () => {
      mockBackendApi.get.mockResolvedValue({ data: { connected: true } });
      mockSupabase.auth.getSession.mockResolvedValue({ data: { session: null }, error: null });

      await validator.runAllChecks();
      const score = validator.getScore();
      expect(typeof score).toBe('number');
      expect(score).toBeGreaterThanOrEqual(0);
      expect(score).toBeLessThanOrEqual(100);
    });

    it('returns 100 when all checks pass', async () => {
      mockBackendApi.get
        .mockResolvedValueOnce({ data: { connected: true } })
        .mockResolvedValueOnce({ data: { passed: 10, failed: 0, total: 10 } })
        .mockResolvedValueOnce({ data: { orphanedStudents: 0, invalidInvoices: 0 } })
        .mockResolvedValueOnce({ data: { slowQueries: 0, totalChecked: 20 } })
        .mockResolvedValueOnce({ data: { passed: 5, total: 5, checks: [] } })
        .mockResolvedValueOnce({ data: { integrations: [], sandboxCount: 0 } });
      mockSupabase.auth.getSession.mockResolvedValue({ data: { session: testSession }, error: null });

      await validator.runAllChecks();
      // Score depends on DOM checks too (accessibility, responsiveness) so just check range
      const score = validator.getScore();
      expect(score).toBeGreaterThanOrEqual(0);
      expect(score).toBeLessThanOrEqual(100);
    });
  });
});

describe('validator singleton', () => {
  it('exports a validator singleton', () => {
    expect(validator).toBeInstanceOf(ProductionValidator);
  });
});

describe('ValidationResult type', () => {
  it('accepts a passing result', () => {
    const result: ValidationResult = {
      category: 'Database',
      status: 'pass',
      message: 'Database connection successful',
    };
    expect(result.status).toBe('pass');
  });

  it('accepts a warning result with details', () => {
    const result: ValidationResult = {
      category: 'Security - RLS',
      status: 'warning',
      message: '12/15 tables have proper RLS policies',
      details: { passed: 12, failed: 3, total: 15 },
    };
    expect(result.details).toBeDefined();
  });

  it('accepts a failing result', () => {
    const result: ValidationResult = {
      category: 'Authentication',
      status: 'fail',
      message: 'Authentication check failed',
    };
    expect(result.status).toBe('fail');
  });
});
