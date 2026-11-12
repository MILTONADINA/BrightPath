/**
 * Status presentation for a country profile version (FR-008, FR-009).
 *
 * The catalogue states are PROPOSAL, EVIDENCED and RETIRED. Any other value
 * (including a forged or legacy "ENABLED") is treated as unrecognised and
 * not usable: the portal never shows a profile as enabled, because activation
 * belongs to the signed release profile (ADR-007), not to the catalogue.
 */
import { COPY } from './copy';
import { COUNTRY_PROFILE_STATUSES, type CountryProfileStatus } from './types';

export type ChipColor = 'success' | 'default' | 'warning';

export interface StatusPresentation {
  /** Short chip text. Never contains the word "enabled". */
  chip: string;
  statement: string;
  color: ChipColor;
  /** Only an EVIDENCED profile may be selected for a school. */
  selectable: boolean;
}

export function isKnownStatus(status: string): status is CountryProfileStatus {
  return (COUNTRY_PROFILE_STATUSES as readonly string[]).includes(status);
}

export function presentStatus(status: string): StatusPresentation {
  if (!isKnownStatus(status)) {
    return { chip: 'Not available', statement: COPY.profileStatusUnknown, color: 'warning', selectable: false };
  }
  switch (status) {
    case 'EVIDENCED':
      return { chip: 'EVIDENCED', statement: COPY.profileStatusEvidenced, color: 'success', selectable: true };
    case 'PROPOSAL':
      return { chip: 'PROPOSAL', statement: COPY.profileStatusProposal, color: 'default', selectable: false };
    case 'RETIRED':
      return { chip: 'RETIRED', statement: COPY.profileStatusRetired, color: 'warning', selectable: false };
  }
}

/** Only EVIDENCED profiles are offered for selection (API: PUT requires EVIDENCED). */
export function isSelectableStatus(status: string): boolean {
  return presentStatus(status).selectable;
}
