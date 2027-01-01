import type { CatalogueEntry } from '../common/release-operation-catalogue.helper';
import { RELEASE_CATALOGUE_ENTRIES } from '../release-catalogue/release-catalogue.entries';

/**
 * feature 36 J135 (PROVISIONAL): words that keep an operation outside every map:
 * sign-in and recovery, export and download, paying and disputing, cancelling,
 * withdrawing and revoking, safeguarding and safety, appeals, support. Matched
 * on the operation id and binding, so a new route of these kinds is covered.
 */
const PROTECTED_WORDS = new RegExp(
  [
    'login|logout|sign[-_]?in|sign[-_]?out|password|mfa|identity\\.|recovery',
    'export|download|retained',
    'payment|settlement|provider|billing|subscription|checkout|refund|reversal|dispute',
    'cancel|withdraw|revoke|revocation',
    'safeguard|safety|welfare|handover|diet[-_]limit|incident|quarantine',
    'appeal|support|ticket',
  ].join('|'),
  'i',
);

/**
 * The signed-in business writes of the release catalogue. A read is the school
 * reading its own data, and control-plane and machine routes are not a
 * school's requests, so neither is ever mappable.
 */
const mappable = (entry: CatalogueEntry): boolean =>
  entry.operation_class === 'BUSINESS_HTTP' &&
  entry.authentication_class === 'USER' &&
  !/^(GET|HEAD) /.test(entry.binding) &&
  !PROTECTED_WORDS.test(`${entry.catalogue_operation_id} ${entry.binding}`) &&
  entry.catalogue_operation_id.length <= 128 &&
  /^[a-z][a-z0-9_]*(\.[a-z0-9_]+)+$/.test(entry.catalogue_operation_id);

/** Feature 36 J135: the operations a map may name. */
export const MAPPABLE_OPERATIONS: readonly { value: string; name: string }[] =
  Object.freeze(
    RELEASE_CATALOGUE_ENTRIES.filter(mappable)
      .map((entry) => ({
        value: entry.catalogue_operation_id,
        name: entry.purpose,
      }))
      .sort((a, b) => (a.value < b.value ? -1 : 1)),
  );

const MAPPABLE_IDS = new Set(MAPPABLE_OPERATIONS.map((o) => o.value));

export const isMappableOperation = (id: string): boolean =>
  MAPPABLE_IDS.has(id);
