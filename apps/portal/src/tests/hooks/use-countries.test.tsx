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

  it("should merge backend presets into the complete catalog using canonical API fields", async () => {
    // Exact field shape returned by OrganizationReferenceController. The
    // lowercase id is a preset id, not the ISO country code.
    const mockData = [
      {
        id: "ke",
        country_code: "KE",
        country_name: "Kenya",
        currency: "KES",
        language: "en",
        timezone: "Africa/Nairobi",
        date_format: "DD/MM/YYYY",
        grading_system: "CBC",
      },
      {
        id: "ug",
        country_code: "UG",
        country_name: "Uganda",
        currency: "UGX",
        language: "en",
        timezone: "Africa/Kampala",
        date_format: "DD/MM/YYYY",
        grading_system: "O-Level",
      },
      {
        id: "tz",
        country_code: "TZ",
        country_name: "Tanzania",
        currency: "TZS",
        language: "sw",
        timezone: "Africa/Dar_es_Salaam",
        date_format: "DD/MM/YYYY",
        grading_system: "O-Level",
      },
      {
        id: "rw",
        country_code: "RW",
        country_name: "Rwanda",
        currency: "RWF",
        language: "en",
        timezone: "Africa/Kigali",
        date_format: "DD/MM/YYYY",
        grading_system: "S1-S6",
      },
      {
        id: "et",
        country_code: "ET",
        country_name: "Ethiopia",
        currency: "ETB",
        language: "en",
        timezone: "Africa/Addis_Ababa",
        date_format: "DD/MM/YYYY",
        grading_system: "Ethiopian",
      },
      {
        id: "ng",
        country_code: "NG",
        country_name: "Nigeria",
        currency: "NGN",
        language: "en",
        timezone: "Africa/Lagos",
        date_format: "DD/MM/YYYY",
        grading_system: "WAEC",
      },
      {
        id: "gh",
        country_code: "GH",
        country_name: "Ghana",
        currency: "GHS",
        language: "en",
        timezone: "Africa/Accra",
        date_format: "DD/MM/YYYY",
        grading_system: "WAEC",
      },
      {
        id: "za",
        country_code: "ZA",
        country_name: "South Africa",
        currency: "ZAR",
        language: "en",
        timezone: "Africa/Johannesburg",
        date_format: "DD/MM/YYYY",
        grading_system: "CAPS",
      },
    ];

    vi.mocked(tenantApi.fetchCountryPresets).mockResolvedValue(mockData);

    const { result } = renderHook(() => useCountries());

    await waitFor(() => {
      expect(result.current.isLoading).toBe(false);
    });

    expect(result.current.countries).toHaveLength(ALL_AFRICAN_COUNTRIES.length);
    expect(result.current.countries.find((country) => country.code === "KE")).toEqual({
      code: "KE",
      name: "Kenya",
      currency: "KES",
      phoneCode: "+254",
    });
    expect(result.current.countries.some((country) => country.code === "DZ")).toBe(true);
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
