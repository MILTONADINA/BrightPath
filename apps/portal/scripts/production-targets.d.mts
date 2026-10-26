/** Types for the protected production identifier registry (INV-SEC-045). */
export const PRODUCTION_SUPABASE_REFS: readonly string[];
export const PRODUCTION_APPLICATION_HOSTS: readonly string[];
export const PRODUCTION_PUBLISHABLE_KEY_SHA256: readonly string[];
export const PRODUCTION_HOSTS: ReadonlySet<string>;
export function isProductionHostname(hostname: string | null | undefined): boolean;
export function mentionsProductionRef(value: string | null | undefined): boolean;
export function isProductionPublishableKey(value: string | null | undefined): boolean;
export function jwtRefClaim(token: string | null | undefined): string | undefined;
export function isProductionJwt(token: string | null | undefined): boolean;
