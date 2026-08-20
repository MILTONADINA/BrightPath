/**
 * System Tests — Complete Workflows (portal layer)
 *
 * WHAT THIS FILE USED TO BE
 * -------------------------
 * Every one of its six tests asserted nothing about product behaviour:
 *
 *  - `requirePermission`, `logAuditEvent` and `checkQuotaAvailable` were all
 *    `vi.mock`ed at the top of the file, and three tests asserted only
 *    `expect(<the mock>).toBeDefined()` — i.e. "vi.fn() is not undefined".
 *  - "should verify quota service is available" called the *mock*, then
 *    asserted the mock had been called with the arguments it had just passed
 *    it. It even passed them in the wrong order (`('students', 'tenant-1')`
 *    against a real signature of `(tenantId, counterKey, increment)`) and
 *    still went green — proof that no product code was on the path.
 *  - The two "workflow" tests built elaborate Supabase query-builder mocks,
 *    wired them into `supabase.from`, then never called them; they ended on
 *    two more `toBeDefined()` assertions.
 *  - "should maintain tenant isolation across operations" compared two string
 *    literals declared eleven lines apart: `'tenant-1' !== 'tenant-2'`.
 *
 * WHAT IT IS NOW
 * --------------
 * The same four workflows, driven through the REAL portal modules that
 * implement them — `lib/mutations/mutationHelpers`, `lib/authorization/
 * checkPermissions`, `lib/entitlements/quotaService`, `lib/audit/auditLogger`.
 * Only the two process boundaries are mocked: the HTTP client
 * (`@/lib/api/backendApi`) and Supabase *auth*. Every assertion is about the
 * request the portal actually emits, or a decision the portal actually makes.
 *
 * The unit-level suites for these modules each mock the other three
 * (see tests/lib/mutations/withAuthAndAudit.test.ts, which stubs
 * `requirePermission` and `logAuditEvent`), so the wiring BETWEEN them —
 * gate → mutate → audit — is only covered here.
 *
 * WHAT A PORTAL TEST CANNOT CLAIM
 * -------------------------------
 * Tenant isolation is enforced on the server, not here:
 * backend/src/security/security-events.controller.ts:53 derives tenant_id and
 * user_id from the JWT and never from the body, and
 * backend/src/entitlements/entitlements-quota.controller.ts:57 scopes the
 * quota read to `req.user.tenant_id`. What the portal owes that design, and
 * what is tested below, is that it never sends a tenant of its own choosing.
 */

import { describe, it, expect, vi, beforeEach } from 'vitest';
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import type { AppRole } from '@/types/roles';

// ---------------------------------------------------------------- boundaries

const mockGet = vi.fn();
const mockPost = vi.fn();
const mockGetUser = vi.fn();

vi.mock('@/lib/api/backendApi', () => ({
  backendApi: {
    get: (...args: unknown[]) => mockGet(...args),
    post: (...args: unknown[]) => mockPost(...args),
  },
}));

vi.mock('@/integrations/supabase/client', () => ({
  supabase: {
    auth: { getUser: (...args: unknown[]) => mockGetUser(...args) },
  },
}));

vi.mock('@/lib/production-logger', () => ({
  prodConsole: { error: vi.fn(), warn: vi.fn(), log: vi.fn(), debug: vi.fn() },
}));

// ------------------------------------------------- real modules under test

import {
  getMutationContext,
  createWithAuthAndAudit,
  updateWithAuthAndAudit,
  deleteWithAuthAndAudit,
  type MutationContext,
} from '@/lib/mutations/mutationHelpers';
import { checkRolePermission } from '@/lib/authorization/checkPermissions';
import {
  checkQuotaAvailable,
  checkAndIncrementQuota,
} from '@/lib/entitlements/quotaService';
import {
  logGradeRelease,
  logGradeVerification,
  logPaymentProcessing,
} from '@/lib/audit/auditLogger';

// ------------------------------------------------------------------ fixtures

