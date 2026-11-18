/**
 * Feature 89 portal route mount: the draft/publication authoring page
 * (FR-003, FR-004, FR-006, FR-007, FR-008, FR-009, FR-011, FR-012,
 * US-89.2, US-89.3, US-89.4, US-89.5, US-89.7) is reachable at
 * /scheduling/timetable-authoring, and a release-admission refusal renders a
 * neutral "not available in this release" state discriminated by code only.
 *
 * The route is a presentation control: the backend capability guard and
 * ReleaseAdmissionGuard stay authoritative, and there is no client flag
 * (spec Rollout: "no client flag").
 */
import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";

vi.mock("@/utils/lazyWithRetry", () => ({
  lazyWithRetry: (factory: () => Promise<unknown>, name: string) => {
    const Lazy = () => null;
    return Object.assign(Lazy, { lazyName: name, lazyFactory: factory });
  },
}));

vi.mock("@/routes/route-helpers", () => ({
  rbacRoute: (path: string, Component: unknown) => ({ path, Component }),
  createRBACRoute: (path: string) => ({ rbacPath: path }),
  RoleBasedLayout: () => null,
}));

vi.mock("@/pages/Timetable", () => ({ default: "TIMETABLE_AUTHORING_PAGE" }));
vi.mock("@/lib/api/backendApi", () => ({ backendApi: { get: vi.fn(), post: vi.fn(), put: vi.fn() } }));
vi.mock("@/contexts/AuthContext", () => ({ useAuth: () => ({ profile: { id: "u1", tenant_id: "t1" } }) }));

import { sharedRoutes } from "@/routes/shared.routes";
import { capabilityOwnersForRoute } from "@/hooks/useCapabilities/capability-route-policy";
import { classifyTimetableFailure } from "@/hooks/useTimetablePublication";
import { TimetableDraftApiError } from "@/hooks/useTimetableDraft/errors";
import { FailureAlert } from "@/components/timetable-publication/FailureAlert";
import { DraftFailureAlert } from "@/components/timetable-draft/DraftStatusAlerts";

const PATH = "/scheduling/timetable-authoring";

type MockRoute = { path?: string; Component?: { lazyName?: string; lazyFactory?: () => Promise<{ default: unknown }> } };

function httpError(status: number, code?: string) {
  return Object.assign(new Error(`HTTP ${status}`), {
    isAxiosError: true,
    response: { status, data: { success: false, data: null, error: code ? { code, message: code } : { message: "x" } } },
  });
}

describe("timetable authoring route mount", () => {
  it("mounts the authoring page at /scheduling/timetable-authoring next to the viewer", async () => {
    const routes = sharedRoutes as unknown as MockRoute[];
    const authoring = routes.find((r) => r.path === PATH);
    expect(authoring).toBeDefined();
    expect(authoring?.Component?.lazyName).toBe("TimetableAuthoring");
    const mod = await authoring!.Component!.lazyFactory!();
    expect(mod.default).toBe("TIMETABLE_AUTHORING_PAGE");
    // The existing read-only viewer route is unchanged.
    expect(routes.find((r) => r.path === "/scheduling/timetable")?.Component?.lazyName).toBe("TimetableViewer");
  });

  it("is registered unconditionally (no client flag) and only once", () => {
    const routes = sharedRoutes as unknown as MockRoute[];
    expect(routes.filter((r) => r.path === PATH)).toHaveLength(1);
  });

  it("is owned by the same scheduling roles as the neighbouring /scheduling routes, never by students or guardians", () => {
    const owners = capabilityOwnersForRoute(PATH);
    expect(owners).toEqual(expect.arrayContaining(capabilityOwnersForRoute("/scheduling")));
    expect(owners).not.toContain("student");
    expect(owners).not.toContain("parent");
    expect(owners).not.toContain("guardian");
  });
});

describe("publication tab: release-admission refusal is a neutral state", () => {
  it.each([
    [404, "RELEASE.OPERATION.DISABLED"],
    [503, "RELEASE.AUTHORITY.UNAVAILABLE"],
    [503, "RELEASE_AUTHORITY_UNAVAILABLE"],
  ])("%i %s renders 'Not available in this release' with no retry", (status, code) => {
    const failure = classifyTimetableFailure(httpError(status, code));
    render(<FailureAlert failure={failure} onRetrySame={vi.fn()} />);
    expect(screen.getByTestId("timetable-release-unavailable")).toHaveTextContent("Not available in this release");
    expect(screen.getByRole("status")).toBeInTheDocument();
    expect(screen.queryByRole("alert")).toBeNull();
    expect(screen.queryByRole("button", { name: /retry/i })).toBeNull();
  });

  it("discriminates by code, not status: a bare 404 or 503 is not a release refusal", () => {
    const { unmount } = render(<FailureAlert failure={classifyTimetableFailure(httpError(404))} />);
    expect(screen.queryByTestId("timetable-release-unavailable")).toBeNull();
    expect(screen.getByRole("alert")).toBeInTheDocument();
    unmount();
    render(<FailureAlert failure={classifyTimetableFailure(httpError(503))} onRetrySame={vi.fn()} />);
    expect(screen.queryByTestId("timetable-release-unavailable")).toBeNull();
    expect(screen.getByRole("button", { name: /retry the same request/i })).toBeInTheDocument();
  });
});

describe("draft tab: release-admission refusal is a neutral state", () => {
  it.each([
    [404, "RELEASE.OPERATION.DISABLED"],
    [503, "RELEASE.AUTHORITY.UNAVAILABLE"],
    [503, "RELEASE_AUTHORITY_UNAVAILABLE"],
  ])("%i %s renders 'Not available in this release'", (status, code) => {
    const error = new TimetableDraftApiError(code, code, status, null);
    render(<DraftFailureAlert failure={{ operation: "publish", error }} onDismiss={vi.fn()} />);
    const neutral = screen.getByTestId("timetable-release-unavailable");
    expect(neutral).toHaveTextContent("Not available in this release");
    expect(neutral).toHaveTextContent(/not available in this release for your school/i);
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("a 404 with an entity code stays an error, not the neutral state", () => {
    const error = new TimetableDraftApiError("x", "TIMETABLE.VERSION_NOT_FOUND", 404, null);
    render(<DraftFailureAlert failure={{ operation: "load", error }} onDismiss={vi.fn()} />);
    expect(screen.queryByTestId("timetable-release-unavailable")).toBeNull();
    expect(screen.getByRole("alert")).toHaveTextContent(/could not be found/i);
  });
});
