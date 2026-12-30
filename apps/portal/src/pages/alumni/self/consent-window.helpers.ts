import type { ConsentWindow } from '@/lib/api/alumni-self';
import type { WindowDraft } from './ConsentWindowFields';

export function windowOf(draft: WindowDraft): ConsentWindow | null {
  if (!draft.start || !draft.end || draft.end <= draft.start) return null;
  return {
    audience: draft.audience,
    window_start: new Date(`${draft.start}T00:00:00Z`).toISOString(),
    window_end: new Date(`${draft.end}T23:59:59Z`).toISOString(),
  };
}

export const EMPTY_WINDOW: WindowDraft = { audience: 'STAFF', start: '', end: '' };
