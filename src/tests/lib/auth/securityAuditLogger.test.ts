/**
 * Security Audit Logger Tests
 */

import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import {
  logSecurityEvent,
  logLoginSuccess,
  logLoginFailure,
  logLogout,
  logUnauthorizedAccess,
  logPermissionDenied,
  logSessionExpired,
  logPasswordChange,
  logMFAStatusChange,
} from "@/lib/auth/securityAuditLogger";

// Mock functions that will be used across tests
const mockInsertFn = vi.fn();
const mockGetUserFn = vi.fn();

// Mock Supabase client - use function wrappers to avoid TDZ
vi.mock("@/integrations/supabase/client", () => {
  return {
    supabase: {
      from: (table: string) => {
        if (table === "security_audit_log") {
          return {
            insert: vi.fn().mockImplementation((data) => {
              // Call the mock function with the data
              mockInsertFn(data);
              // Return a thenable promise
              return Promise.resolve({ data: null, error: null });
            }),
          };
        }
        if (table === "profiles") {
          return {
            select: () => ({
              eq: () => ({
                maybeSingle: vi.fn().mockResolvedValue({
                  data: { tenant_id: "test-tenant-123" },
                  error: null,
                }),
              }),
            }),
          };
        }
        return { insert: vi.fn(), select: vi.fn(), eq: vi.fn() };
      },
      auth: {
        getUser: (...args: unknown[]) => mockGetUserFn(...args),
      },
    },
  };
});

describe("Security Audit Logger", () => {
  beforeEach(() => {
    vi.clearAllMocks();

    // Reset mock functions
    mockInsertFn.mockResolvedValue({ data: {}, error: null });
    mockGetUserFn.mockResolvedValue({
      data: { user: { id: "test-user-123" } },
      error: null,
    });
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  describe("logSecurityEvent", () => {
    it("should log a security event", async () => {
      await logSecurityEvent({
        event_type: "login_success",
        user_id: "test-user-123",
        severity: "low",
        description: "Test event",
      });

      expect(mockInsertFn).toHaveBeenCalledWith(
        expect.objectContaining({
          event_type: "login_success",
          user_id: "test-user-123",
          severity: "low",
          description: "Test event",
        })
      );
    });

    it("should include metadata in event", async () => {
      await logSecurityEvent({
        event_type: "unauthorized_access_attempt",
        user_id: "test-user-123",
        severity: "high",
        metadata: {
          resource: "/admin/users",
          action: "view",
        },
      });

      expect(mockInsertFn).toHaveBeenCalledWith(
        expect.objectContaining({
          metadata: expect.objectContaining({
            resource: "/admin/users",
            action: "view",
            timestamp: expect.any(String),
          }),
        })
      );
    });

    it("should handle logging errors gracefully", async () => {
      mockInsertFn.mockRejectedValue(new Error("Database error"));

      // Should not throw
      await expect(
        logSecurityEvent({
          event_type: "login_failure",
          severity: "medium",
        })
      ).resolves.not.toThrow();
    });

    it("should fetch tenant_id from profile if not provided", async () => {
      await logSecurityEvent({
        event_type: "login_success",
        user_id: "test-user-123",
        severity: "low",
      });

      // Verify the event was logged (tenant_id fetched internally)
      expect(mockInsertFn).toHaveBeenCalledWith(
        expect.objectContaining({
          event_type: "login_success",
          user_id: "test-user-123",
          tenant_id: "test-tenant-123",
          severity: "low",
        })
      );
    });
  });

  describe("Helper Functions", () => {
    it("should log login success", async () => {
      await logLoginSuccess("test-user-123");

      expect(mockInsertFn).toHaveBeenCalledWith(
        expect.objectContaining({
          event_type: "login_success",
          user_id: "test-user-123",
          severity: "low",
        })
      );
    });

    it("should log login failure", async () => {
      await logLoginFailure("test@example.com", "Invalid credentials");

      expect(mockInsertFn).toHaveBeenCalledWith(
        expect.objectContaining({
          event_type: "login_failure",
          severity: "medium",
          metadata: expect.objectContaining({
            identifier: "test@example.com",
            reason: "Invalid credentials",
          }),
        })
      );
    });

    it("should log logout", async () => {
      await logLogout("test-user-123", "User initiated");

      expect(mockInsertFn).toHaveBeenCalledWith(
        expect.objectContaining({
          event_type: "logout",
          user_id: "test-user-123",
          severity: "low",
        })
      );
    });

    it("should log unauthorized access", async () => {
      await logUnauthorizedAccess("test-user-123", "/admin/users", "view");

      expect(mockInsertFn).toHaveBeenCalledWith(
        expect.objectContaining({
          event_type: "unauthorized_access_attempt",
          user_id: "test-user-123",
          severity: "high",
          metadata: expect.objectContaining({
            resource: "/admin/users",
            action: "view",
          }),
        })
      );
    });

    it("should log permission denied", async () => {
      await logPermissionDenied("test-user-123", "delete_user", "/admin/users/123");

      expect(mockInsertFn).toHaveBeenCalledWith(
        expect.objectContaining({
          event_type: "permission_denied",
          user_id: "test-user-123",
          severity: "medium",
        })
      );
    });

    it("should log session expired", async () => {
      await logSessionExpired("test-user-123", "Idle timeout");

      expect(mockInsertFn).toHaveBeenCalledWith(
        expect.objectContaining({
          event_type: "session_expired",
          user_id: "test-user-123",
          severity: "low",
        })
      );
    });

    it("should log password change", async () => {
      await logPasswordChange("test-user-123");

      expect(mockInsertFn).toHaveBeenCalledWith(
        expect.objectContaining({
          event_type: "password_change",
          user_id: "test-user-123",
          severity: "medium",
        })
      );
    });

    it("should log MFA enabled", async () => {
      await logMFAStatusChange("test-user-123", true, "totp");

      expect(mockInsertFn).toHaveBeenCalledWith(
        expect.objectContaining({
          event_type: "mfa_enabled",
          user_id: "test-user-123",
          severity: "medium",
          metadata: expect.objectContaining({
            method: "totp",
          }),
        })
      );
    });

    it("should log MFA disabled", async () => {
      await logMFAStatusChange("test-user-123", false, "totp");

      expect(mockInsertFn).toHaveBeenCalledWith(
        expect.objectContaining({
          event_type: "mfa_disabled",
          user_id: "test-user-123",
          severity: "medium",
        })
      );
    });
  });

  describe("Severity Levels", () => {
    it("should log critical events with appropriate severity", async () => {
      await logSecurityEvent({
        event_type: "account_locked",
        user_id: "test-user-123",
        severity: "critical",
        description: "Multiple failed login attempts",
      });

      expect(mockInsertFn).toHaveBeenCalledWith(
        expect.objectContaining({
          severity: "critical",
        })
      );
    });

    it("should log low severity events", async () => {
      await logLoginSuccess("test-user-123");

      expect(mockInsertFn).toHaveBeenCalledWith(
        expect.objectContaining({
          severity: "low",
        })
      );
    });

    it("should log high severity events", async () => {
      await logUnauthorizedAccess("test-user-123", "/admin", "access");

      expect(mockInsertFn).toHaveBeenCalledWith(
        expect.objectContaining({
          severity: "high",
        })
      );
    });
  });
});

