import { useRef } from 'react';

export type Family = 'lms_external_resource_registry' | 'lms_transfer_limits';

export interface Entry {
  host?: string;
  path_prefix?: string;
  alternative_url?: string | null;
  allow_subdomains?: boolean;
  redirect_policy?: string;
  tracking_params_allowed?: boolean;
  age_safety_status?: string;
  accessibility_status?: string;
  link_status?: string;
  link_checked_at?: string;
  category?: string;
  limit_bytes?: number;
  resumable_approved?: boolean;
  evidence_ref?: string;
}

export interface GovernanceDraft {
  id: string;
  draftNo: number;
  baseVersion: number;
  state: 'published' | 'withdrawn';
  status: 'waiting' | 'returned' | 'approved' | 'superseded';
  reason: string;
  returnReason: string | null;
  effectiveTo: string;
  entries: Entry[];
  currentEntries: Entry[];
}

export interface GovernancePage {
  items: GovernanceDraft[];
  nextBefore: number | null;
  publishedVersion: number;
}

export const describe = (entry: Entry): string =>
  entry.host
    ? [
        `${entry.host}${entry.path_prefix ?? ''}`,
        `age check ${entry.age_safety_status}`,
        `accessibility ${entry.accessibility_status}`,
        `link ${entry.link_status}`,
        entry.alternative_url ? `alternative ${entry.alternative_url}` : '',
      ].filter(Boolean).join(' · ')
    : `${entry.category}: ${entry.limit_bytes} bytes`;

export const emptyEntry = (): Entry => ({
  host: '',
  path_prefix: '/',
  allow_subdomains: false,
  redirect_policy: 'none',
  tracking_params_allowed: false,
  age_safety_status: 'unreviewed',
  accessibility_status: 'unreviewed',
  link_status: 'unavailable',
  link_checked_at: new Date().toISOString(),
  alternative_url: null,
});

/**
 * One intent id for one content: it survives a step-up, a lost answer and an
 * edit that is undone.
 */
export function useIntent() {
  const ids = useRef(new Map<string, string>());
  return (content: unknown): string => {
    const key = JSON.stringify(content);
    const known = ids.current.get(key);
    if (known) return known;
    const id = crypto.randomUUID();
    ids.current.set(key, id);
    return id;
  };
}
