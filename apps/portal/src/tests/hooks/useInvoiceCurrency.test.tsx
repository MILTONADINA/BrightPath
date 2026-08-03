import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, renderHook, waitFor } from "@testing-library/react";
import type { PropsWithChildren, ReactElement } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const mockGet = vi.fn();
const authState: { profile: { tenant_id: string } | null; isLoading: boolean } = {
  profile: { tenant_id: "tenant-a" },
  isLoading: false,
};

vi.mock("@/contexts/AuthContext", () => ({
  useAuth: () => authState,
}));

vi.mock("@/lib/api/backend-api-client", () => ({
  backendApi: { get: (...args: unknown[]) => mockGet(...args) },
}));

import { useInvoiceCurrency } from "@/hooks/useInvoiceCurrency";

describe("useInvoiceCurrency", () => {
  let queryClient: QueryClient;
  let wrapper: ({ children }: PropsWithChildren) => ReactElement;

  beforeEach(() => {
    vi.clearAllMocks();
    authState.profile = { tenant_id: "tenant-a" };
    authState.isLoading = false;
    queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    });
    wrapper = ({ children }) => (
      <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
    );
  });

  it("loads and normalizes the self-scoped tenant currency", async () => {
    mockGet.mockResolvedValue({ data: { currency: "ngn" } });
    const { result } = renderHook(() => useInvoiceCurrency(true), { wrapper });

    await waitFor(() => expect(result.current.currency).toBe("NGN"));
    expect(mockGet).toHaveBeenCalledWith("/organization/settings");
    expect(result.current.currencyError).toBeNull();
  });

  it("rejects a missing currency instead of inventing a fallback", async () => {
    mockGet.mockResolvedValue({ data: {} });
    const { result } = renderHook(() => useInvoiceCurrency(true), { wrapper });

    await waitFor(() => expect(result.current.currencyError).toBeInstanceOf(Error));
    expect(result.current.currency).toBeUndefined();
  });

  it("keys cached currency by tenant identity", async () => {
    mockGet
      .mockResolvedValueOnce({ data: { currency: "NGN" } })
      .mockResolvedValueOnce({ data: { currency: "GHS" } });
    const { result, rerender } = renderHook(() => useInvoiceCurrency(true), { wrapper });
    await waitFor(() => expect(result.current.currency).toBe("NGN"));

    authState.profile = { tenant_id: "tenant-b" };
    rerender();

    await waitFor(() => expect(result.current.currency).toBe("GHS"));
    expect(mockGet).toHaveBeenCalledTimes(2);
  });

  it("masks cached currency while a reopen refresh is pending or failed", async () => {
    mockGet.mockResolvedValueOnce({ data: { currency: "KES" } });
    const { result, rerender } = renderHook(
      ({ open }) => useInvoiceCurrency(open),
      { wrapper, initialProps: { open: true } },
    );
    await waitFor(() => expect(result.current.currency).toBe("KES"));

    rerender({ open: false });
    let rejectRefresh: (reason: Error) => void = () => undefined;
    mockGet.mockImplementationOnce(() => new Promise((_, reject) => {
      rejectRefresh = reject;
    }));
    rerender({ open: true });

    await waitFor(() => expect(result.current.isCurrencyLoading).toBe(true));
    expect(result.current.currency).toBeUndefined();
    act(() => rejectRefresh(new Error("settings unavailable")));
    await waitFor(() => expect(result.current.currencyError).toBeInstanceOf(Error));
    expect(result.current.currency).toBeUndefined();
  });
});
