import { afterEach, describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import { MemoryRouter, matchRoutes, useRoutes, type RouteObject } from "react-router-dom";
import { PORTAL_RELEASE_PROFILE_ROUTES } from "@/routes/release-profile-routes";

/**
 * Preflight G5.5 (UX:57-60): in a release build every route the approved
 * profile marks ABSENT is unreachable by direct deep link - it resolves to the
 * not-found route, never to a screen. The whole assembled protected route
 * table is swept, not only the parent/student modules, so a route registered
 * from any other module cannot reopen an absent path.
 */
vi.mock("@/pages/NotFound", () => ({
  default: () => <div data-testid="not-found">not-found</div>,
}));

const CONCRETE = (path: string) =>
  path
    .replace(":caseId", "forged-case")
    .replace(":assignmentId", "forged-assignment")
    .replace(":quizId", "forged-quiz")
    .replace(":materialId", "forged-material")
    .replace(":id", "forged-id");

async function assembleRoutes(mode: string): Promise<RouteObject[]> {
  vi.stubEnv("MODE", mode);
  vi.resetModules();
  const mods = await Promise.all([
    import("@/routes/support.routes"),
    import("@/routes/shared.routes"),
    import("@/routes/locale-policy.routes"),
    import("@/routes/academic-versions.routes"),
    import("@/routes/teacher.routes"),
    import("@/routes/principal.routes"),
    import("@/routes/finance.routes"),
    import("@/routes/parent.routes"),
    import("@/routes/student.routes"),
    import("@/routes/admin.routes"),
    import("@/routes/platform.routes"),
    import("@/routes/owner.routes"),
    import("@/routes/exam.routes"),
    import("@/routes/tertiary-attendance.routes"),
    import("@/routes/hod.routes"),
    import("@/routes/vendor.routes"),
    import("@/routes/admissions.routes"),
  ]);
  const [support, shared, locale, versions, teacher, principal, finance, parent, student,
    admin, platform, owner, exam, tertiary, hod, vendor, admissions] = mods;
  return [
    ...support.nurseRoutes, ...support.counselorRoutes, ...shared.sharedRoutes,
    ...locale.localePolicyRoutes, ...versions.academicVersionRoutes, ...teacher.teacherRoutes,
    ...principal.principalRoutes, ...finance.financeRoutes, ...parent.parentRoutes,
    ...student.studentRoutes, ...admin.adminRoutes, ...platform.platformRoutes,
    ...owner.ownerRoutes, ...exam.examRoutes, ...tertiary.tertiaryAttendanceRoutes,
    ...hod.hodRoutes, ...support.supportRoutes, ...vendor.vendorRoutes,
    ...admissions.admissionsRoutes,
  ];
}

const absentPaths = Object.entries(PORTAL_RELEASE_PROFILE_ROUTES)
  .filter(([, state]) => state === "ABSENT")
  .map(([path]) => path);

describe("G5.5 release-mode route table: ABSENT routes are unreachable by deep link", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.resetModules();
  });

  it("G5.5: no registered route in a release build matches any ABSENT deep link", async () => {
    const table = await assembleRoutes("production");
    expect(table.length).toBeGreaterThan(20);
    for (const path of absentPaths) {
      expect(matchRoutes(table, CONCRETE(path)), path).toBeNull();
    }
  });

  it("G5.5: no registered release route lives under /parent or /student, whatever its module", async () => {
    const table = await assembleRoutes("production");
    const offenders = table
      .map((route) => route.path ?? "")
      .filter((path) => /^\/(parent|student)(\/|$)/.test(path));
    expect(offenders).toEqual([]);
  });

  it("G5.5: a development bundle does keep the screens, so the sweep is not vacuous", async () => {
    const table = await assembleRoutes("development");
    expect(matchRoutes(table, "/parent/home")).not.toBeNull();
    expect(matchRoutes(table, "/student/home")).not.toBeNull();
    expect(matchRoutes(table, "/departments")).not.toBeNull();
  });

  it("G5.5: rendering an ABSENT deep link in a release build shows the not-found page", async () => {
    const table = await assembleRoutes("production");
    const { default: NotFound } = await import("@/pages/NotFound");
    function Table() {
      return useRoutes([...table, { path: "*", element: <NotFound /> }]);
    }
    for (const path of ["/parent/home", "/student/grades", "/student/assignments/forged-id", "/departments"]) {
      const view = render(
        <MemoryRouter initialEntries={[path]}>
          <Table />
        </MemoryRouter>,
      );
      expect(screen.getByTestId("not-found"), path).toBeTruthy();
      view.unmount();
    }
  });
});
