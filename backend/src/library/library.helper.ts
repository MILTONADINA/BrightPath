/**
 * BPA-LIBRARY (feature 23) D3 server primitives.
 *
 * Shared infrastructure for the library custody model plus the catalogue
 * (title / copy / licence) and loss operations. Reservations, loans and returns
 * live in library-reservation-cancel.helper.ts and library-return.helper.ts, fines
 * and appeals in library-fine-transitions.helper.ts; all of them are small
 * functions over a PrismaService so the services stay thin.
 *
 * Invariants every function here keeps (CLAUDE.md rules 5 and 8):
 *  - Prisma runs as service_role and bypasses RLS, so EVERY query carries an
 *    explicit tenant predicate and the caller's school predicate; a client
 *    supplied scope is never authority and a foreign id is a uniform 404.
 *  - Every mutation is durable-idempotent (`runLibraryIntent`): a retry with
 *    the same intent returns the first effect; the same intent with another
 *    request is a conflict.
 *  - Every custody change is a compare-and-set on (state, version) that appends
 *    exactly one transition; the loser of a race is kept as CONFLICTED.
 *  - Availability is derived by counting copies; no counter exists.
 */

export * from './library-core.helper';
// appendTransition is shared by the pieces only; it is not part of this surface.
export {
  COPY_UNAVAILABLE_MESSAGE,
  casCopyTransition,
  casLicenceVersion,
  recordCustodyConflict,
} from './library-custody.helper';
export type { CopyRow } from './library-custody.helper';
export * from './library-views.helper';
export * from './library-title.helper';
export * from './library-copy.helper';
export * from './library-licence.helper';
export * from './library-loss.helper';
