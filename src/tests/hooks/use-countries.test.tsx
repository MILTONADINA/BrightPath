import { renderHook, waitFor } from "@testing-library/react";
import { describe, it, expect, vi, beforeEach } from "vitest";
import { useCountries } from "@/hooks/useCountries";
import { ALL_AFRICAN_COUNTRIES } from "@/lib/constants/countries";
import * as tenantApi from "@/lib/api/tenant";

// Mock the tenant API
vi.mock("@/lib/api/tenant");

describe("useCountries", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("should return initial hardcoded countries while loading", () => {
    // Mock a slow API call
    vi.mocked(tenantApi.fetchCountryPresets).mockImplementation(
      () => new Promise(() => {}) // Never resolves
    );

    const { result } = renderHook(() => useCountries());
    expect(result.current.isLoading).toBe(true);
    expect(result.current.countries).toEqual(
      expect.arrayContaining(ALL_AFRICAN_COUNTRIES as unknown[])
    );
  });

  it("should fetch and set countries from backend API", async () => {
    // Mock data matching actual API response structure
    const mockData = [
      {
        id: "KE",
        name: "Kenya",
        currency: "KES",
        phone_prefix: "+254",
        country_code: "KE",
        country_name: "Kenya",
        language: "en",
        timezone: "Africa/Nairobi",
        date_format: "DD/MM/YYYY"
      },
      {
        id: "NG",
        name: "Nigeria",
        currency: "NGN",
        phone_prefix: "+234",
        country_code: "NG",
        country_name: "Nigeria",
        language: "en",
        timezone: "Africa/Lagos",
        date_format: "DD/MM/YYYY"
      },
    ];

    vi.mocked(tenantApi.fetchCountryPresets).mockResolvedValue(mockData);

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
    vi.mocked(tenantApi.fetchCountryPresets).mockRejectedValue(
      new Error("Network error")
    );

    const { result } = renderHook(() => useCountries());

    await waitFor(() => {
      expect(result.current.isLoading).toBe(false);
    });

    expect(result.current.error).toBeTruthy();
    // Should still have default countries (ALL_AFRICAN_COUNTRIES as fallback)
    expect(result.current.countries.length).toBeGreaterThan(0);
    expect(result.current.countries).toEqual(ALL_AFRICAN_COUNTRIES);
  });
});
