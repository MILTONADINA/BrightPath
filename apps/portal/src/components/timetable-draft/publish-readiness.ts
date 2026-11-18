/**
 * Whether the Publish action may be offered, and the visible reason when not
 * (FR-009, FR-012: publication is a deliberate step that needs a passing validation).
 * The server re-validates at commit; this only decides what the button says.
 */
import type { TimetableDraftView } from '@/hooks/useTimetableDraft';

export interface PublishReadinessInput {
  draft: Pick<TimetableDraftView, 'state' | 'valid' | 'errors' | 'slot_count'> | null;
  unsavedChanges: boolean;
  conflict: boolean;
  busy: boolean;
  published: boolean;
}

export type PublishReadiness = { ready: true } | { ready: false; reason: string };

export function publishReadiness(input: PublishReadinessInput): PublishReadiness {
  const { draft } = input;
  if (input.published) return { ready: false, reason: 'This draft has been published.' };
  if (!draft) return { ready: false, reason: 'Create or open a draft first.' };
  if (input.conflict) {
    return { ready: false, reason: 'The draft changed elsewhere. Reload it before publishing.' };
  }
  if (input.unsavedChanges) {
    return { ready: false, reason: 'Save your changes and validate again before publishing.' };
  }
  if (draft.slot_count === 0) return { ready: false, reason: 'Add slots before publishing.' };
  if (draft.errors.length > 0) {
    return {
      ready: false,
      reason: `Validation found ${draft.errors.length} problem${draft.errors.length === 1 ? '' : 's'}. Fix them and validate again.`,
    };
  }
  if (draft.state !== 'validated' || !draft.valid) {
    return { ready: false, reason: 'Validate the draft before publishing.' };
  }
  if (input.busy) return { ready: false, reason: 'Please wait for the current action to finish.' };
  return { ready: true };
}
