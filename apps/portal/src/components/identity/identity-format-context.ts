/**
 * Instant formatting for feature-21 screens through the existing locale
 * formatter (`@/lib/format`), in the school locale and timezone from the
 * canonical tenant config. No Western date order is assumed; when the locale
 * is undetermined the platform default is used.
 */
import { createContext, useContext } from "react";
import { formatDate } from "@/lib/format";

export type IdentityInstantFormatter = (iso: string) => string;

export function makeIdentityFormatter(
  localeCode: string,
  timeZone?: string,
): IdentityInstantFormatter {
  return (iso: string) => {
    const date = new Date(iso);
    if (Number.isNaN(date.getTime())) return iso;
    try {
      return formatDate(date, localeCode, {
        dateStyle: "medium",
        timeStyle: "short",
        ...(timeZone ? { timeZone } : {}),
      });
    } catch {
      return formatDate(date, "und", { dateStyle: "medium", timeStyle: "short" });
    }
  };
}

export const IdentityFormatContext = createContext<IdentityInstantFormatter>(
  makeIdentityFormatter("und"),
);

export function useIdentityInstant(): IdentityInstantFormatter {
  return useContext(IdentityFormatContext);
}
