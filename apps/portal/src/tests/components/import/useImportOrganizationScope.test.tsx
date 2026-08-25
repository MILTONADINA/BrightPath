import { renderHook, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { useImportOrganizationScope } from "@/components/import/bulk-import/useImportWizard/useImportOrganizationScope";

const mocks = vi.hoisted(() => ({
  organizations: vi.fn(),
}));

vi.mock("@/lib/services/edgeFunctionService", () => ({
  bulkImportOrganizations: () => mocks.organizations(),
}));

describe("useImportOrganizationScope", () => {
  beforeEach(() => mocks.organizations.mockReset());

  it("blocks validation until the authorized organization set is loaded", async () => {
    let resolve!: (value: unknown) => void;
    mocks.organizations.mockReturnValue(new Promise((next) => (resolve = next)));
    const { result } = renderHook(() => useImportOrganizationScope());

    expect(result.current.organizationSelectionError).toMatch(/still loading/i);
    resolve({
      organizations: [
        { id: "org-a", name: "North" },
        { id: "org-b", name: "South" },
      ],
      hasMore: false,
    });
    await waitFor(() =>
      expect(result.current.organizationSelectionError).toMatch(/select where/i),
    );
  });

  it("auto-selects the only authorized organization", async () => {
    mocks.organizations.mockResolvedValue({
      organizations: [{ id: "org-a", name: "North" }],
      hasMore: false,
    });
    const { result } = renderHook(() => useImportOrganizationScope());

    await waitFor(() => expect(result.current.organizationId).toBe("org-a"));
    expect(result.current.organizationSelectionError).toBeNull();
  });

  it("fails closed when the authorized list is incomplete", async () => {
    mocks.organizations.mockResolvedValue({
      organizations: [{ id: "org-a", name: "North" }],
      hasMore: true,
    });
    const { result } = renderHook(() => useImportOrganizationScope());

    await waitFor(() =>
      expect(result.current.organizationSelectionError).toMatch(/too many organizations/i),
    );
  });
});
