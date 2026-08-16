import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { renderHook, waitFor } from "@testing-library/react";
import type { PropsWithChildren } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  post: vi.fn(),
  patch: vi.fn(),
  audit: vi.fn(),
  requirePermission: vi.fn(),
}));

vi.mock("@/contexts/AuthContext", () => ({
  useAuth: () => ({ profile: { id: "W002-SCHOOL-ADMIN", tenant_id: "W002-TENANT" } }),
}));
vi.mock("@/lib/backend-api", () => ({ backendApi: { post: mocks.post, patch: mocks.patch } }));
vi.mock("@/lib/audit/auditLogger", () => ({ logAuditEvent: mocks.audit }));
vi.mock("@/lib/authorization/checkPermissions", () => ({ requirePermission: mocks.requirePermission }));
vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

import { useCreateDepartment, useUpdateDepartment } from "@/hooks/queries/useStaff/departments";

function wrapper({ children }: PropsWithChildren) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
  return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
}

describe("W002 department authorization boundary", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.requirePermission.mockRejectedValue(new Error("W002-RAW-SCHOOL-ADMIN-DENIAL"));
    mocks.audit.mockResolvedValue(undefined);
  });

  it("sends a school-admin create to the canonical guarded endpoint without the divergent preflight", async () => {
    mocks.post.mockResolvedValue({ data: { id: "W002-DEPARTMENT", name: "Tagged Sciences" } });
    const { result } = renderHook(() => useCreateDepartment(), { wrapper });

    await result.current.mutateAsync({ name: "Tagged Sciences", code: "W2" });

    expect(mocks.requirePermission).not.toHaveBeenCalled();
    expect(mocks.post).toHaveBeenCalledWith("/departments", { name: "Tagged Sciences", code: "W2" });
    expect(mocks.audit).toHaveBeenCalledWith(expect.objectContaining({ entityId: "W002-DEPARTMENT" }));
  });

  it("preserves update delivery while propagating a backend authorization denial", async () => {
    mocks.patch.mockRejectedValue(new Error("W002-TEACHER-403"));
    const { result } = renderHook(() => useUpdateDepartment(), { wrapper });

    await expect(result.current.mutateAsync({ id: "W002-ID", data: { name: "Denied" } }))
      .rejects.toThrow("W002-TEACHER-403");
    expect(mocks.patch).toHaveBeenCalledWith("/departments/W002-ID", { name: "Denied" });
    expect(mocks.audit).not.toHaveBeenCalled();
  });
});
