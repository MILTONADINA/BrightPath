// INV-VERIFY-024-TOPOLOGY: Verifies the portal step-up purposes mirror the backend-published session-elevation contract module.
/**
 * INV-AUTHZ-044: a tenant-less platform operator steps up for the
 * platform-scope purposes the backend maps to /platform/* routes. The portal
 * purpose catalogue mirrors the backend list exactly, every purpose has a
 * dialog label, and the tenant status calls ask for PLATFORM_TENANT_LIFECYCLE.
 */
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { STEP_UP_PURPOSE_LABELS } from "@/components/web-session/step-up-purpose-labels";
import { BFF_ELEVATION_PURPOSES, isBffElevationInput } from "./bff-elevation";

const stepUp = vi.hoisted(() => ({ purposes: [] as string[] }));
vi.mock("@/lib/web-session/step-up-broker", () => ({
  withStepUp: async (purpose: string, run: () => Promise<unknown>) => {
    stepUp.purposes.push(purpose);
    return run();
  },
}));
vi.mock("@/lib/api/backend-api-client", () => ({
  backendApi: { patch: vi.fn(async () => ({ data: { success: true } })) },
}));

function backendPurposes(): string[] {
  const file = resolve(
    __dirname,
    "../../../../../backend/src/auth/web-credentials/session-elevation.policy.ts",
  );
  const text = readFileSync(file, "utf8");
  // Non-vacuous: the parsed list is the backend module's exported catalogue.
  expect(text).toMatch(/export const ELEVATION_PURPOSES = \[/);
  const list = /ELEVATION_PURPOSES = \[([^\]]*)\]/.exec(text)?.[1] ?? "";
  return [...list.matchAll(/'([A-Z_]+)'/g)].map((m) => m[1]);
}

describe("INV-AUTHZ-044 platform-scope step-up purposes in the portal", () => {
  beforeEach(() => {
    stepUp.purposes = [];
  });

  it("the portal purpose catalogue equals the backend ELEVATION_PURPOSES list", () => {
    const backend = backendPurposes();
    expect(backend).toContain("PLATFORM_TENANT_LIFECYCLE");
    expect([...BFF_ELEVATION_PURPOSES]).toEqual(backend);
  });

  it("every purpose has a step-up dialog label and the platform purposes pass input validation", () => {
    for (const purpose of BFF_ELEVATION_PURPOSES) {
      expect(STEP_UP_PURPOSE_LABELS[purpose]).toMatch(/\S/);
    }
    for (const purpose of ["PLATFORM_ROLE_GRANT", "PLATFORM_TENANT_LIFECYCLE"] as const) {
      expect(
        isBffElevationInput({
          purpose,
          password: "pw",
          factorRef: "1b2c3d4e-5f60-4a7b-8c9d-0e1f2a3b4c5d",
          code: "123456",
        }),
      ).toBe(true);
    }
  });

  it("suspending and activating a tenant requests PLATFORM_TENANT_LIFECYCLE, never the tenant-scoped purpose", async () => {
    const { suspendTenant, activateTenant } = await import("@/lib/api/platform/directory-and-reports");
    const { backendApi } = await import("@/lib/api/backend-api-client");
    const patch = vi.mocked(backendApi.patch);
    patch.mockClear();
    await expect(suspendTenant("00000000-0000-4000-8000-000000000001")).resolves.toEqual({ success: true });
    await expect(activateTenant("00000000-0000-4000-8000-000000000001")).resolves.toEqual({ success: true });
    expect(stepUp.purposes).toEqual(["PLATFORM_TENANT_LIFECYCLE", "PLATFORM_TENANT_LIFECYCLE"]);
    // The step-up wraps the exact status change it authorizes.
    expect(patch.mock.calls).toEqual([
      ["/platform/tenants/00000000-0000-4000-8000-000000000001", { status: "suspended" }],
      ["/platform/tenants/00000000-0000-4000-8000-000000000001", { status: "active" }],
    ]);
  });
});
