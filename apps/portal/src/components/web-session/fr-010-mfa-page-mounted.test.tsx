/**
 * Feature 42 FR-010 / FR-001 / Screen Requirements "MFA": the MFA ceremony
 * screens are mounted. /auth/mfa is a public route whose page renders
 * MfaCeremonyPanel (enrolment) in BFF mode; Security > MFA renders the panel
 * in replace mode in BFF mode; the sign-in page moves to /auth/mfa when the
 * live read says MFA is required. The removed `legacy` browser-provider mode is
 * tested as `unavailable` (ADR-005 step 6): the screens stay mounted and the
 * redirect is BFF-only.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import type { ReactNode } from "react";

vi.mock("@/hooks/useMFASettings", () => ({
  useMFASettings: () => ({ isLoading: true, settings: null }),
}));

import MfaCeremonyPage from "@/pages/auth/MfaCeremonyPage";
import MFASettingsPage from "@/pages/security/MFASettingsPage";
import { useMfaCeremonyRedirect } from "@/pages/auth/mfa-ceremony-redirect.helper";
import { getPublicRoutes } from "@/routes/public.routes";
import { clearMfaRequired, markMfaRequired } from "@/lib/web-session/mfa-requirement";
import { getPortalSessionMode } from "@/lib/web-session/session-mode";

const Pass = ({ children }: { children: ReactNode }) => <>{children}</>;

function RedirectProbe() {
  useMfaCeremonyRedirect(getPortalSessionMode());
  return <p>sign-in page</p>;
}

function at(path: string, element: ReactNode) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route path={path} element={element} />
        <Route path="/auth/mfa" element={<p>mfa route</p>} />
      </Routes>
    </MemoryRouter>,
  );
}

describe("FR-010 MFA ceremony page and settings are mounted in BFF mode only", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    clearMfaRequired();
  });

  it("registers the public /auth/mfa route", () => {
    const routes = getPublicRoutes({ publicLayout: Pass, protectedLayout: Pass });
    expect(routes.some((r) => r.path === "/auth/mfa")).toBe(true);
  });

  describe("BFF mode", () => {
    beforeEach(() => vi.stubEnv("VITE_PORTAL_SESSION_MODE", "bff"));

    it("/auth/mfa renders the enrolment panel with no SMS or email fallback", async () => {
      // INV-SEC-075: the page first lists the session's own factors; with none it enrols.
      vi.stubGlobal("fetch", vi.fn(async () => new Response(JSON.stringify({ success: true, data: [] }), {
        status: 200, headers: { "Content-Type": "application/json" },
      })));
      at("/auth/mfa-page", <MfaCeremonyPage />);
      expect(screen.getByRole("heading", { name: /two-step sign-in/i })).toBeInTheDocument();
      expect(await screen.findByRole("button", { name: /add authenticator/i })).toBeInTheDocument();
      expect(screen.getByText(/there is no text-message or email code/i)).toBeInTheDocument();
      expect(screen.queryByRole('button', { name: /text message|sms|email code/i })).toBeNull();
    });

    it("Security > MFA renders the panel in replace mode", () => {
      at("/security/mfa", <MFASettingsPage />);
      expect(screen.getByRole("button", { name: /start replacement/i })).toBeInTheDocument();
    });

    it("the sign-in page moves to /auth/mfa when MFA is required", async () => {
      markMfaRequired();
      at("/auth", <RedirectProbe />);
      expect(await screen.findByText("mfa route")).toBeInTheDocument();
    });
  });

  describe("unavailable mode (the removed legacy mode)", () => {
    // The transitional `legacy` browser-provider mode is gone (ADR-005 step 6,
    // FR-002): every build is BFF-only, and `off` resolves to `unavailable`.
    // The screens stay mounted and reachable; auth is shown as unavailable, and
    // the MFA ceremony redirect is BFF-only (FR-001/FR-010).
    beforeEach(() => vi.stubEnv("VITE_PORTAL_SESSION_MODE", "off"));

    it("the MFA ceremony page renders nothing when auth is unavailable", () => {
      // Auth is unavailable in this mode, so the two-step ceremony is never shown.
      const { container } = at("/auth/mfa-page", <MfaCeremonyPage />);
      expect(container.innerHTML).toBe("");
    });

    it("Security > MFA keeps the BFF ceremony panel unmounted", () => {
      // The retired provider ceremony is the only non-BFF screen; the BFF
      // MFA settings panel (and its replacement ceremony) is BFF-only.
      at("/security/mfa", <MFASettingsPage />);
      expect(screen.queryByRole("button", { name: /start replacement/i })).toBeNull();
    });

    it("the sign-in page never redirects to /auth/mfa", () => {
      markMfaRequired();
      at("/auth", <RedirectProbe />);
      expect(screen.getByText("sign-in page")).toBeInTheDocument();
      expect(screen.queryByText("mfa route")).toBeNull();
    });
  });
});