const AUTH_USER = 'auth-user-1';
const PROFILE_ID = 'profile-1';
const TENANT = 'tenant-1';

const PROFILE_URL = '/users/me/profile';
const QUOTA_CHECK_URL = '/entitlements/quota/check';
const QUOTA_INCREMENT_URL = '/entitlements/quota/increment';
const PERMISSION_URL = '/auth/permissions/check';
const AUDIT_URL = '/security/events';

/** Bodies POSTed to `url`, in call order. */
function bodiesPostedTo(url: string): Array<Record<string, unknown>> {
  return mockPost.mock.calls
    .filter((call) => call[0] === url)
    .map((call) => (call[1] ?? {}) as Record<string, unknown>);
}

/** Axios config passed with the GET to `url`. */
function configSentTo(url: string): Record<string, unknown> {
  const call = mockGet.mock.calls.find((c) => c[0] === url);
  return (call?.[1] ?? {}) as Record<string, unknown>;
}

/** Order index of the first POST to `url` (-1 when never called). */
function postOrder(url: string): number {
  const index = mockPost.mock.calls.findIndex((call) => call[0] === url);
  return index === -1 ? -1 : mockPost.mock.invocationCallOrder[index];
}

beforeEach(() => {
  vi.clearAllMocks();

  mockGetUser.mockResolvedValue({
    data: { user: { id: AUTH_USER } },
    error: null,
  });

  mockGet.mockImplementation(async (url: string) => {
    if (url === PROFILE_URL) {
      return { data: { tenant_id: TENANT, id: PROFILE_ID } };
    }
    if (url === QUOTA_CHECK_URL) {
      return {
        data: {
          allowed: true,
          unlimited: false,
          limit: 1000,
          current: 12,
          available: 988,
        },
      };
    }
    throw new Error(`unexpected GET ${url}`);
  });

  mockPost.mockImplementation(async (url: string) => {
    if (url === PERMISSION_URL) return { data: { allowed: true } };
    if (url === QUOTA_INCREMENT_URL) return { data: {} };
    if (url === AUDIT_URL) return { data: { id: 'event-1' } };
    throw new Error(`unexpected POST ${url}`);
  });
});

async function context(): Promise<MutationContext> {
  return getMutationContext();
}

