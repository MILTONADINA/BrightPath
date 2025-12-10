import { renderHook, waitFor } from "@testing-library/react";
import { describe, it, expect, vi, beforeEach } from "vitest";
import { useCountries } from "@/hooks/use-countries";
import { supabase } from "@/integrations/supabase/client";
import { ALL_AFRICAN_COUNTRIES } from "@/lib/constants/countries";

// Mock Supabase client
vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    from: vi.fn(() => ({
      select: vi.fn(() => ({
        order: vi.fn(),
      })),
    })),
  },
}));

describe("useCountries", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("should return initial hardcoded countries while loading", () => {
    const { result } = renderHook(() => useCountries());
    expect(result.current.isLoading).toBe(true);
    expect(result.current.countries).toEqual(
      expect.arrayContaining(ALL_AFRICAN_COUNTRIES)
    );
  });

  it("should fetch and set countries from supabase", async () => {
    const mockData = [
      {
        country_code: "KE",
        name: "Kenya",
        currency: "KES",
        phone_prefix: "+254",
      },
      {
        country_code: "NG",
        name: "Nigeria",
        currency: "NGN",
        phone_prefix: "+234",
      },
    ];

    const selectMock = vi.fn().mockReturnValue({
      order: vi.fn().mockResolvedValue({ data: mockData, error: null }),
    });

    vi.mocked(supabase.from).mockReturnValue({
      select: selectMock,
    });

    const { result } = renderHook(() => useCountries());

    await waitFor(() => {
      expect(result.current.isLoading).toBe(false);
    });

    expect(result.current.countries).toHaveLength(2);
    expect(result.current.countries[0]).toEqual({
      code: "KE",
      name: "Kenya",
      currency: "KES",
      phoneCode: "+254",
    });
  });

  it("should handle fetch errors gracefully and keep default data", async () => {
    const selectMock = vi.fn().mockReturnValue({
      order: vi
        .fn()
        .mockResolvedValue({ data: null, error: new Error("Network error") }),
    });

    vi.mocked(supabase.from).mockReturnValue({
      select: selectMock,
    });

    const { result } = renderHook(() => useCountries());

    await waitFor(() => {
      expect(result.current.isLoading).toBe(false);
    });

    expect(result.current.error).toBeTruthy();
    // Should still have default countries
    expect(result.current.countries.length).toBeGreaterThan(0);
  });
});
