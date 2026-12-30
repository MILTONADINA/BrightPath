import { describe, it, expect, vi, beforeEach } from "vitest";
import { renderHook } from "@testing-library/react";

/**
 * Feature 13 FR-003 (BP-BLUEPRINT-0160-001): the menu the portal actually
 * renders (the useRoleNavigation hook, not only the exported builder) offers
 * no specialist department-family entry in a release build. The build mode is
 * the one seam replaced here; the principal can open every route, so only the
 * release-profile family filter can remove an entry.
 */
let buildMode = "production";

vi.mock("@/routes/release-profile-routes", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/routes/release-profile-routes")>();
  return { ...actual, currentBuildMode: () => buildMode };
});

vi.mock("@/contexts/AuthContext", () => ({
  useAuth: vi.fn(() => ({
    roles: [{ role: "admin" }],
    profile: { id: "user1", email: "test@test.com" },
    hasRole: vi.fn(),
  })),
}));

vi.mock("@/hooks/useCapabilities", () => ({
  useCapabilities: vi.fn(() => ({
    canAccessRoute: () => true,
    getHomeRoute: () => "/dashboard",
  })),
}));

vi.mock("@/hooks/useEntitlements", () => ({
  useEntitlements: vi.fn(() => ({ subscription: null, hasFeature: () => true })),
}));

vi.mock("@/lib/production-logger", () => ({
  prodConsole: { warn: vi.fn(), error: vi.fn(), log: vi.fn() },
}));

import { useRoleNavigation } from "@/hooks/useRoleNavigation";
import type { NavItem } from "@/hooks/useRoleNavigation";
import { DEPARTMENT_FAMILY_NAVIGATION } from "@/routes/release-profile-families";

const flat = (items: readonly NavItem[]): string[] =>
  items.flatMap((item) => [item.href, ...flat(item.children ?? [])]);
const FAMILY_HREFS = Object.keys(DEPARTMENT_FAMILY_NAVIGATION).sort();

describe("FR-003 rendered navigation in the release build", () => {
  beforeEach(() => {
    buildMode = "production";
  });

  it("FR-003: the rendered menu of a release build offers no family entry, and a test build renders every one", () => {
    const release = flat(renderHook(() => useRoleNavigation()).result.current.navigationItems);
    expect(release.length).toBeGreaterThan(20);
    expect(release.filter((href) => FAMILY_HREFS.includes(href))).toEqual([]);

    buildMode = "test";
    const testBuild = flat(renderHook(() => useRoleNavigation()).result.current.navigationItems);
    expect(testBuild.filter((href) => FAMILY_HREFS.includes(href)).sort()).toEqual(FAMILY_HREFS);
    expect(release).toEqual(testBuild.filter((href) => !FAMILY_HREFS.includes(href)));
  });
});