describe('System Tests - Complete Workflows', () => {
  // ================================================ student enrolment
  describe('Student Enrollment Workflow', () => {
    it('derives the mutation context from the authenticated profile', async () => {
      const ctx = await context();

      expect(ctx).toEqual({
        userId: AUTH_USER,
        tenantId: TENANT,
        profileId: PROFILE_ID,
      });
      expect(mockGet).toHaveBeenCalledWith(PROFILE_URL);
    });

    it('refuses to start a mutation when the profile carries no tenant', async () => {
      mockGet.mockImplementation(async () => ({ data: { id: PROFILE_ID } }));

      await expect(context()).rejects.toThrow(
        'User profile is not fully loaded',
      );
    });

    it('refuses to start a mutation when nobody is signed in', async () => {
      mockGetUser.mockResolvedValue({ data: { user: null }, error: null });

      await expect(context()).rejects.toThrow('Not authenticated');
      expect(mockGet).not.toHaveBeenCalledWith(PROFILE_URL);
    });

    it('checks the students quota against the entitlements endpoint', async () => {
      const status = await checkQuotaAvailable(TENANT, 'students');

      // Argument order is load-bearing: the deleted version of this test
      // called (counterKey, tenantId) and passed anyway.
      expect(configSentTo(QUOTA_CHECK_URL)).toEqual({
        params: { counterKey: 'students', increment: '1' },
      });
      expect(status.allowed).toBe(true);
      expect(status.available).toBe(988);
    });

    it('enrols a student: quota reserved, permission gate, then audit trail', async () => {
      const ctx = await context();

      const quota = await checkAndIncrementQuota(ctx.tenantId, 'students', 1);
      expect(quota.allowed).toBe(true);
      expect(bodiesPostedTo(QUOTA_INCREMENT_URL)).toEqual([
        { counterKey: 'students', incrementBy: 1 },
      ]);

      const createFn = vi.fn().mockResolvedValue({ id: 'student-1' });
      const created = await createWithAuthAndAudit(
        ctx,
        'student.enrolled',
        'students',
        createFn,
        { entityIdExtractor: (row: { id: string }) => row.id },
      );

      expect(created).toEqual({ id: 'student-1' });
      expect(bodiesPostedTo(PERMISSION_URL)).toEqual([
        {
          userId: AUTH_USER,
          action: 'create',
          entityType: 'students',
          entityId: undefined,
        },
      ]);
      expect(bodiesPostedTo(AUDIT_URL)).toEqual([
        {
          event_type: 'student.enrolled',
          user_id: AUTH_USER,
          ip_address: null,
          severity: 'low',
          description: 'student.enrolled on students student-1',
        },
      ]);

      // The gate must clear BEFORE the row is written, not alongside it.
      expect(createFn.mock.invocationCallOrder[0]).toBeGreaterThan(
        postOrder(PERMISSION_URL),
      );
      expect(postOrder(AUDIT_URL)).toBeGreaterThan(
        createFn.mock.invocationCallOrder[0],
      );
    });

    it('does not enrol when the backend denies permission', async () => {
      const ctx = await context();
      mockPost.mockImplementation(async (url: string) => {
        if (url === PERMISSION_URL) {
          return { data: { allowed: false, reason: 'Teachers cannot enrol' } };
        }
        return { data: {} };
      });

      const createFn = vi.fn();
      await expect(
        createWithAuthAndAudit(ctx, 'student.enrolled', 'students', createFn),
      ).rejects.toThrow('Teachers cannot enrol');

      expect(createFn).not.toHaveBeenCalled();
      expect(bodiesPostedTo(AUDIT_URL)).toHaveLength(0);
    });

    it('fails closed when the permission endpoint itself is unreachable', async () => {
      const ctx = await context();
      mockPost.mockImplementation(async (url: string) => {
        if (url === PERMISSION_URL) throw new Error('Network Error');
        return { data: {} };
      });

      const createFn = vi.fn();
      await expect(
        createWithAuthAndAudit(ctx, 'student.enrolled', 'students', createFn),
      ).rejects.toThrow('Permission check failed');

      expect(createFn).not.toHaveBeenCalled();
    });
  });

  // ==================================================== grade entry
  describe('Grade Entry Workflow', () => {
    it('grants grade entry to teachers and withholds it from everyone else', () => {
      const may = (roles: AppRole[], action: string) =>
        checkRolePermission(roles, action, 'grades');

      expect(may(['teacher'], 'create')).toBe(true);
      expect(may(['teacher'], 'update')).toBe(true);
      expect(may(['parent'], 'create')).toBe(false);
      expect(may(['student'], 'update')).toBe(false);
      // Verifiers verify; they do not author marks.
      expect(may(['hod'], 'verify')).toBe(true);
      expect(may(['hod'], 'create')).toBe(false);
      expect(may(['exam_officer'], 'verify')).toBe(true);
      expect(may(['exam_officer'], 'create')).toBe(false);
      // Release is the principal's call.
      expect(may(['principal'], 'release')).toBe(true);
      expect(may(['teacher'], 'release')).toBe(false);
    });

    it('records an updated mark with its prior value and the entity it gates on', async () => {
      const ctx = await context();
      const getOldValues = vi.fn().mockResolvedValue({ score: 62 });
      const updateFn = vi.fn().mockResolvedValue({ id: 'grade-1', score: 85 });

      const result = await updateWithAuthAndAudit(
        ctx,
        'grade.updated',
        'grades',
        'grade-1',
        updateFn,
        { getOldValues },
      );

      expect(result).toEqual({ id: 'grade-1', score: 85 });
      expect(bodiesPostedTo(PERMISSION_URL)).toEqual([
        {
          userId: AUTH_USER,
          action: 'update',
          entityType: 'grades',
          entityId: 'grade-1',
        },
      ]);
      expect(getOldValues).toHaveBeenCalledTimes(1);
      expect(bodiesPostedTo(AUDIT_URL)[0]).toMatchObject({
        event_type: 'grade.updated',
        description: 'grade.updated on grades grade-1',
      });
    });

    it('writes verification and release to the security events endpoint', async () => {
      await logGradeVerification('assessment-1', 'hod', 'Term 1 Maths');
      await logGradeRelease('assessment-1', 'Term 1 Maths', 'class-9');

      // The route matters: this was POST /security/audit-log until it was
      // found to 404 every write. Pin it.
      expect(bodiesPostedTo(AUDIT_URL)).toEqual([
        {
          event_type: 'grade_verification_hod',
          user_id: AUTH_USER,
          ip_address: null,
          severity: 'low',
          description: 'grade_verification_hod on assessment assessment-1',
        },
        {
          event_type: 'grade_release',
          user_id: AUTH_USER,
          ip_address: null,
          severity: 'low',
          description: 'grade_release on assessment assessment-1',
        },
      ]);
    });
  });

  // ============================================== payment processing
  describe('Payment Processing Workflow', () => {
    it('lets finance take payments and refuses teachers and parents', () => {
      expect(checkRolePermission(['finance'], 'create', 'payments')).toBe(true);
      expect(checkRolePermission(['finance'], 'create', 'invoices')).toBe(true);
      expect(checkRolePermission(['teacher'], 'create', 'payments')).toBe(false);
      expect(checkRolePermission(['parent'], 'create', 'payments')).toBe(false);
      expect(checkRolePermission(['parent'], 'read', 'payments')).toBe(true);
      // Nobody but platform_admin gets a blanket yes.
      expect(checkRolePermission(['platform_admin'], 'delete', 'payments')).toBe(
        true,
      );
      expect(checkRolePermission(['finance'], 'delete', 'payments')).toBe(false);
    });

    it('audits a processed payment against the payment it settled', async () => {
      await logPaymentProcessing('payment-1', 'invoice-1', 500, 'mpesa', 'TX1');

      expect(bodiesPostedTo(AUDIT_URL)).toEqual([
        {
          event_type: 'payment_processed',
          user_id: AUTH_USER,
          ip_address: null,
          severity: 'low',
          description: 'payment_processed on payment payment-1',
        },
      ]);
    });

    it('keeps the money path alive when the audit endpoint is down', async () => {
      const ctx = await context();
      mockPost.mockImplementation(async (url: string) => {
        if (url === PERMISSION_URL) return { data: { allowed: true } };
        if (url === AUDIT_URL) throw new Error('audit sink down');
        return { data: {} };
      });

      // Neither the standalone logger nor the wrapped mutation may throw.
      await expect(
        logPaymentProcessing('payment-2', 'invoice-2', 500, 'mpesa'),
      ).resolves.toBeUndefined();

      const createFn = vi.fn().mockResolvedValue({ id: 'payment-3' });
      await expect(
        createWithAuthAndAudit(ctx, 'payment_processed', 'payments', createFn),
      ).resolves.toEqual({ id: 'payment-3' });
      expect(createFn).toHaveBeenCalledTimes(1);
    });

    it('gates an invoice deletion and captures the row before it goes', async () => {
      const ctx = await context();
      const getEntityForAudit = vi
        .fn()
        .mockResolvedValue({ invoice_number: 'INV-9', balance: 1000 });
      const deleteFn = vi.fn().mockResolvedValue(undefined);

      await deleteWithAuthAndAudit(
        ctx,
        'invoice.deleted',
        'invoices',
        'invoice-1',
        deleteFn,
        { getEntityForAudit },
      );

      expect(bodiesPostedTo(PERMISSION_URL)).toEqual([
        {
          userId: AUTH_USER,
          action: 'delete',
          entityType: 'invoices',
          entityId: 'invoice-1',
        },
      ]);
      expect(getEntityForAudit.mock.invocationCallOrder[0]).toBeLessThan(
        deleteFn.mock.invocationCallOrder[0],
      );
      expect(bodiesPostedTo(AUDIT_URL)[0]).toMatchObject({
        event_type: 'invoice.deleted',
        description: 'invoice.deleted on invoices invoice-1',
      });
    });

    it('does not delete an invoice when permission is denied', async () => {
      const ctx = await context();
      mockPost.mockImplementation(async (url: string) => {
        if (url === PERMISSION_URL) {
          return { data: { allowed: false, reason: 'Read-only role' } };
        }
        return { data: {} };
      });

      const deleteFn = vi.fn();
      await expect(
        deleteWithAuthAndAudit(
          ctx,
          'invoice.deleted',
          'invoices',
          'invoice-1',
          deleteFn,
        ),
      ).rejects.toThrow('Read-only role');

      expect(deleteFn).not.toHaveBeenCalled();
      expect(bodiesPostedTo(AUDIT_URL)).toHaveLength(0);
    });
  });

  // ========================================== multi-tenant isolation
  describe('Multi-Tenant Isolation Workflow', () => {
    it('never sends a client-chosen tenant on an audit write', async () => {
      // A caller holding a forged context still cannot colour the request:
      // the body is the LogSecurityEventDto whitelist and nothing else.
      // backend/src/app-setup.ts:133 runs forbidNonWhitelisted, so an extra
      // tenant_id key would 400 the write rather than redirect it.
      const forged: MutationContext = {
        userId: AUTH_USER,
        tenantId: 'tenant-somebody-elses',
      };

      await createWithAuthAndAudit(
        forged,
        'student.enrolled',
        'students',
        vi.fn().mockResolvedValue({ id: 'student-9' }),
      );

      const [body] = bodiesPostedTo(AUDIT_URL);
      expect(Object.keys(body).sort()).toEqual([
        'description',
        'event_type',
        'ip_address',
        'severity',
        'user_id',
      ]);
      expect(body).not.toHaveProperty('tenant_id');
    });

    it('never sends a client-chosen tenant on a quota read', async () => {
      await checkQuotaAvailable('tenant-somebody-elses', 'students', 5);

      // Only the counter and the size of the reservation travel; the tenant
      // is resolved from the JWT server-side.
      expect(configSentTo(QUOTA_CHECK_URL)).toEqual({
        params: { counterKey: 'students', increment: '5' },
      });
    });

    it('never sends a client-chosen tenant on a permission check', async () => {
      const forged: MutationContext = {
        userId: AUTH_USER,
        tenantId: 'tenant-somebody-elses',
      };

      await createWithAuthAndAudit(
        forged,
        'student.enrolled',
        'students',
        vi.fn().mockResolvedValue({ id: 'student-9' }),
      );

      const [body] = bodiesPostedTo(PERMISSION_URL);
      expect(Object.keys(body).sort()).toEqual([
        'action',
        'entityId',
        'entityType',
        'userId',
      ]);
      expect(body).not.toHaveProperty('tenantId');
    });

    it('routes every workflow module through the API, never the database', () => {
      // Tenant scoping lives behind the NestJS guards. A module on this path
      // that reached Postgres through the Supabase client would carry only
      // the caller's JWT and skip them entirely (CLAUDE.md rule 3).
      const portalSrc = existsSync(path.resolve(process.cwd(), 'src'))
        ? path.resolve(process.cwd(), 'src')
        : path.resolve(process.cwd(), 'apps/portal/src');

      const modules = [
        'lib/mutations/mutationHelpers.ts',
        'lib/authorization/checkPermissions.ts',
        'lib/entitlements/quotaService.ts',
        'lib/audit/auditLogger.ts',
      ];

      const offenders = modules.filter((rel) => {
        const source = readFileSync(path.join(portalSrc, rel), 'utf8');
        return /supabase\s*\.\s*from\s*\(/.test(source);
      });

      expect(offenders).toEqual([]);
    });
  });
});
