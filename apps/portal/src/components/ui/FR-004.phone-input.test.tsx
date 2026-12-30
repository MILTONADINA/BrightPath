/**
 * FR-004 (BP-LOCALE-CONTACT-001): the shared PhoneInput has no national
 * default. The dial code comes from the caller or the tenant's selected
 * country profile; with neither, nothing is assumed (no Kenyan fallback).
 */
import { readFileSync } from "node:fs";
import path from "node:path";
import { render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ThemeProvider as MuiThemeProvider } from "@mui/material/styles";
import { lightTheme } from "@/theme/muiTheme";
import { PhoneInput } from "@/components/ui/phone-input";
import { dialCodeForCountry } from "@/components/ui/phone-input.helpers";

const { COUNTRIES, profileHook } = vi.hoisted(() => ({
  COUNTRIES: [
    { code: "KE", name: "Kenya", currency: "KES", phoneCode: "+254" },
    { code: "GH", name: "Ghana", currency: "GHS", phoneCode: "+233" },
    { code: "NG", name: "Nigeria", currency: "NGN", phoneCode: "+234" },
    { code: "EG", name: "Egypt", currency: "EGP", phoneCode: "+20" },
  ],
  profileHook: vi.fn(),
}));

vi.mock("@/hooks/useCountries", () => ({
  useCountries: () => ({ countries: COUNTRIES, isLoading: false, error: null }),
}));

vi.mock("@/features/country-profiles/hooks", () => ({
  useTenantCountryProfile: () => profileHook(),
}));

const selectionFor = (countryCode: string | null) => ({
  data: countryCode
    ? { profile: { country_code: countryCode, version: "1", name: "fixture", status: "EVIDENCED" } }
    : { profile: null },
});

const renderInput = (node: React.ReactElement) =>
  render(<MuiThemeProvider theme={lightTheme}>{node}</MuiThemeProvider>);

describe("FR-004 PhoneInput takes its dial code from the caller or the country profile", () => {
  beforeEach(() => {
    profileHook.mockReset();
  });

  it("uses the selected country profile when the caller gives no dial code", () => {
    profileHook.mockReturnValue(selectionFor("GH"));
    renderInput(<PhoneInput id="p" />);
    expect(screen.getByText("GH +233")).toBeInTheDocument();
    expect(screen.queryByText("KE +254")).not.toBeInTheDocument();
  });

  it("assumes no country when neither caller nor profile names one", () => {
    profileHook.mockReturnValue(selectionFor(null));
    renderInput(<PhoneInput id="p" />);
    expect(screen.queryByText("KE +254")).not.toBeInTheDocument();
    expect(screen.getByText("Code")).toBeInTheDocument();
  });

  it("assumes no country while the profile read is pending or failed", () => {
    profileHook.mockReturnValue({ data: undefined });
    renderInput(<PhoneInput id="p" />);
    expect(screen.queryByText(/\+254/)).not.toBeInTheDocument();
  });

  it("prefers the caller's dial code and does not read the profile", () => {
    renderInput(<PhoneInput id="p" countryCode="+234" />);
    expect(screen.getByText("NG +234")).toBeInTheDocument();
    expect(profileHook).not.toHaveBeenCalled();
  });

  it("maps an alpha-2 profile code to its dial code without a fallback", () => {
    expect(dialCodeForCountry(COUNTRIES, "eg")).toBe("+20");
    expect(dialCodeForCountry(COUNTRIES, "ZZ")).toBe("");
    expect(dialCodeForCountry(COUNTRIES, null)).toBe("");
  });

  it("hard-codes no national dial code or pattern in the component source", () => {
    const source = readFileSync(path.resolve(__dirname, "phone-input.tsx"), "utf8");
    const code = source.replace(/\/\*[\s\S]*?\*\//g, "").replace(/\/\/.*$/gm, "");
    expect(code).not.toMatch(/\+\d{1,3}/);
    expect(code).not.toMatch(/new RegExp|\\d\{/);
  });
});
