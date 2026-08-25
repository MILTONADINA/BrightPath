/**
 * Tests for audit/auditLogger.ts
 *
 * Tests logAuditEvent, logGradeRelease, logGradeVerification,
 * logPaymentProcessing, logStudentDataModification, logStaffRoleChange, logPlanChange
 *
 * Audit events are persisted via POST /security/events (LogSecurityEventDto:
 * event_type/user_id/ip_address/severity/description). tenant_id is derived
 * server-side and the resource context is folded into event_type + description.
 */

import { describe, it, expect, vi, beforeEach } from 'vitest';

const mockPost = vi.fn().mockResolvedValue({ data: {} });

vi.mock('@/lib/api/backendApi', () => ({
  backendApi: {
    post: (...args: unknown[]) => mockPost(...args),
  },
}));

vi.mock('@/lib/auth/supabase-client', () => ({
  supabase: {
    auth: {
      getUser: vi.fn().mockResolvedValue({
        data: { user: { id: 'auth-user-1' } },
      }),
    },
  },
}));

vi.mock('@/lib/production-logger', () => ({
  prodConsole: { error: vi.fn(), warn: vi.fn(), log: vi.fn(), debug: vi.fn() },
}));

import {
  logAuditEvent,
  logGradeRelease,
  logGradeVerification,
  logPaymentProcessing,
  logStudentDataModification,
  logStaffRoleChange,
  logPlanChange,
} from '@/lib/audit/auditLogger';
import { supabase } from '@/lib/auth/supabase-client';
import { prodConsole } from '@/lib/production-logger';

