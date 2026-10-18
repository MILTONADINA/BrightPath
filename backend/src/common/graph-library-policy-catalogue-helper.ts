/**
 * BPA-LIBRARY D2 — title revision, copy registration and retirement.
 *
 * Pure decisions only: no I/O, no clock, no tenant, secret or provider value.
 * Re-exported unchanged by ./graph-library-policy-helper, which documents the
 * boundary as a whole.
 */
import type { LibraryCustodyState } from './graph-library-policy-contract-helper';

// ---------------------------------------------------------------------------
// Catalogue: a title is bibliographic only.
// ---------------------------------------------------------------------------

export const TITLE_BIBLIOGRAPHIC_FIELDS = [
  'title',
  'author',
  'isbn',
  'publisher',
  'publication_year',
  'edition',
  'category',
  'subject',
  'language',
] as const;

export interface TitleRevisionEffects {
  readonly createsCopy: false;
  readonly createsLicence: false;
  readonly touchesLoans: false;
  readonly touchesReservations: false;
  readonly changesAvailability: false;
}

export type TitleRevisionPlan =
  | { ok: true; fields: string[]; effects: TitleRevisionEffects }
  | { ok: false; reason: 'EMPTY' | 'NON_BIBLIOGRAPHIC'; forbidden: string[] };

/** A revision may write bibliographic fields only (FR-011). */
export function planTitleRevision(
  patch: Readonly<Record<string, unknown>>,
): TitleRevisionPlan {
  const keys = Object.keys(patch).filter((key) => patch[key] !== undefined);
  const allowed = new Set<string>(TITLE_BIBLIOGRAPHIC_FIELDS);
  const forbidden = keys.filter((key) => !allowed.has(key));
  if (forbidden.length > 0) {
    return { ok: false, reason: 'NON_BIBLIOGRAPHIC', forbidden };
  }
  if (keys.length === 0) return { ok: false, reason: 'EMPTY', forbidden: [] };
  return {
    ok: true,
    fields: keys,
    effects: {
      createsCopy: false,
      createsLicence: false,
      touchesLoans: false,
      touchesReservations: false,
      changesAvailability: false,
    },
  };
}

// ---------------------------------------------------------------------------
// Copies.
// ---------------------------------------------------------------------------

const COPY_IDENTIFIER = /^[A-Z0-9][A-Z0-9._/-]{0,63}$/;

/** Copy identifiers are compared case-insensitively; the stored form is upper-case. */
export function normalizeCopyIdentifier(raw: string): string | null {
  const identifier = raw.trim().toUpperCase();
  return COPY_IDENTIFIER.test(identifier) ? identifier : null;
}

export type CopyRegistrationPlan =
  | { ok: true; identifier: string }
  | {
      ok: false;
      reason:
        | 'IDENTIFIER_INVALID'
        | 'TITLE_NOT_FOUND'
        | 'WRONG_SCHOOL'
        | 'DUPLICATE_IDENTIFIER';
      identifier?: string;
    };

export function planCopyRegistration(input: {
  callerOrganizationId: string;
  requestedOrganizationId?: string | null;
  titleOrganizationId: string | null;
  identifier: string;
  existingIdentifiers: ReadonlySet<string>;
}): CopyRegistrationPlan {
  const identifier = normalizeCopyIdentifier(input.identifier);
  if (identifier === null) return { ok: false, reason: 'IDENTIFIER_INVALID' };
  if (input.titleOrganizationId === null) {
    return { ok: false, reason: 'TITLE_NOT_FOUND' };
  }
  const requested = input.requestedOrganizationId ?? input.callerOrganizationId;
  if (
    requested !== input.callerOrganizationId ||
    input.titleOrganizationId !== input.callerOrganizationId
  ) {
    return { ok: false, reason: 'WRONG_SCHOOL' };
  }
  if (input.existingIdentifiers.has(identifier)) {
    return { ok: false, reason: 'DUPLICATE_IDENTIFIER', identifier };
  }
  return { ok: true, identifier };
}

export type CopyRetirementPlan =
  | { ok: true; from: LibraryCustodyState; closesLoan: false }
  | { ok: false; reason: 'ALREADY_RETIRED' | 'OPEN_LOAN' | 'RESERVED' };

/** Retirement never closes an outstanding loan or hides a live reservation. */
export function planCopyRetirement(input: {
  custodyState: LibraryCustodyState;
  hasOpenLoan: boolean;
}): CopyRetirementPlan {
  if (input.custodyState === 'RETIRED') {
    return { ok: false, reason: 'ALREADY_RETIRED' };
  }
  if (input.hasOpenLoan || input.custodyState === 'ON_LOAN') {
    return { ok: false, reason: 'OPEN_LOAN' };
  }
  if (input.custodyState === 'RESERVED') {
    return { ok: false, reason: 'RESERVED' };
  }
  return { ok: true, from: input.custodyState, closesLoan: false };
}
