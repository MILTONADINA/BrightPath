import { afterEach, describe, expect, it, vi } from "vitest";
import {
  PORTAL_RELEASE_PROFILE_ID,
  PORTAL_RELEASE_PROFILE_ROUTES,
  portalRouteInBuild,
  routesInBuild,
} from "@/routes/release-profile-routes";
import { addAdminNavItems } from "@/hooks/useRoleNavigation/nav-admin";
import { addAcademicNavItems } from "@/hooks/useRoleNavigation/nav-academic";
import { addSupportNavItems } from "@/hooks/useRoleNavigation/nav-support";
import { addPlatformOwnerNavItems } from "@/hooks/useRoleNavigation/nav-platform-owner";
import type { NavItem } from "@/hooks/useRoleNavigation/types";

/**
 * Feature 13 FR-003 (decision O-13-1, LB-06-F15): the /departments admin CRUD
 * is absent from the FIRST_SCHOOL_PORTAL_V1 release build, together with any
 * navigation entry to it; development and test builds keep the screen.
 */
describe("FR-003 departments absent from the portal release build", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.resetModules();
  });

  it("FR-003: lists /departments ABSENT in the version-controlled profile", () => {
    expect(PORTAL_RELEASE_PROFILE_ID).toBe("FIRST_SCHOOL_PORTAL_V1");
    expect(PORTAL_RELEASE_PROFILE_ROUTES["/departments"]).toBe("ABSENT");
    expect(Object.isFrozen(PORTAL_RELEASE_PROFILE_ROUTES)).toBe(true);
  });

  it("FR-003: a release or unknown build mode drops the route; development and test keep it", () => {
    expect(portalRouteInBuild("/departments", "production")).toBe(false);
    expect(portalRouteInBuild("/departments", "staging")).toBe(false);
    expect(portalRouteInBuild("/departments", "")).toBe(false);
    expect(portalRouteInBuild("/departments", "development")).toBe(true);
    expect(portalRouteInBuild("/departments", "test")).toBe(true);
    // Unlisted screens are refused, including in unknown release modes.
    for (const mode of ["production", "staging", ""]) {
      expect(portalRouteInBuild("/staff", mode)).toBe(false);
      expect(portalRouteInBuild("/students", mode)).toBe(true);
      expect(portalRouteInBuild("/auth", mode)).toBe(true);
    }
    expect(portalRouteInBuild("/staff", "development")).toBe(true);
    expect(portalRouteInBuild("/staff", "test")).toBe(true);
    // An inherited key is never a profile row.
    expect(portalRouteInBuild("toString", "production")).toBe(false);
    // A legacy profile override cannot widen the canonical enabled-screen list.
    expect(
      portalRouteInBuild("/departments", "production", { "/departments": "ENABLED" }),
    ).toBe(false);
  });

  it("FR-003: routesInBuild refuses absent and unlisted screens but keeps listed and public routes", () => {
    const routes = [{ path: "/departments" }, { path: "/staff" }, { path: "/students" }, { path: "/auth" }, {}];
    expect(routesInBuild(routes, "production")).toEqual([{ path: "/students" }, { path: "/auth" }, {}]);
    expect(routesInBuild(routes, "development")).toEqual(routes);
    expect(routesInBuild(routes, "test")).toEqual(routes);
  });

  it("NOT_PROVEN: BP-BLUEPRINT-0160-001 FR-003 the portal half covers routes and navigation only; the committed backend/openapi.json still lists the four /api/v1/departments paths: the production bundle registers no /departments route", async () => {
    vi.stubEnv("MODE", "production");
    vi.resetModules();
    const { sharedRoutes } = await import("@/routes/shared.routes");
    expect(sharedRoutes.some((route) => route.path === "/departments")).toBe(false);
    // sharedRoutes is a candidate table; the router applies the release ceiling.
    expect(routesInBuild(sharedRoutes).some((route) => route.path === "/staff")).toBe(false);
    expect(routesInBuild(sharedRoutes).some((route) => route.path === "/students")).toBe(true);
  });

  it("FR-003: the test bundle keeps /departments so the screen stays verifiable", async () => {
    vi.resetModules();
    const { sharedRoutes } = await import("@/routes/shared.routes");
    expect(sharedRoutes.some((route) => route.path === "/departments")).toBe(true);
  });

  it("NOT_PROVEN: BP-BLUEPRINT-0160-001 FR-003 the portal half covers routes and navigation only; the committed backend/openapi.json still lists the four /api/v1/departments paths: no navigation item points at /departments or offers a family toggle", () => {
    const items: NavItem[] = [];
    const add = (item: NavItem) => items.push(item);
    const all = () => true;
    addAdminNavItems(add, all);
    addAcademicNavItems(add, all);
    addSupportNavItems(add, all);
    addPlatformOwnerNavItems(add, all);
    const flat = items.flatMap((item) => [item, ...(item.children ?? [])]);
    expect(flat.length).toBeGreaterThan(0);
    for (const item of flat) {
      expect(item.href).not.toBe("/departments");
      expect(item.label).not.toMatch(/enable\s+(counsel|health|library|ict|transport|security|boarding|activit)/i);
    }
  });
});
