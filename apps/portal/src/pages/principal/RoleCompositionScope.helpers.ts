import type { CompositionDraft } from "./RoleCompositionScope";

/** Drops anything the server did not offer, so a stale draft can never submit it. */
export function delegableOnly(draft: CompositionDraft, offered: readonly string[]): CompositionDraft {
  return { ...draft, operations: draft.operations.filter((o) => offered.includes(o)) };
}
