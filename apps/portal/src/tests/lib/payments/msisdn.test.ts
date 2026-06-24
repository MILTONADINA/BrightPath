import { describe, it, expect } from "vitest";
import {
  resolveDialingCode,
  normalizeMsisdn,
  countryNameForCurrency,
  DEFAULT_DIALING_CODE,
} from "@/lib/payments/msisdn";

describe("resolveDialingCode", () => {
  it("prefers an explicit ISO country code", () => {
    expect(resolveDialingCode("UGX", "GH")).toBe("233");
  });

  it("resolves single-country currencies", () => {
    expect(resolveDialingCode("UGX")).toBe("256");
    expect(resolveDialingCode("GHS")).toBe("233");
    expect(resolveDialingCode("ZMW")).toBe("260");
    expect(resolveDialingCode("KES")).toBe("254");
    expect(resolveDialingCode("ZAR")).toBe("27");
  });

  it("resolves shared CFA zones to their largest mobile-money market", () => {
    expect(resolveDialingCode("XAF")).toBe("237"); // Cameroon
    expect(resolveDialingCode("XOF")).toBe("225"); // Côte d'Ivoire
  });

  it("is case-insensitive", () => {
    expect(resolveDialingCode("ghs")).toBe("233");
    expect(resolveDialingCode("ugx", "gh")).toBe("233");
  });

  it("falls back to the default for unknown currency", () => {
    expect(resolveDialingCode("ZZZ")).toBe(DEFAULT_DIALING_CODE);
    expect(resolveDialingCode(null)).toBe(DEFAULT_DIALING_CODE);
    expect(resolveDialingCode(undefined)).toBe(DEFAULT_DIALING_CODE);
  });
});

describe("normalizeMsisdn", () => {
  it("replaces a leading 0 with the dialing code (Uganda)", () => {
    const r = normalizeMsisdn("0712345678", "256");
    expect(r.ok).toBe(true);
    expect(r.msisdn).toBe("256712345678");
  });

  it("prepends the dialing code to a bare national number (Ghana)", () => {
    const r = normalizeMsisdn("241234567", "233");
    expect(r.ok).toBe(true);
    expect(r.msisdn).toBe("233241234567");
  });

  it("does NOT prepend Uganda's code to a Ghana number", () => {
    const r = normalizeMsisdn("0241234567", "233");
    expect(r.ok).toBe(true);
    expect(r.msisdn).toBe("233241234567");
    expect(r.msisdn?.startsWith("256")).toBe(false);
  });

  it("accepts an already-MSISDN-formatted number", () => {
    const r = normalizeMsisdn("233241234567", "233");
    expect(r.ok).toBe(true);
    expect(r.msisdn).toBe("233241234567");
  });

  it("strips a leading + and whitespace", () => {
    const r = normalizeMsisdn("+233 24 123 4567", "233");
    expect(r.ok).toBe(true);
    expect(r.msisdn).toBe("233241234567");
  });

  it("rejects empty input", () => {
    const r = normalizeMsisdn("", "256");
    expect(r.ok).toBe(false);
    expect(r.error).toMatch(/required/i);
  });

  it("rejects non-numeric input", () => {
    const r = normalizeMsisdn("07abc", "256");
    expect(r.ok).toBe(false);
    expect(r.error).toMatch(/digits only/i);
  });

  it("rejects a too-short national number", () => {
    const r = normalizeMsisdn("012", "256");
    expect(r.ok).toBe(false);
    expect(r.error).toMatch(/valid phone number/i);
  });

  it("rejects a too-long national number", () => {
    const r = normalizeMsisdn("01234567890123", "256");
    expect(r.ok).toBe(false);
    expect(r.error).toMatch(/valid phone number/i);
  });
});

describe("countryNameForCurrency", () => {
  it("maps a currency to a country name", () => {
    expect(countryNameForCurrency("GHS")).toBe("Ghana");
    expect(countryNameForCurrency("UGX")).toBe("Uganda");
  });

  it("returns null for unknown/empty currency", () => {
    expect(countryNameForCurrency(null)).toBeNull();
    expect(countryNameForCurrency("ZZZ")).toBeNull();
  });
});
