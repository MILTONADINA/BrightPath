/**
 * Clinical portal paths (Feature 07). Mounted under `/nurse` only while the
 * release gate admits a clinical operation (FR-009). No navigation entry links
 * here; the dedicated clinical area is reachable only with a clinical
 * capability once a profile enables it (UX Content, Design system).
 */

export const CLINICAL_ROUTE_SEGMENTS = {
  encounters: 'clinical/encounters',
  encounterDetail: 'clinical/encounters/:encounterId',
  medicationOrderNew: 'clinical/medication-orders/new',
  medicationAdministration: 'clinical/medication-orders/:orderId/administrations/new',
} as const;

export const clinicalPaths = {
  encounters: () => '/nurse/clinical/encounters',
  encounterDetail: (id: string) => `/nurse/clinical/encounters/${encodeURIComponent(id)}`,
  medicationOrderNew: () => '/nurse/clinical/medication-orders/new',
  medicationAdministration: (orderId: string) =>
    `/nurse/clinical/medication-orders/${encodeURIComponent(orderId)}/administrations/new`,
};

/** RFC 4122 UUID shape; used to refuse a malformed id before any request. */
export const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export function isUuid(value: string | null | undefined): value is string {
  return typeof value === 'string' && UUID_PATTERN.test(value.trim());
}
