/**
 * Sign-in typed before the session check settles (UX_SPEC: low-end Android,
 * adverse network; FR-009 keeps entered values). The real AuthProvider, BFF
 * session client and /auth page run against a stubbed same-origin fetch:
 * status is held pending while the user types, resolves signed-out (401),
 * and a later business-read status probe (backendApi.getCsrfToken, e.g. the
 * /organization/config/detailed read) also answers 401. The login POST must
 * carry exactly what was typed.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { AuthProvider } from "@/contexts/AuthContext";
import Auth from "@/pages/Auth";
import { __resetWebSessionForTests, webSessionStatus } from "@/lib/api/auth/web-session";

vi.mock("@/lib/config", () => ({ getConfig: () => ({ api: { timeout: 1000 } }) }));
vi.mock("@/lib/web-session/local-private-state", () => ({
  purgeLocalPrivateState: async () => undefined,
  purgeLegacyProviderSession: () => undefined,
}));
vi.mock("@/hooks/useToast", () => ({ useToast: () => ({ toast: vi.fn() }) }));
vi.mock("@/lib/production-logger", () => ({
  prodConsole: { log: vi.fn(), warn: vi.fn(), error: vi.fn(), debug: vi.fn(), info: vi.fn() },
}));

const json = (data: unknown, status = 200) =>
  new Response(JSON.stringify(status < 300 ? { success: true, data } : { success: false, error: data }), {
    status,
    headers: { "Content-Type": "application/json" },
  });

let releaseStatus: (() => void) | null;
let loginBodies: Array<Record<string, unknown>>;

beforeEach(() => {
  __resetWebSessionForTests();
  localStorage.clear();
  sessionStorage.clear();
  loginBodies = [];
  releaseStatus = null;
  let statusCalls = 0;
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: string, init: RequestInit) => {
      if (url.endsWith("/web-session/status")) {
        statusCalls += 1;
        // The first (initial) status check is held until the test releases it.
        if (statusCalls === 1) await new Promise<void>((resolve) => { releaseStatus = resolve; });
        return json({ code: "SESSION_ENDED" }, 401);
      }
      if (url.endsWith("/web-session/login")) {
        loginBodies.push(JSON.parse(String(init.body)) as Record<string, unknown>);
        return json({ code: "INVALID" }, 401);
      }
      return json({ code: "NOT_FOUND" }, 404);
    }),
  );
});

afterEach(() => {
  vi.unstubAllGlobals();
  __resetWebSessionForTests();
});

describe("/auth sign-in while the session status is pending", () => {
  it("keeps the typed email and password and submits them after status resolves signed-out", async () => {
    const user = userEvent.setup();
    const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(
      <QueryClientProvider client={queryClient}>
        <MemoryRouter initialEntries={["/auth"]}>
          <AuthProvider>
            <Routes>
              <Route path="/auth" element={<Auth />} />
            </Routes>
          </AuthProvider>
        </MemoryRouter>
      </QueryClientProvider>,
    );

    await waitFor(() => expect(releaseStatus).not.toBeNull());
    await user.type(screen.getByLabelText(/^email/i), "teacher@school.test");
    await user.type(screen.getByLabelText(/^password/i), "typed-before-status");

    // Status resolves signed-out, then a business read probes status again.
    await act(async () => {
      releaseStatus?.();
      await webSessionStatus();
      await webSessionStatus();
    });

    expect(screen.getByLabelText(/^email/i)).toHaveValue("teacher@school.test");
    await user.click(screen.getByRole("button", { name: /^sign in$/i }));

    await waitFor(() => expect(loginBodies).toHaveLength(1));
    expect(loginBodies[0]).toMatchObject({ email: "teacher@school.test", password: "typed-before-status" });
  });
});
