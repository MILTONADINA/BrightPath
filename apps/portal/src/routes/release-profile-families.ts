/**
 * Feature 13 FR-003 (BP-BLUEPRINT-0160-001, LB-06-F15): "A department-family
 * operation id that is absent from the active release profile MUST be absent
 * from the router, OpenAPI and navigation". FIRST_SCHOOL_PORTAL_V1 enables no
 * specialist family ("Clinician, counsellor, safeguarding and other
 * specialist staff ... No"), so a release build offers no navigation entry to
 * a family screen. Development and test builds keep the entries so the
 * screens stay verifiable against the backend, which mirrors the backend
 * rule (`backend/src/common/department-family-release.helper.ts`).
 *
 * This is data under version control, not an environment switch: offering a
 * family entry is an edit of the enabled set together with the backend
 * catalogue row that admits the family operation.
 */
import { currentBuildMode, isNonReleaseBuildMode } from "./release-profile-routes";

/** The eight BLUEPRINT.md chapter 5 families (backend `DEPARTMENT_FAMILY_IDS`). */
export type DepartmentFamilyId =
  | "BP-DEPT-ACTIVITY-001"
  | "BP-DEPT-BOARDING-001"
  | "BP-DEPT-COUNSEL-001"
  | "BP-DEPT-HEALTH-001"
  | "BP-DEPT-ICT-001"
  | "BP-DEPT-LIBRARY-001"
  | "BP-DEPT-SECURITY-001"
  | "BP-DEPT-TRANSPORT-001";

/** Every navigation entry that opens a specialist family screen. */
export const DEPARTMENT_FAMILY_NAVIGATION: Readonly<Record<string, DepartmentFamilyId>> =
  Object.freeze({
    "/admin/activities": "BP-DEPT-ACTIVITY-001",
    "/sports/dashboard": "BP-DEPT-ACTIVITY-001",
    "/admin/boarding": "BP-DEPT-BOARDING-001",
    "/matron/dashboard": "BP-DEPT-BOARDING-001",
    "/warden/dashboard": "BP-DEPT-BOARDING-001",
    "/counselor/dashboard": "BP-DEPT-COUNSEL-001",
    "/counselor/sessions": "BP-DEPT-COUNSEL-001",
    "/counselor/welfare": "BP-DEPT-COUNSEL-001",
    "/nurse/dashboard": "BP-DEPT-HEALTH-001",
    "/nurse/records": "BP-DEPT-HEALTH-001",
    "/nurse/visits": "BP-DEPT-HEALTH-001",
    "/library": "BP-DEPT-LIBRARY-001",
    "/librarian/dashboard": "BP-DEPT-LIBRARY-001",
    "/security/dashboard": "BP-DEPT-SECURITY-001",
    "/security/incidents": "BP-DEPT-SECURITY-001",
    "/security/work-order-types": "BP-DEPT-SECURITY-001",
    "/security/site-safety": "BP-DEPT-SECURITY-001",
    "/security/entry-procedures": "BP-DEPT-SECURITY-001",
    "/security/round-appointments": "BP-DEPT-SECURITY-001",
    "/security/record-round": "BP-DEPT-SECURITY-001",
    "/security/retention-policies": "BP-DEPT-SECURITY-001",
    "/admin/transport": "BP-DEPT-TRANSPORT-001",
    "/transport/dashboard": "BP-DEPT-TRANSPORT-001",
    "/transport/handover-authorities": "BP-DEPT-TRANSPORT-001",
  });

/** Families the active release profile enables: none in FIRST_SCHOOL_PORTAL_V1. */
export const PORTAL_ENABLED_DEPARTMENT_FAMILIES: ReadonlySet<DepartmentFamilyId> =
  new Set<DepartmentFamilyId>();

/**
 * Whether a navigation entry is part of this build. An entry that opens no
 * family screen is unaffected; a family entry is offered only when the
 * profile enables its family or the bundle is a development or test build.
 */
export function navigationEntryInBuild(
  href: string,
  mode: string = currentBuildMode(),
  enabled: ReadonlySet<DepartmentFamilyId> = PORTAL_ENABLED_DEPARTMENT_FAMILIES,
): boolean {
  if (!Object.prototype.hasOwnProperty.call(DEPARTMENT_FAMILY_NAVIGATION, href)) return true;
  if (enabled.has(DEPARTMENT_FAMILY_NAVIGATION[href])) return true;
  return isNonReleaseBuildMode(mode);
}
