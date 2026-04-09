/**
 * Tests for audit/auditLogger.ts
 *
 * Tests logAuditEvent, logGradeRelease, logGradeVerification,
 * logPaymentProcessing, logStudentDataModification, logStaffRoleChange, logPlanChange
 */

import { describe, it, expect, vi, beforeEach } from 'vitest';

const mockPost = vi.fn().mockResolvedValue({ data: {} });

vi.mock('@/lib/api/backendApi', () => ({
  backendApi: {
    post: (...args: unknown[]) => mockPost(...args),
  },
}));

vi.mock('@/integrations/supabase/client', () => ({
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

describe('auditLogger', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockPost.mockResolvedValue({ data: {} });
  });

  // ---------- logAuditEvent ----------
  describe('logAuditEvent', () => {
    it('posts audit event to backend API', async () => {
      await logAuditEvent({
        action: 'test_action',
        entity_type: 'test',
        entity_id: 'test-1',
        user_id: 'user-1',
        tenant_id: 'tenant-1',
      });

      expect(mockPost).toHaveBeenCalledWith(
        '/security/audit-log',
        expect.objectContaining({
          action: 'test_action',
          resource_type: 'test',
          resource_id: 'test-1',
          user_id: 'user-1',
          tenant_id: 'tenant-1',
          status: 'success',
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
        '/security/audit-log',
        expect.objectContaining({
          resource_type: 'widget',
          resource_id: 'w-1',
          user_id: 'u-1',
          tenant_id: 't-1',
        })
      );
    });

    it('falls back to auth user id when user_id not provided', async () => {
      await logAuditEvent({
        action: 'test_action',
      });

      expect(mockPost).toHaveBeenCalledWith(
        '/security/audit-log',
        expect.objectContaining({
          user_id: 'auth-user-1',
        })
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
        '/security/audit-log',
        expect.objectContaining({
          resource_type: 'unknown',
        })
      );
    });
  });

  // ---------- logGradeRelease ----------
  describe('logGradeRelease', () => {
    it('logs grade release with assessment details', async () => {
      await logGradeRelease('assess-1', 'Midterm Exam', 'class-1');

      expect(mockPost).toHaveBeenCalledWith(
        '/security/audit-log',
        expect.objectContaining({
          action: 'grade_release',
          resource_type: 'assessment',
          resource_id: 'assess-1',
        })
      );
    });
  });

  // ---------- logGradeVerification ----------
  describe('logGradeVerification', () => {
    it('logs HOD verification', async () => {
      await logGradeVerification('assess-1', 'hod', 'Final Exam');

      expect(mockPost).toHaveBeenCalledWith(
        '/security/audit-log',
        expect.objectContaining({
          action: 'grade_verification_hod',
          resource_type: 'assessment',
          resource_id: 'assess-1',
        })
      );
    });

    it('logs exam officer verification', async () => {
      await logGradeVerification('assess-2', 'exam_officer', 'Quiz 1');

      expect(mockPost).toHaveBeenCalledWith(
        '/security/audit-log',
        expect.objectContaining({
          action: 'grade_verification_exam_officer',
        })
      );
    });
  });

  // ---------- logPaymentProcessing ----------
  describe('logPaymentProcessing', () => {
    it('logs payment with all details', async () => {
      await logPaymentProcessing('pay-1', 'inv-1', 50000, 'mpesa', 'tx-123');

      expect(mockPost).toHaveBeenCalledWith(
        '/security/audit-log',
        expect.objectContaining({
          action: 'payment_processed',
          resource_type: 'payment',
          resource_id: 'pay-1',
        })
      );
    });
  });

  // ---------- logStudentDataModification ----------
  describe('logStudentDataModification', () => {
    it('logs student creation', async () => {
      await logStudentDataModification('stu-1', 'create', undefined, { name: 'New Student' });

      expect(mockPost).toHaveBeenCalledWith(
        '/security/audit-log',
        expect.objectContaining({
          action: 'student_create',
          resource_type: 'student',
          resource_id: 'stu-1',
        })
      );
    });

    it('logs student update with old/new values', async () => {
      await logStudentDataModification('stu-1', 'update', { name: 'Old' }, { name: 'New' });

      expect(mockPost).toHaveBeenCalledWith(
        '/security/audit-log',
        expect.objectContaining({
          action: 'student_update',
        })
      );
    });

    it('logs student deletion', async () => {
      await logStudentDataModification('stu-1', 'delete');

      expect(mockPost).toHaveBeenCalledWith(
        '/security/audit-log',
        expect.objectContaining({
          action: 'student_delete',
        })
      );
    });
  });

  // ---------- logStaffRoleChange ----------
  describe('logStaffRoleChange', () => {
    it('logs staff role change', async () => {
      await logStaffRoleChange('staff-1', 'teacher', 'principal', 'school-1');

      expect(mockPost).toHaveBeenCalledWith(
        '/security/audit-log',
        expect.objectContaining({
          action: 'staff_role_change',
          resource_type: 'staff',
          resource_id: 'staff-1',
        })
      );
    });
  });

  // ---------- logPlanChange ----------
  describe('logPlanChange', () => {
    it('logs plan upgrade', async () => {
      await logPlanChange('tenant-1', 'basic', 'premium', 'Growing school');

      expect(mockPost).toHaveBeenCalledWith(
        '/security/audit-log',
        expect.objectContaining({
          action: 'plan_change',
          resource_type: 'subscription',
          tenant_id: 'tenant-1',
        })
      );
    });
  });
});
