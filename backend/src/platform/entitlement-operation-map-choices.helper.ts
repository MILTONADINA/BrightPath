import { RELEASE_CATALOGUE_ENTRIES } from '../release-catalogue/release-catalogue.entries';

/**
 * Feature 36 J135: the operations a map may name. A suspension narrows a
 * school's own requests, so only the catalogue's signed-in business routes are
 * offered; control-plane and machine routes never are.
 */
export const MAPPABLE_OPERATIONS: readonly { value: string; name: string }[] =
  Object.freeze(
    RELEASE_CATALOGUE_ENTRIES.filter(
      (entry) =>
        entry.operation_class === 'BUSINESS_HTTP' &&
        entry.authentication_class === 'USER' &&
        entry.catalogue_operation_id.length <= 128 &&
        /^[a-z][a-z0-9_]*(\.[a-z0-9_]+)+$/.test(entry.catalogue_operation_id),
    )
      .map((entry) => ({
        value: entry.catalogue_operation_id,
        name: entry.purpose,
      }))
      .sort((a, b) => (a.value < b.value ? -1 : 1)),
  );

const MAPPABLE_IDS = new Set(MAPPABLE_OPERATIONS.map((o) => o.value));

export const isMappableOperation = (id: string): boolean =>
  MAPPABLE_IDS.has(id);
