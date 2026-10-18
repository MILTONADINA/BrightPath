import { describe, expect, it, vi } from "vitest";

vi.mock("@/utils/lazyWithRetry", () => ({
  lazyWithRetry: () => () => null,
}));

vi.mock("@/routes/route-helpers", () => ({
  rbacRoute: (path: string) => ({ path }),
}));

import { ownerRoutes } from "@/routes/owner.routes";

describe("owner school routes", () => {
  it("registers the school detail URL used by the owner dashboard", () => {
    expect(ownerRoutes.length).toBeGreaterThan(0);
    expect(ownerRoutes.some(({ path }) => path === "/owner/schools/:schoolId")).toBe(true);
  });

  it("keeps the schools directory route available", () => {
    expect(ownerRoutes.length).toBeGreaterThan(0);
    expect(ownerRoutes.some(({ path }) => path === "/owner/schools")).toBe(true);
  });
});
