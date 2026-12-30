import type { LmsAssignmentAnchorInput } from "@/lib/api/lmsAssignmentModel";
import type { AnchorDraft } from "./AnchorChooser";

export const EMPTY_ANCHOR: AnchorDraft = { kind: "class_subject", course_offering_id: "", class_id: "", subject_id: "" };

/** The single anchor the body carries, or null while it is incomplete. */
export function toAnchorInput(draft: AnchorDraft): LmsAssignmentAnchorInput | null {
  if (draft.kind === "course_offering") {
    return draft.course_offering_id ? { kind: "course_offering", course_offering_id: draft.course_offering_id } : null;
  }
  return draft.class_id && draft.subject_id
    ? { kind: "class_subject", class_id: draft.class_id, subject_id: draft.subject_id }
    : null;
}
