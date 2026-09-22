import React from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { renderHook, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { useBankAccounts } from "@/hooks/useBankAccounts";

const bankApi = vi.hoisted(() => ({
  fetchBankAccounts: vi.fn().mockResolvedValue([]),
}));
const auth = vi.hoisted(() => ({
  profile: { id: "user-1", tenant_id: "tenant-1" } as
    | { id: string; tenant_id: string }
    | null,
}));

vi.mock("@/lib/api/financial", () => bankApi);
vi.mock("@/contexts/AuthContext", () => ({
  useAuth: () => ({ profile: auth.profile }),
}));

function wrapper({ children }: { children: React.ReactNode }) {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return React.createElement(QueryClientProvider, { client }, children);
}

describe("useBankAccounts", () => {
  beforeEach(() => {
    auth.profile = { id: "user-1", tenant_id: "tenant-1" };
    bankApi.fetchBankAccounts.mockClear();
  });

  it("loads the canonical backend account directory for a tenant", async () => {
    const { result } = renderHook(() => useBankAccounts(), { wrapper });

    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(bankApi.fetchBankAccounts).toHaveBeenCalledTimes(1);
  });

  it("does not issue a business-data request without tenant context", () => {
    auth.profile = null;
    const { result } = renderHook(() => useBankAccounts(), { wrapper });

    expect(result.current.fetchStatus).toBe("idle");
    expect(bankApi.fetchBankAccounts).not.toHaveBeenCalled();
  });
});
