/** Providers for the feature-21 instant formatter (see identity-format-context.ts). */
import { useMemo, type ReactNode } from "react";
import { useTenantConfig } from "@/hooks/useTenantConfig";
import {
  IdentityFormatContext,
  makeIdentityFormatter,
  type IdentityInstantFormatter,
} from "./identity-format-context";

/** Supplies an explicit formatter (tests, or a caller that already has one). */
export function IdentityFormatProvider({
  formatter,
  children,
}: {
  formatter: IdentityInstantFormatter;
  children: ReactNode;
}) {
  return (
    <IdentityFormatContext.Provider value={formatter}>{children}</IdentityFormatContext.Provider>
  );
}

/** Supplies the tenant locale and school timezone formatter (pages). */
export function IdentityTenantFormatProvider({ children }: { children: ReactNode }) {
  const { locale } = useTenantConfig();
  const formatter = useMemo(
    () => makeIdentityFormatter(locale.code || "und", locale.timezone || undefined),
    [locale.code, locale.timezone],
  );
  return <IdentityFormatProvider formatter={formatter}>{children}</IdentityFormatProvider>;
}
