/**
 * Feature 42 US-42.4 / FR-009 / FR-010: the step-up dialog is mounted for
 * real portal calls. In BFF mode a response with code AUTH.ELEVATION.REQUIRED
 * opens StepUpDialog for the call's purpose; the call is retried once, only
 * after the server granted elevation for that SAME purpose. Responses are told
 * apart by code, never by HTTP status. Legacy mode renders nothing extra and
 * never steps up.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

const mocks = vi.hoisted(() => ({
  elevate: vi.fn(),
  patch: vi.fn(),
  post: vi.fn(),
  del: vi.fn(),
}));

vi.mock("@/lib/web-session/bff-elevation", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/web-session/bff-elevation")>()),
  elevateBffSession: mocks.elevate,
}));
vi.mock("@/lib/api/backend-api-client", () => ({
  backendApi: { patch: mocks.patch, post: mocks.post, delete: mocks.del, get: vi.fn() },
}));
vi.mock("@/lib/api/backendApi", () => ({
  backendApi: { patch: mocks.patch, post: mocks.post, delete: mocks.del, get: vi.fn() },
}));

import { StepUpProvider } from "./useStepUp";
import { registerStepUpHandler, withStepUp } from "@/lib/web-session/step-up-broker";
import { suspendTenant } from "@/lib/api/platform/directory-and-reports";
import { updateRoleContext } from "@/lib/roleContext";

const FACTOR = { ref: "1b2c3d4e-5f60-4a7b-8c9d-0e1f2a3b4c5d", label: "Phone" };
const elevationRequired = (status = 403) => ({
  response: { status, data: { success: false, error: { code: "AUTH.ELEVATION.REQUIRED", message: "x" } } },
});
const otherForbidden = { response: { status: 403, data: { error: { code: "MFA_REQUIRED" } } } };

async function confirmStepUp() {
  const user = userEvent.setup();
  const password = document.querySelector<HTMLInputElement>("#step-up-password");
  const code = document.querySelector<HTMLInputElement>("#step-up-code");
  if (!password || !code) throw new Error("step-up fields not mounted");
  await user.type(password, "correct horse battery");
  await user.type(code, "123456");
  await user.click(screen.getByRole("button", { name: /confirm/i }));
}

describe("US-42.4 step-up is mounted for role-grant and tenant-lifecycle calls", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.clearAllMocks();
  });

  describe("BFF mode", () => {
    beforeEach(() => vi.stubEnv("VITE_PORTAL_SESSION_MODE", "bff"));

    it("opens the dialog for the purpose and retries once after the server grants that purpose", async () => {
      mocks.elevate.mockResolvedValue({ kind: "elevated", purpose: "ROLE_GRANT", expiresAt: new Date().toISOString() });
      const run = vi.fn().mockRejectedValueOnce(elevationRequired()).mockResolvedValueOnce("done");
      render(<StepUpProvider factors={[FACTOR]}><p>app</p></StepUpProvider>);
      let result: Promise<string> | undefined;
      act(() => { result = withStepUp("ROLE_GRANT", run); });
      expect(await screen.findByText(/Change a person's role or access/)).toBeInTheDocument();
      expect(run).toHaveBeenCalledTimes(1);
      await confirmStepUp();
      await expect(result).resolves.toBe("done");
      expect(run).toHaveBeenCalledTimes(2);
      expect(mocks.elevate).toHaveBeenCalledWith(expect.objectContaining({ purpose: "ROLE_GRANT", factorRef: FACTOR.ref }));
    });

    it("does not retry when the grant names another purpose; cancel keeps the original error", async () => {
      mocks.elevate.mockResolvedValue({ kind: "elevated", purpose: "FACTOR_CHANGE", expiresAt: new Date().toISOString() });
      const original = elevationRequired();
      const run = vi.fn().mockRejectedValue(original);
      render(<StepUpProvider factors={[FACTOR]}><p>app</p></StepUpProvider>);
      let result: Promise<unknown> | undefined;
      act(() => {
        result = withStepUp("TENANT_LIFECYCLE", run);
        void result.catch(() => undefined);
      });
      await screen.findByText(/Change the school account status/);
      await confirmStepUp();
      expect(run).toHaveBeenCalledTimes(1);
      await userEvent.setup().click(screen.getByRole("button", { name: /cancel/i }));
      await expect(result).rejects.toBe(original);
      expect(run).toHaveBeenCalledTimes(1);
    });

    it("matches by code, not status: another 403 never steps up; the code on any status does", async () => {
      render(<StepUpProvider factors={[FACTOR]}><p>app</p></StepUpProvider>);
      await expect(withStepUp("ROLE_GRANT", () => Promise.reject(otherForbidden))).rejects.toBe(otherForbidden);
      expect(screen.queryByRole("dialog")).toBeNull();
      act(() => { void withStepUp("ROLE_GRANT", () => Promise.reject(elevationRequired(400))).catch(() => undefined); });
      expect(await screen.findByRole("dialog")).toBeInTheDocument();
    });

    it("with no known factor the dialog offers no fallback and cannot submit", async () => {
      render(<StepUpProvider><p>app</p></StepUpProvider>);
      act(() => { void withStepUp("ROLE_GRANT", () => Promise.reject(elevationRequired())).catch(() => undefined); });
      await screen.findByRole("dialog");
      expect(screen.getByRole("button", { name: /confirm/i })).toBeDisabled();
      expect(screen.getByText(/no text-message or email code/i)).toBeInTheDocument();
      expect(screen.queryByRole('button', { name: /sms|email code/i })).toBeNull();
    });

    it("tenant status change and role-context update go through withStepUp", async () => {
      const unregister = registerStepUpHandler(async () => true);
      mocks.patch.mockRejectedValueOnce(elevationRequired()).mockResolvedValueOnce({ data: {} });
      await suspendTenant("t-1");
      expect(mocks.patch).toHaveBeenCalledTimes(2);
      mocks.patch.mockReset();
      mocks.patch.mockRejectedValueOnce(elevationRequired()).mockResolvedValueOnce({ data: {} });
      await expect(updateRoleContext("rc-1", { role: "teacher" } as never)).resolves.toEqual({ success: true });
      expect(mocks.patch).toHaveBeenCalledTimes(2);
      unregister();
    });

    it("a handler that is not granted leaves the call failed and unretried", async () => {
      const unregister = registerStepUpHandler(async () => false);
      mocks.patch.mockRejectedValue(elevationRequired());
      await expect(suspendTenant("t-1")).rejects.toBeDefined();
      expect(mocks.patch).toHaveBeenCalledTimes(1);
      unregister();
    });
  });

  describe("unavailable mode", () => {
    beforeEach(() => vi.stubEnv("VITE_PORTAL_SESSION_MODE", "off"));

    it("renders nothing beyond the children and never steps up", async () => {
      const { container } = render(<StepUpProvider factors={[FACTOR]}><p>app</p></StepUpProvider>);
      expect(container.innerHTML).toBe("<p>app</p>");
      const unregister = registerStepUpHandler(async () => true);
      const err = elevationRequired();
      const run = vi.fn().mockRejectedValue(err);
      await expect(withStepUp("ROLE_GRANT", run)).rejects.toBe(err);
      expect(run).toHaveBeenCalledTimes(1);
      await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
      unregister();
    });
  });
});
