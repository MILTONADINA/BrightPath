import type {
  AlumniDirectoryEntry,
  AlumniDirectoryFilterField,
  AlumniDirectoryFilters,
} from '@/lib/api/alumni-directory';

export const DIRECTORY_TARGET_SX = { minHeight: 48, minWidth: 48 } as const;

/** Microcopy from the spec (Screen Requirements, UX Content). */
export const DIRECTORY_TEXT = {
  limited: 'Results are limited by privacy settings',
  empty: 'No alumni match the filters you are allowed to use',
  privacy:
    'You only see alumni who chose to share their details with school staff for the alumni directory, and only the details they chose to share. Contact details are never shown or searchable here.',
  offline:
    'The alumni directory needs a connection. You are offline, and no directory information is kept on this device. Reconnect to search.',
  stale:
    'These results may be out of date, so they are hidden. Refresh to see results under the current privacy settings.',
  loading: 'Loading alumni directory',
  denied: 'The alumni directory is not available to you.',
  noFilters:
    'Filters are not available for your access. You can still browse the alumni shared with you.',
} as const;

/** Human labels for the closed DTO field vocabulary. */
const FIELD_LABEL: Record<string, string> = {
  NAME: 'Name',
  GRADUATION_YEAR: 'Graduation year',
  PROGRAMME: 'Programme',
  INDUSTRY: 'Industry',
  EMPLOYER: 'Employer',
  LOCATION_COUNTRY: 'Country',
  MENTORSHIP_AVAILABILITY: 'Mentorship',
};

/** Field keys that are never rendered even if a server ever sent them (FR-002). */
const CONTACT_KEY = /email|phone|mobile|address|contact/i;

export function directoryFieldLabel(key: string): string {
  return FIELD_LABEL[key] ?? 'Other detail';
}

function valueText(key: string, value: string | null): string {
  if (value === null || value.trim() === '') return 'Not provided';
  if (key === 'MENTORSHIP_AVAILABILITY') {
    return value === 'AVAILABLE' ? 'Available to mentor' : 'Not available to mentor';
  }
  return value;
}

/**
 * Only the fields the server returned, minus the name (shown as the title),
 * in the server's vocabulary order. Unknown keys are labelled generically so
 * a new published field is never silently dropped or given a guessed meaning;
 * contact-like keys are dropped outright.
 */
export function visibleFieldRows(entry: AlumniDirectoryEntry): { key: string; label: string; text: string }[] {
  const order = Object.keys(FIELD_LABEL);
  return Object.entries(entry.fields)
    .filter(([key]) => key !== 'NAME' && !CONTACT_KEY.test(key))
    .sort(([a], [b]) => {
      const ia = order.indexOf(a);
      const ib = order.indexOf(b);
      return (ia < 0 ? order.length : ia) - (ib < 0 ? order.length : ib);
    })
    .map(([key, value]) => ({ key, label: directoryFieldLabel(key), text: valueText(key, value) }));
}

export function entryTitle(entry: AlumniDirectoryEntry): string {
  const name = entry.fields.NAME;
  return typeof name === 'string' && name.trim() ? name : 'Name not shared';
}

/**
 * Filter fields the server says this caller may use. AlumniDirectoryPageDto
 * declares no allowed-filter signal today, so this is always empty: deny by
 * default. Never fall back to a hard-coded field list (it could offer a field
 * the caller holds no grant for). See .git/p5-stage/portal-directory/notes.md.
 */
export function allowedFiltersFromServer(): AlumniDirectoryFilterField[] {
  return [];
}

/** Drop every filter the caller is not allowed to use before sending. */
export function pruneFilters(
  filters: AlumniDirectoryFilters,
  allowed: readonly AlumniDirectoryFilterField[],
): AlumniDirectoryFilters {
  const out: AlumniDirectoryFilters = {};
  for (const field of allowed) {
    const values = filters[field];
    if (values?.length) out[field] = values;
  }
  return out;
}
