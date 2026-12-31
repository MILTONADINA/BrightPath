import { describe, expect, it } from "vitest";
import type { CapabilityProjection } from "@/components/navigation/capability-projection/capabilityProjection.types";
import { filterNavigation } from "@/components/navigation/capability-projection/filterNavigation";
import { NAV_OPERATION_BINDINGS } from "@/components/navigation/capability-projection/navOperationBindings";
import { PORTAL_RELEASE_PROFILE_ROUTES } from "@/routes/release-profile-routes";
import type { NavItem } from "@/hooks/useRoleNavigation";
import { addAdminNavItems } from "@/hooks/useRoleNavigation/nav-admin";
import { addAcademicNavItems } from "@/hooks/useRoleNavigation/nav-academic";
import { addPlatformOwnerNavItems } from "@/hooks/useRoleNavigation/nav-platform-owner";
import { addSupportNavItems } from "@/hooks/useRoleNavigation/nav-support";
import { emittable } from '@/tests/support/capability-stand-in';

/**
 * Preflight G5.5: navigation lists only routes the current principal's
 * admitted operations open, and never a route the release profile marks ABSENT.
 * Candidate generation is role/route driven (canAccessRoute -> true here, the
 * most permissive principal); the projection filter is the only admission.
 */
const NOW = 10_000;
const ready = (ids: string[]): CapabilityProjection => ({
  status: "ready",
  admitted: emittable(ids),
  fetchedAtMs: NOW,
});

function allCandidates(): NavItem[] {
  const items: NavItem[] = [];
  const add = (item: NavItem) => items.push(item);
  const open = () => true;
  addPlatformOwnerNavItems(add, open);
  addAdminNavItems(add, open);
  addAcademicNavItems(add, open);
  addSupportNavItems(add, open);
  return items;
}

const flat = (items: readonly NavItem[]): NavItem[] =>
  items.flatMap((item) => [item, ...flat(item.children ?? [])]);

describe("G5.5 navigation follows current capability and release profile", () => {
  it("G5.5: the most permissive candidate menu does offer parent/student entries, so the filter is what removes them", () => {
    const hrefs = flat(allCandidates()).map((i) => i.href);
    expect(hrefs.some((h) => h.startsWith("/parent/"))).toBe(true);
    expect(hrefs.some((h) => h.startsWith("/student/"))).toBe(true);
  });

  it("G5.5: with every bound operation admitted, no ABSENT route is listed", () => {
    const admitted = ready(Object.values(NAV_OPERATION_BINDINGS));
    const { items } = filterNavigation(allCandidates(), admitted, { nowMs: NOW });
    const hrefs = flat(items).map((i) => i.href);
    expect(hrefs.length).toBeGreaterThan(0);
    for (const href of hrefs) {
      expect(PORTAL_RELEASE_PROFILE_ROUTES[href], href).not.toBe("ABSENT");
      expect(Object.prototype.hasOwnProperty.call(NAV_OPERATION_BINDINGS, href), href).toBe(true);
    }
  });

  it("G5.5: no operation binding opens a route the release profile marks ABSENT", () => {
    expect(Object.keys(NAV_OPERATION_BINDINGS).length).toBeGreaterThan(0);
    for (const href of Object.keys(NAV_OPERATION_BINDINGS)) {
      expect(PORTAL_RELEASE_PROFILE_ROUTES[href], href).not.toBe("ABSENT");
    }
  });

  it("G5.5: an operation the principal lacks removes exactly its entries", () => {
    const [first] = Object.values(NAV_OPERATION_BINDINGS);
    const only = filterNavigation(allCandidates(), ready([first]), { nowMs: NOW });
    expect(flat(only.items).length).toBeGreaterThan(0);
    for (const item of flat(only.items)) {
      expect(NAV_OPERATION_BINDINGS[item.href], item.href).toBe(first);
    }
    const none = filterNavigation(allCandidates(), ready([]), { nowMs: NOW });
    expect(none.items).toEqual([]);
  });

  it("G5.5: a revoked/stale projection lists nothing", () => {
    const stale = filterNavigation(allCandidates(), ready(Object.values(NAV_OPERATION_BINDINGS)), {
      nowMs: NOW + 24 * 60 * 60 * 1000,
    });
    expect(stale.items).toEqual([]);
    expect(stale.notice).not.toBeNull();
  });
});
