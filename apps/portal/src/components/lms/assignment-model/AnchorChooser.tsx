/**
 * Feature 65 / FR-001: the anchor chooser. It offers exactly one anchor kind at a time,
 * a course offering OR one class plus subject pair. The option lists come from backend
 * reads that are already scoped to the caller's school; the server re-derives the school
 * from the anchor and refuses a cross-school pair (ASSIGNMENT_ANCHOR_INVALID).
 */
import { useQuery } from "@tanstack/react-query";
import FormControl from "@mui/material/FormControl";
import FormControlLabel from "@mui/material/FormControlLabel";
import FormLabel from "@mui/material/FormLabel";
import MenuItem from "@mui/material/MenuItem";
import Radio from "@mui/material/Radio";
import RadioGroup from "@mui/material/RadioGroup";
import Stack from "@mui/material/Stack";
import TextField from "@mui/material/TextField";
import { fetchCourseOfferingPage } from "@/lib/api/course-offering-api";
import { fetchClasses } from "@/lib/api/classes";
import { getSubjectCatalog } from "@/lib/subjects";
import type { LmsAssignmentAnchorInput } from "@/lib/api/lmsAssignmentModel";
import { TOUCH_TARGET_SX } from "./LmsModelStates";

export type AnchorKind = LmsAssignmentAnchorInput["kind"];

export interface AnchorDraft {
  kind: AnchorKind;
  course_offering_id: string;
  class_id: string;
  subject_id: string;
}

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

interface Props {
  value: AnchorDraft;
  onChange: (next: AnchorDraft) => void;
  disabled?: boolean;
}

export function AnchorChooser({ value, onChange, disabled }: Props) {
  const offerings = useQuery({
    queryKey: ["lms-model-anchor", "offerings"],
    queryFn: () => fetchCourseOfferingPage({ limit: 100 }),
    enabled: value.kind === "course_offering",
    retry: false,
  });
  const classes = useQuery({
    queryKey: ["lms-model-anchor", "classes"],
    queryFn: () => fetchClasses(),
    enabled: value.kind === "class_subject",
    retry: false,
  });
  const subjects = useQuery({
    queryKey: ["lms-model-anchor", "subjects"],
    queryFn: getSubjectCatalog,
    enabled: value.kind === "class_subject",
    retry: false,
  });

  /** Switching kind clears the other kind, so the body can never carry both anchors. */
  const setKind = (kind: AnchorKind) => onChange({ ...EMPTY_ANCHOR, kind });

  return (
    <FormControl component="fieldset" disabled={disabled} required>
      <FormLabel component="legend">Anchor (choose one)</FormLabel>
      <RadioGroup row value={value.kind} onChange={(e) => setKind(e.target.value as AnchorKind)} name="lms-anchor-kind">
        <FormControlLabel value="class_subject" control={<Radio sx={TOUCH_TARGET_SX} />} label="Class and subject" />
        <FormControlLabel value="course_offering" control={<Radio sx={TOUCH_TARGET_SX} />} label="Course offering" />
      </RadioGroup>
      {value.kind === "course_offering" ? (
        <TextField
          select
          required
          label="Course offering"
          value={value.course_offering_id}
          onChange={(e) => onChange({ ...value, course_offering_id: e.target.value })}
          helperText={offerings.isError ? "Course offerings could not be loaded." : "Offerings from your school only."}
          error={offerings.isError}
          sx={{ mt: 1 }}
        >
          {(offerings.data?.data ?? []).map((o) => (
            <MenuItem key={o.id} value={o.id} sx={TOUCH_TARGET_SX}>
              {o.course_code} {o.course_name}
            </MenuItem>
          ))}
        </TextField>
      ) : (
        <Stack direction={{ xs: "column", sm: "row" }} spacing={2} sx={{ mt: 1 }}>
          <TextField
            select
            required
            fullWidth
            label="Class"
            value={value.class_id}
            onChange={(e) => onChange({ ...value, class_id: e.target.value })}
            helperText={classes.isError ? "Classes could not be loaded." : "Classes from your school only."}
            error={classes.isError}
          >
            {(classes.data ?? []).map((c) => (
              <MenuItem key={c.id} value={c.id} sx={TOUCH_TARGET_SX}>
                {c.name}
              </MenuItem>
            ))}
          </TextField>
          <TextField
            select
            required
            fullWidth
            label="Subject"
            value={value.subject_id}
            onChange={(e) => onChange({ ...value, subject_id: e.target.value })}
            helperText={subjects.isError ? "Subjects could not be loaded." : " "}
            error={subjects.isError}
          >
            {(subjects.data ?? []).map((s) => (
              <MenuItem key={s.id} value={s.id} sx={TOUCH_TARGET_SX}>
                {s.name}
              </MenuItem>
            ))}
          </TextField>
        </Stack>
      )}
    </FormControl>
  );
}