describe('auditLogger', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockPost.mockResolvedValue({ data: {} });
    vi.mocked(supabase.auth.getUser).mockResolvedValue({
      data: { user: { id: 'auth-user-1' } }, error: null,
    } as never);
  });

  // ---------- logAuditEvent ----------
  describe('logAuditEvent', () => {
    it('posts audit event to the security events endpoint', async () => {
      await logAuditEvent({
        action: 'test_action',
        entity_type: 'test',
        entity_id: 'test-1',
        user_id: 'user-1',
        tenant_id: 'tenant-1',
      });

      expect(mockPost).toHaveBeenCalledWith(
        '/security/events',
        expect.objectContaining({
          event_type: 'test_action',
          user_id: 'user-1',
          severity: 'low',
          description: expect.stringContaining('test test-1'),
        })
      );
    });

    it('normalizes camelCase aliases to snake_case', async () => {
      await logAuditEvent({
        action: 'test_action',
        entityType: 'widget',
        entityId: 'w-1',
        userId: 'u-1',
        tenantId: 't-1',
        details: { key: 'value' },
      });

      expect(mockPost).toHaveBeenCalledWith(
        '/security/events',
        expect.objectContaining({
          event_type: 'test_action',
          user_id: 'u-1',
          description: expect.stringContaining('widget w-1'),
        })
      );
    });

    it('falls back to auth user id when user_id not provided', async () => {
      await logAuditEvent({
        action: 'test_action',
      });

      expect(mockPost).toHaveBeenCalledWith(
        '/security/events',
        expect.objectContaining({
          user_id: 'auth-user-1',
        })
      );
    });

    it('keeps audit delivery best-effort when the auth lookup resolves an error', async () => {
      const authError = new Error('auth unavailable');
      vi.mocked(supabase.auth.getUser).mockResolvedValueOnce({
        data: { user: null }, error: authError,
      } as never);

      await expect(logAuditEvent({ action: 'auth_lookup_failed' })).resolves.toBeUndefined();

      expect(mockPost).toHaveBeenCalledWith('/security/events', expect.objectContaining({
        event_type: 'auth_lookup_failed',
        user_id: undefined,
      }));
      expect(prodConsole.warn).toHaveBeenCalledWith(
        'Audit user lookup failed; persisting without a client user id:',
        authError,
      );
    });

    it('does not throw on backend API failure', async () => {
      mockPost.mockRejectedValue(new Error('Network error'));

      await expect(
        logAuditEvent({ action: 'fail_test' })
      ).resolves.toBeUndefined();
    });

    it('uses entity_type "unknown" when not provided', async () => {
      await logAuditEvent({ action: 'no_entity' });

      expect(mockPost).toHaveBeenCalledWith(
        '/security/events',
        expect.objectContaining({
          event_type: 'no_entity',
          description: expect.stringContaining('unknown'),
        })
      );
    });
  });

  // ---------- logGradeRelease ----------
  describe('logGradeRelease', () => {
    it('logs grade release with assessment details', async () => {
      await logGradeRelease('assess-1', 'Midterm Exam', 'class-1');

      expect(mockPost).toHaveBeenCalledWith(
        '/security/events',
        expect.objectContaining({
          event_type: 'grade_release',
          description: expect.stringContaining('assessment assess-1'),
        })
      );
    });
  });

  // ---------- logGradeVerification ----------
  describe('logGradeVerification', () => {
    it('logs HOD verification', async () => {
      await logGradeVerification('assess-1', 'hod', 'Final Exam');

      expect(mockPost).toHaveBeenCalledWith(
        '/security/events',
        expect.objectContaining({
          event_type: 'grade_verification_hod',
          description: expect.stringContaining('assessment assess-1'),
        })
      );
    });

    it('logs exam officer verification', async () => {
      await logGradeVerification('assess-2', 'exam_officer', 'Quiz 1');

      expect(mockPost).toHaveBeenCalledWith(
        '/security/events',
        expect.objectContaining({
          event_type: 'grade_verification_exam_officer',
        })
      );
    });
  });

  // ---------- logPaymentProcessing ----------
  describe('logPaymentProcessing', () => {
    it('logs payment with all details', async () => {
      await logPaymentProcessing('pay-1', 'inv-1', 50000, 'mpesa', 'tx-123');

      expect(mockPost).toHaveBeenCalledWith(
        '/security/events',
        expect.objectContaining({
          event_type: 'payment_processed',
          description: expect.stringContaining('payment pay-1'),
        })
      );
    });
  });

  // ---------- logStudentDataModification ----------
  describe('logStudentDataModification', () => {
    it('logs student creation', async () => {
      await logStudentDataModification('stu-1', 'create', undefined, { name: 'New Student' });

      expect(mockPost).toHaveBeenCalledWith(
        '/security/events',
        expect.objectContaining({
          event_type: 'student_create',
          description: expect.stringContaining('student stu-1'),
        })
      );
    });

    it('logs student update with old/new values', async () => {
      await logStudentDataModification('stu-1', 'update', { name: 'Old' }, { name: 'New' });

      expect(mockPost).toHaveBeenCalledWith(
        '/security/events',
        expect.objectContaining({
          event_type: 'student_update',
        })
      );
    });

    it('logs student deletion', async () => {
      await logStudentDataModification('stu-1', 'delete');

      expect(mockPost).toHaveBeenCalledWith(
        '/security/events',
        expect.objectContaining({
          event_type: 'student_delete',
        })
      );
    });
  });

  // ---------- logStaffRoleChange ----------
  describe('logStaffRoleChange', () => {
    it('logs staff role change', async () => {
      await logStaffRoleChange('staff-1', 'teacher', 'principal', 'school-1');

      expect(mockPost).toHaveBeenCalledWith(
        '/security/events',
        expect.objectContaining({
          event_type: 'staff_role_change',
          description: expect.stringContaining('staff staff-1'),
        })
      );
    });
  });

  // ---------- logPlanChange ----------
  describe('logPlanChange', () => {
    it('logs plan upgrade', async () => {
      await logPlanChange('tenant-1', 'basic', 'premium', 'Growing school');

      expect(mockPost).toHaveBeenCalledWith(
        '/security/events',
        expect.objectContaining({
          event_type: 'plan_change',
          description: expect.stringContaining('subscription'),
        })
      );
    });
  });
});
