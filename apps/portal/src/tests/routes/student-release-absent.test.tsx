import { afterEach, describe, expect, it, vi } from "vitest";
import {
  PORTAL_RELEASE_PROFILE_ROUTES,
  portalRouteInBuild,
} from "@/routes/release-profile-routes";

/**
 * X-01 (feature 21 FR-005) and the P3 matrix rows S-01/S-02 ("Ordered build
 * plan" step 8): a requirement the approved release profile does not name has
 * no reachable success path - its routes are absent from a release build. Q-07
 * left learner self-access open on 2026-11-24, so FIRST_SCHOOL_PORTAL_V1 names
 * no learner journey and every `/student/*` screen is ABSENT in a release
 * build. The local-staging learner principal is TEST DATA; it enables no route.
 */
const STUDENT_ROUTES = [
  "/student/home",
  "/student/grades",
  "/student/attendance",
  "/student/timetable",
  "/student/materials",
  "/student/fees",
  "/student/announcements",
  "/student/thesis",
  "/student/counseling",
  "/student/stats",
  "/student/subject-options",
  "/student/guardians",
  "/student/disciplinary",
  "/student/services",
  "/student/assignments",
  "/student/assignments/:assignmentId",
  "/student/lms/quizzes/:quizId",
  "/student/lms/materials/:materialId/transcript",
];

describe("S-01/S-02 (X-01) learner routes absent from the portal release build", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.resetModules();
  });

  it("X-01: the version-controlled profile lists every learner journey ABSENT", () => {
    for (const path of STUDENT_ROUTES) {
      expect(PORTAL_RELEASE_PROFILE_ROUTES[path]).toBe("ABSENT");
    }
  });

  it("X-01: a release or unknown build mode drops every learner route; development and test keep them", () => {
    for (const path of STUDENT_ROUTES) {
      expect(portalRouteInBuild(path, "production")).toBe(false);
      expect(portalRouteInBuild(path, "staging")).toBe(false);
      expect(portalRouteInBuild(path, "")).toBe(false);
      expect(portalRouteInBuild(path, "development")).toBe(true);
      expect(portalRouteInBuild(path, "test")).toBe(true);
    }
  });

  it("X-01: no release bundle registers a learner route at all", async () => {
    vi.stubEnv("MODE", "production");
    vi.resetModules();
    const { studentRoutes } = await import("@/routes/student.routes");

    expect(studentRoutes).toHaveLength(0);
    expect(studentRoutes.some((route) => route.path === "/student/attendance")).toBe(false);
    expect(studentRoutes.some((route) => route.path === "/student/fees")).toBe(false);
  });

  it("X-01: the dev/test bundle keeps the learner screens so they stay verifiable", async () => {
    vi.resetModules();
    const { studentRoutes } = await import("@/routes/student.routes");

    expect(studentRoutes.some((route) => route.path === "/student/home")).toBe(true);
    expect(studentRoutes.some((route) => route.path === "/student/attendance")).toBe(true);
    expect(studentRoutes.some((route) => route.path === "/student/fees")).toBe(true);
  });

  it("X-01: every registered learner route is listed, so a new screen cannot stay reachable in a release build", async () => {
    vi.resetModules();
    const { studentRoutes } = await import("@/routes/student.routes");
    const registered = studentRoutes
      .map((route) => route.path)
      .filter((path): path is string => typeof path === "string");

    expect(registered.length).toBe(STUDENT_ROUTES.length);
    for (const path of registered) {
      expect(PORTAL_RELEASE_PROFILE_ROUTES[path]).toBe("ABSENT");
    }
  });
});
