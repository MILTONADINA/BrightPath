/**
 * In-memory working copies of draft slot sets, so switching tabs does not lose
 * unsaved edits. Nothing is written to browser storage (CLAUDE.md rule 6: admin
 * portal caching needs separate approval), and a page reload forgets everything.
 *
 * The backend exposes no "list the draft's slots" read, so a draft saved in an
 * earlier session cannot be shown slot by slot here; the editor then locks editing
 * instead of guessing (a whole-set replace would silently drop the unseen slots).
 */
import type { TimetableDraftSlotInput } from '@/hooks/useTimetableDraft';

export interface DraftWorkingCopy {
  slots: TimetableDraftSlotInput[];
  /** Revision these slots were last saved as; null while there are unsaved edits. */
  syncedRevision: number | null;
}

const copies = new Map<string, DraftWorkingCopy>();

export function readWorkingCopy(draftId: string): DraftWorkingCopy | undefined {
  return copies.get(draftId);
}

export function writeWorkingCopy(draftId: string, copy: DraftWorkingCopy): void {
  copies.set(draftId, { slots: [...copy.slots], syncedRevision: copy.syncedRevision });
}

export function dropWorkingCopy(draftId: string): void {
  copies.delete(draftId);
}

/** Test seam. */
export function resetWorkingCopies(): void {
  copies.clear();
}

/**
 * The slots the editor may show for a draft, or null when they are not known in
 * this session. A copy synced at another revision is stale (someone else saved).
 */
export function resolveWorkingSlots(
  draftId: string,
  serverRevision: number,
  serverSlotCount: number,
): { slots: TimetableDraftSlotInput[] | null; dirty: boolean } {
  const copy = copies.get(draftId);
  if (copy && copy.syncedRevision === null) return { slots: copy.slots, dirty: true };
  if (copy && copy.syncedRevision === serverRevision) return { slots: copy.slots, dirty: false };
  if (serverSlotCount === 0) return { slots: [], dirty: false };
  return { slots: null, dirty: false };
}
