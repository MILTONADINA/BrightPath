import { describe, expect, it } from "vitest";
import { buildNavigationItems } from "@/hooks/useRoleNavigation/useRoleNavigation";
import type { NavItem } from "@/hooks/useRoleNavigation";
import { NAV_OPERATION_BINDINGS } from "@/components/navigation/capability-projection/navOperationBindings";
import {
  DEPARTMENT_FAMILY_NAVIGATION,
  PORTAL_ENABLED_DEPARTMENT_FAMILIES,
  navigationEntryInBuild,
} from "@/routes/release-profile-families";
import { portalRouteInBuild } from "@/routes/release-profile-routes";

/**
 * Feature 13 FR-003 (BP-BLUEPRINT-0160-001, LB-06-F15): a department-family
 * operation absent from the release profile is absent from the navigation.
 * The candidate menu is built for the most permissive principal
 * (canAccessRoute -> true), so only the release-profile filter can remove a
 * family entry.
 */
const open = () => true;
const flat = (items: readonly NavItem[]): NavItem[] =>
  items.flatMap((item) => [item, ...flat(item.children ?? [])]);
const FAMILY_HREFS = Object.keys(DEPARTMENT_FAMILY_NAVIGATION);
// Any path under a specialist family screen prefix.
const FAMILY_SHAPED =
  /^\/(admin\/(transport|activities|boarding|library)|library|librarian|nurse|counselor|counseling|clinic|security|matron|warden|sports|transport|boarding|activities|it)(\/|$)/;

describe("FR-003 department-family navigation in the release build", () => {
  it("FR-003: a release build offers no specialist family entry, a test build still does, and every family-shaped entry is listed", () => {
    expect(PORTAL_ENABLED_DEPARTMENT_FAMILIES.size).toBe(0);
    const release = flat(buildNavigationItems(open, "production")).map((i) => i.href);
    const staging = flat(buildNavigationItems(open, "staging")).map((i) => i.href);
    const testBuild = flat(buildNavigationItems(open, "test")).map((i) => i.href);
    expect(release.length).toBeGreaterThan(20);
    expect(release.filter((href) => FAMILY_SHAPED.test(href))).toEqual([]);
    expect(staging.filter((href) => FAMILY_SHAPED.test(href))).toEqual([]);
    // The test build keeps every family entry, so the release filter is what removes them.
    expect(testBuild.filter((href) => FAMILY_SHAPED.test(href)).sort()).toEqual(
      [...FAMILY_HREFS].sort(),
    );
    // Non-family entries are untouched by the family filter.
    expect(release).toEqual(testBuild.filter((href) => !FAMILY_SHAPED.test(href)));
  });

  it("FR-003: only the profile's enabled set admits a family entry, and no operation binding opens one in a release build", () => {
    expect(navigationEntryInBuild("/library", "production")).toBe(false);
    expect(navigationEntryInBuild("/library", "")).toBe(false);
    expect(navigationEntryInBuild("/library", "development")).toBe(true);
    expect(navigationEntryInBuild("/library", "production", new Set(["BP-DEPT-LIBRARY-001"]))).toBe(true);
    expect(navigationEntryInBuild("/students", "production")).toBe(true);
    expect(navigationEntryInBuild("toString", "production")).toBe(true);
    // A named-grant family page (feature 38 FR-015.b) is bound for test builds only:
    // the release route filter must drop every bound family path.
    const bound = Object.keys(NAV_OPERATION_BINDINGS).filter((href) => FAMILY_SHAPED.test(href));
    expect(bound.filter((href) => portalRouteInBuild(href, "production"))).toEqual([]);
    expect(bound.filter((href) => navigationEntryInBuild(href, "production"))).toEqual([]);
  });
});
