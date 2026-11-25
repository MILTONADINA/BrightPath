import { afterEach, describe, expect, it, vi } from "vitest";
import {
  PORTAL_RELEASE_PROFILE_ROUTES,
  portalRouteInBuild,
} from "@/routes/release-profile-routes";
import type { NavItem } from "@/hooks/useRoleNavigation/types";

/**
 * X-01 (matrix row X-01, feature 21 FR-005): a requirement the approved
 * release profile does not name has no reachable success path — its routes and
 * navigation are absent from a release build. Feature-01 FR-014 additionally
 * keeps the guardian grades screen out of the first profile until Q-06.
 */
const PARENT_ROUTES = [
  "/parent/home",
  "/parent/dashboard",
  "/parent/child-grades",
  "/parent/child-attendance",
  "/parent/child-fees",
  "/parent/messages",
  "/parent/profile",
  "/parent/consent",
  "/parent/links",
];

describe("X-01 parent routes absent from the portal release build", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.resetModules();
  });

  it("X-01: the version-controlled profile lists every parent journey ABSENT", () => {
    for (const path of PARENT_ROUTES) {
      expect(PORTAL_RELEASE_PROFILE_ROUTES[path]).toBe("ABSENT");
    }
  });

  it("X-01: a release or unknown build mode drops every parent route; development and test keep them", () => {
    for (const path of PARENT_ROUTES) {
      expect(portalRouteInBuild(path, "production")).toBe(false);
      expect(portalRouteInBuild(path, "staging")).toBe(false);
      expect(portalRouteInBuild(path, "")).toBe(false);
      expect(portalRouteInBuild(path, "development")).toBe(true);
      expect(portalRouteInBuild(path, "test")).toBe(true);
    }
  });

  it("FR-014 / X-01: no release bundle registers a parent route at all", async () => {
    vi.stubEnv("MODE", "production");
    vi.resetModules();
    const { parentRoutes } = await import("@/routes/parent.routes");

    expect(parentRoutes).toHaveLength(0);
    expect(parentRoutes.some((route) => route.path === "/parent/child-grades")).toBe(false);
  });

  it("X-01: the dev/test bundle keeps the parent screens so they stay verifiable", async () => {
    vi.resetModules();
    const { parentRoutes } = await import("@/routes/parent.routes");

    expect(parentRoutes.some((route) => route.path === "/parent/home")).toBe(true);
    expect(parentRoutes.some((route) => route.path === "/parent/child-grades")).toBe(true);
    expect(parentRoutes.some((route) => route.path === "/parent/links")).toBe(true);
  });

  it("X-01: no navigation item offers the guardian grades screen", async () => {
    const { addAcademicNavItems } = await import("@/hooks/useRoleNavigation/nav-academic");
    const items: NavItem[] = [];
    addAcademicNavItems((item) => items.push(item), () => true);
    const flat = items.flatMap((item) => [item, ...(item.children ?? [])]);

    expect(flat.length).toBeGreaterThan(0);
    for (const item of flat) {
      expect(item.href).not.toBe("/parent/child-grades");
    }
  });
});
