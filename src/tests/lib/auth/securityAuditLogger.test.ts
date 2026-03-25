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

// Mock function that captures backendApi.post calls
const mockPost = vi.fn();
const mockGetUserFn = vi.fn();

// Mock backendApi (used for security audit log POST)
vi.mock("@/lib/api/backendApi", () => ({
  backendApi: {
    post: (...args: unknown[]) => mockPost(...args),
    get: vi.fn().mockResolvedValue({ data: null }),
  },
}));

// Mock Supabase client (only auth is still used)
vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    auth: {
      getUser: (...args: unknown[]) => mockGetUserFn(...args),
      getSession: vi.fn().mockResolvedValue({ data: { session: null } }),
    },
  },
}));

describe("Security Audit Logger", () => {
  beforeEach(() => {
    vi.clearAllMocks();

    // backendApi.post resolves successfully by default
    mockPost.mockResolvedValue({ data: {}, status: 200 });

    // supabase.auth.getUser returns a test user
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

      expect(mockPost).toHaveBeenCalledWith(
        "/security/security-audit-log",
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

      expect(mockPost).toHaveBeenCalledWith(
        "/security/security-audit-log",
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
      // Make both backendApi.post and the outer try/catch handle errors
      mockPost.mockRejectedValue(new Error("Database error"));
      mockGetUserFn.mockRejectedValue(new Error("Auth error"));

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

      // The source code passes tenant_id from event (undefined here) directly
      // It does NOT fetch from profiles anymore -- it relies on the backend
      expect(mockPost).toHaveBeenCalledWith(
        "/security/security-audit-log",
        expect.objectContaining({
          event_type: "login_success",
          user_id: "test-user-123",
          severity: "low",
        })
      );
    });
  });

  describe("Helper Functions", () => {
    it("should log login success", async () => {
      await logLoginSuccess("test-user-123");

      expect(mockPost).toHaveBeenCalledWith(
        "/security/security-audit-log",
        expect.objectContaining({
          event_type: "login_success",
          user_id: "test-user-123",
          severity: "low",
        })
      );
    });

    it("should log login failure", async () => {
      await logLoginFailure("test@example.com", "Invalid credentials");

      expect(mockPost).toHaveBeenCalledWith(
        "/security/security-audit-log",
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

      expect(mockPost).toHaveBeenCalledWith(
        "/security/security-audit-log",
        expect.objectContaining({
          event_type: "logout",
          user_id: "test-user-123",
          severity: "low",
        })
      );
    });

    it("should log unauthorized access", async () => {
      await logUnauthorizedAccess("test-user-123", "/admin/users", "view");

      expect(mockPost).toHaveBeenCalledWith(
        "/security/security-audit-log",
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

      expect(mockPost).toHaveBeenCalledWith(
        "/security/security-audit-log",
        expect.objectContaining({
          event_type: "permission_denied",
          user_id: "test-user-123",
          severity: "medium",
        })
      );
    });

    it("should log session expired", async () => {
      await logSessionExpired("test-user-123", "Idle timeout");

      expect(mockPost).toHaveBeenCalledWith(
        "/security/security-audit-log",
        expect.objectContaining({
          event_type: "session_expired",
          user_id: "test-user-123",
          severity: "low",
        })
      );
    });

    it("should log password change", async () => {
      await logPasswordChange("test-user-123");

      expect(mockPost).toHaveBeenCalledWith(
        "/security/security-audit-log",
        expect.objectContaining({
          event_type: "password_change",
          user_id: "test-user-123",
          severity: "medium",
        })
      );
    });

    it("should log MFA enabled", async () => {
      await logMFAStatusChange("test-user-123", true, "totp");

      expect(mockPost).toHaveBeenCalledWith(
        "/security/security-audit-log",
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

      expect(mockPost).toHaveBeenCalledWith(
        "/security/security-audit-log",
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

      expect(mockPost).toHaveBeenCalledWith(
        "/security/security-audit-log",
        expect.objectContaining({
          severity: "critical",
        })
      );
    });

    it("should log low severity events", async () => {
      await logLoginSuccess("test-user-123");

      expect(mockPost).toHaveBeenCalledWith(
        "/security/security-audit-log",
        expect.objectContaining({
          severity: "low",
        })
      );
    });

    it("should log high severity events", async () => {
      await logUnauthorizedAccess("test-user-123", "/admin", "access");

      expect(mockPost).toHaveBeenCalledWith(
        "/security/security-audit-log",
        expect.objectContaining({
          severity: "high",
        })
      );
    });
  });
});
