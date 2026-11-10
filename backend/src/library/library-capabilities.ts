/**
 * FR-007 (BP-GLOBAL-AC-013): the library.* operation/capability vocabulary is
 * defined once here and published through the backend OpenAPI document. It
 * lists the mutation authorities named by the feature-23 target operations
 * (API Requirements table). Audit event names (library.loan.committed and
 * similar) are not capabilities and are excluded.
 *
 * No library operation is enabled by a release profile (FR-005), so these
 * entries grant no access by themselves; each one still needs its route, its
 * release admission and its applicability disposition.
 */
export const LIBRARY_CAPABILITIES = [
  'library.catalogue.write',
  'library.copy.write',
  'library.licence.write',
  'library.reserve',
  'library.loan.commit',
  'library.return.record',
  'library.loss.record',
  'library.loss.review',
  'library.fine.assess',
  'library.fine.decide-appeal',
] as const;

export type LibraryCapability = (typeof LIBRARY_CAPABILITIES)[number];
