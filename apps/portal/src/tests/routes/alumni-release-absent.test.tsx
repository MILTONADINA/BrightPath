import { afterEach, describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import { MemoryRouter, matchRoutes, useRoutes, type RouteObject } from "react-router-dom";
import {
  PORTAL_RELEASE_PROFILE_ROUTES,
  portalRouteInBuild,
} from "@/routes/release-profile-routes";
import { capabilityRouteOwnsPath, ROLE_CAPABILITIES } from "@/hooks/useCapabilities/capability-route-policy";
import type { CapabilityProjection } from "@/components/navigation/capability-projection/capabilityProjection.types";
import { filterNavigation } from "@/components/navigation/capability-projection/filterNavigation";
import { NAV_OPERATION_BINDINGS } from "@/components/navigation/capability-projection/navOperationBindings";
import type { NavItem } from "@/hooks/useRoleNavigation/types";
import { emittable } from '@/tests/support/capability-stand-in';

/**
 * BP-BLUEPRINT-0700-001 / BP-BLUEPRINT-0684-001 (features 44-50): feature 50
 * Assumptions, "Alumni is entirely outside the first-school profile: no alumni
 * row is in list A of FIRST_SCHOOL_PORTAL_V1, `/admin/alumni` and
 * `/support/alumni` are portal routes (ROUTE_CLASSIFICATION) that must be
 * absent or denied in the V1 build". Features 44-48 "Release gating": an
 * unadmitted operation "has no routable success path, navigation entry, job or
 * deep link". The school administrator (`admin` label, whose route table still
 * names `/alumni`) is therefore offered no alumni screen in a release build.
 */
vi.mock("@/pages/NotFound", () => ({
  default: () => <div data-testid="not-found">not-found</div>,
}));

const ALUMNI_PATH = /^\/(admin\/)?alumni(\/|$)/;

async function alumniModules(mode: string): Promise<RouteObject[]> {
  vi.stubEnv("MODE", mode);
  vi.resetModules();
  const [shared, support, admin] = await Promise.all([
    import("@/routes/shared.routes"),
    import("@/routes/support.routes"),
    import("@/routes/admin.routes"),
  ]);
  return [...shared.sharedRoutes, ...support.supportRoutes, ...admin.adminRoutes];
}

const ready = (ids: string[]): CapabilityProjection => ({
  status: "ready",
  admitted: emittable(ids),
  fetchedAtMs: 10_000,
});

describe("BP-BLUEPRINT-0700-001 alumni screens absent from the FIRST_SCHOOL_PORTAL_V1 build", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.resetModules();
  });

  it("BP-BLUEPRINT-0700-001: every mounted alumni route is listed ABSENT, so no alumni screen escapes the profile", async () => {
    const mounted = (await alumniModules("development"))
      .map((route) => route.path ?? "")
      .filter((path) => ALUMNI_PATH.test(path));
    expect(mounted).toEqual(expect.arrayContaining(["/alumni", "/alumni/dashboard", "/admin/alumni"]));
    for (const path of mounted) {
      expect(PORTAL_RELEASE_PROFILE_ROUTES[path], path).toBe("ABSENT");
    }
  });

  it("BP-BLUEPRINT-0700-001: a release or unknown build drops the alumni routes; development and test keep them", () => {
    for (const path of ["/alumni", "/alumni/dashboard", "/admin/alumni"]) {
      expect(portalRouteInBuild(path, "production")).toBe(false);
      expect(portalRouteInBuild(path, "staging")).toBe(false);
      expect(portalRouteInBuild(path, "development")).toBe(true);
      expect(portalRouteInBuild(path, "test")).toBe(true);
    }
  });

  it("BP-BLUEPRINT-0700-001: the administrator's label still names /alumni, but the release table registers no alumni route", async () => {
    expect(ROLE_CAPABILITIES.admin.routes.some((root) => capabilityRouteOwnsPath(root, "/alumni"))).toBe(true);
    const table = await alumniModules("production");
    expect(table.length).toBeGreaterThan(20);
    expect(table.filter((route) => ALUMNI_PATH.test(route.path ?? ""))).toEqual([]);
    for (const path of ["/alumni", "/alumni/dashboard", "/alumni/directory", "/alumni/mentorship/relationships/x", "/admin/alumni"]) {
      expect(matchRoutes(table, path), path).toBeNull();
    }
  });

  it("BP-BLUEPRINT-0700-001: the administrator's /alumni deep link renders not-found in a release build", async () => {
    const table = await alumniModules("production");
    const { default: NotFound } = await import("@/pages/NotFound");
    function Table() {
      return useRoutes([...table, { path: "*", element: <NotFound /> }]);
    }
    for (const path of ["/alumni", "/alumni/dashboard"]) {
      const view = render(
        <MemoryRouter initialEntries={[path]}>
          <Table />
        </MemoryRouter>,
      );
      expect(screen.getByTestId("not-found"), path).toBeTruthy();
      view.unmount();
    }
  });

  it("BP-BLUEPRINT-0700-001: the administrator's menu offers no alumni entry, even with every bound operation admitted", async () => {
    const { addSupportNavItems } = await import("@/hooks/useRoleNavigation/nav-support");
    const { addAdminNavItems } = await import("@/hooks/useRoleNavigation/nav-admin");
    const adminCan = (route: string) =>
      ROLE_CAPABILITIES.admin.routes.some((root) => capabilityRouteOwnsPath(root, route));
    const candidates: NavItem[] = [];
    addAdminNavItems((item) => candidates.push(item), adminCan);
    addSupportNavItems((item) => candidates.push(item), adminCan);
    const flat = (items: readonly NavItem[]): NavItem[] =>
      items.flatMap((item) => [item, ...flat(item.children ?? [])]);
    // The label-driven candidate menu does propose it, so the filter is what removes it.
    expect(flat(candidates).some((item) => ALUMNI_PATH.test(item.href))).toBe(true);
    const { items } = filterNavigation(candidates, ready(Object.values(NAV_OPERATION_BINDINGS)), { nowMs: 10_000 });
    expect(flat(items).filter((item) => ALUMNI_PATH.test(item.href))).toEqual([]);
  });
});
