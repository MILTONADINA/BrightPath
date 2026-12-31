/**
 * Feature 65 authoring form (FR-001, FR-002, US-65.2): title, description, exactly one
 * anchor from the caller's school, and the policy section. Creating stores a non-active
 * draft; the server derives tenant, school, creator and version. Draft edits are
 * compare-and-set on the assignment version; a published assignment is read-only.
 * Online-only (LB-18): nothing is saved on the device.
 */
import { useSingleFlightMutation } from "@/hooks/useSingleFlightMutation";
import { useEffect, useState } from "react";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Divider from "@mui/material/Divider";
import TextField from "@mui/material/TextField";
import Typography from "@mui/material/Typography";
import type { LmsModelAssignment, LmsPolicyVersion } from "@/lib/api/lmsAssignmentModel";
import { useCreateLmsDraft, useLmsIntent, useUpdateLmsDraft } from "@/hooks/useLmsAssignmentModel";
import { AnchorChooser, type AnchorDraft } from "./AnchorChooser";
import { EMPTY_ANCHOR, toAnchorInput } from "./AnchorChooser.helpers";
import { PolicyFields } from "./PolicyFields";
import { PublishPanel } from "./PublishPanel";
import { LmsErrorSummary, LmsOnlineOnlyBanner } from "./LmsModelStates";
import { TOUCH_TARGET_SX } from "./LmsModelStates.helpers";
import type { LmsPolicyDraft } from "./policy-inputs";

interface Props {
  onCancel?: () => void;
}

export function AssignmentAuthoringForm({ onCancel }: Props) {
  const create = useCreateLmsDraft();
  const update = useUpdateLmsDraft();
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [anchor, setAnchor] = useState<AnchorDraft>(EMPTY_ANCHOR);
  const [policy, setPolicy] = useState<LmsPolicyDraft>({ score_precision: 0, attempts_allowed: 1 });
  const [assignment, setAssignment] = useState<LmsModelAssignment | null>(null);
  const [publishedPolicy, setPublishedPolicy] = useState<LmsPolicyVersion | null>(null);

  const sendCreate = useSingleFlightMutation(create.mutate);
  const sendUpdate = useSingleFlightMutation(update.mutate);
  const busy = create.isPending || update.isPending;
  const [intentId, renewIntent] = useLmsIntent();
  useEffect(() => {
    renewIntent();
  }, [title, description, anchor, policy.submission_format, assignment, renewIntent]);

  const anchorInput = toAnchorInput(anchor);
  const isPublished = assignment?.lifecycle_state === "published";
  const createProblems = [
    ...(title.trim() ? [] : ["Title"]),
    ...(description.trim() ? [] : ["Description"]),
    ...(anchorInput ? [] : ["Anchor: one course offering, or one class and one subject"]),
  ];
  const dirty = !!assignment && (title !== assignment.title || description !== assignment.description);

  const createDraft = () => {
    if (!anchorInput || createProblems.length > 0) return;
    sendCreate(
      { intentId, input: { anchor: anchorInput, title: title.trim(), description: description.trim(), submission_format: policy.submission_format } },
      { onSuccess: (row) => setAssignment(row) },
    );
  };

  const saveDraft = () => {
    if (!assignment || isPublished) return;
    sendUpdate(
      { intentId, id: assignment.id, input: { title: title.trim(), description: description.trim(), base_version: assignment.assignment_version } },
      { onSuccess: (row) => setAssignment(row) },
    );
  };

  return (
    <Box component="form" noValidate onSubmit={(e) => e.preventDefault()} aria-labelledby="lms-authoring-title" sx={{ display: "flex", flexDirection: "column", gap: 3 }}>
      <Typography id="lms-authoring-title" component="h2" variant="h6">
        {assignment ? (isPublished ? "Published assignment" : "Draft assignment") : "New assignment"}
      </Typography>
      <LmsOnlineOnlyBanner />
      <LmsErrorSummary error={create.error ?? update.error ?? null} />
      <TextField
        label="Title"
        required
        value={title}
        onChange={(e) => setTitle(e.target.value)}
        disabled={isPublished || busy}
        inputProps={{ maxLength: 500 }}
      />
      <TextField
        label="Description"
        required
        multiline
        minRows={3}
        value={description}
        onChange={(e) => setDescription(e.target.value)}
        disabled={isPublished || busy}
      />
      <AnchorChooser value={anchor} onChange={setAnchor} disabled={!!assignment || busy} />
      <PolicyFields value={policy} onChange={setPolicy} disabled={isPublished || busy} formatLocked={!!assignment} />
      {!assignment && createProblems.length > 0 && (
        <Box id="lms-create-missing" role="status">
          <Typography variant="body2">To create the draft, complete:</Typography>
          <Box component="ul" sx={{ m: 0, pl: 3 }}>
            {createProblems.map((p) => (
              <li key={p}>{p}</li>
            ))}
          </Box>
        </Box>
      )}
      <Box sx={{ display: "flex", gap: 2, flexWrap: "wrap" }}>
        {!assignment && (
          <Button
            variant="contained"
            onClick={createDraft}
            disabled={createProblems.length > 0 || create.isPending}
            aria-describedby={createProblems.length > 0 ? "lms-create-missing" : undefined}
            sx={TOUCH_TARGET_SX}
          >
            {create.isPending ? "Creating..." : "Create draft"}
          </Button>
        )}
        {assignment && !isPublished && (
          <Button variant="outlined" onClick={saveDraft} disabled={!dirty || update.isPending} sx={TOUCH_TARGET_SX}>
            {update.isPending ? "Saving..." : "Save draft changes"}
          </Button>
        )}
        {onCancel && (
          <Button variant="text" disabled={busy} onClick={onCancel} sx={TOUCH_TARGET_SX}>
            Close
          </Button>
        )}
      </Box>
      {assignment && (
        <>
          <Divider />
          <PublishPanel
            assignment={assignment}
            policy={policy}
            publishedPolicy={publishedPolicy}
            onPublished={(row, bound) => {
              setAssignment(row);
              setPublishedPolicy(bound);
            }}
          />
        </>
      )}
    </Box>
  );
}
