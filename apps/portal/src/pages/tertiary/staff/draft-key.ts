/** Which item a draft versions, and from which base. */
import { KEY_PATTERN } from './staff-intent';
import type { StaffChoices } from './useStaffChoices';

export interface DraftKey {
  existing: string;
  fresh: string;
}
export const NO_DRAFT_KEY: DraftKey = { existing: '', fresh: '' };

/** The key and base version a draft names; the base is the latest version read. */
export function resolveDraftKey(value: DraftKey, choices: StaffChoices) {
  const fresh = value.fresh.trim();
  const key = value.existing || fresh;
  const known = choices.items.find((c) => c.id === key);
  return {
    key,
    base: known?.version ?? 0,
    // A code already in use names an existing item: pick it instead.
    taken: !value.existing && Boolean(known),
    valid: choices.state === 'ready' && KEY_PATTERN.test(key) && key.length <= 64 && (Boolean(value.existing) || !known),
  };
}
