/**
 * Learner relationships (US-21.8..US-21.10, FR-011, FR-007). A per-learner,
 * per-purpose list with narrow, dispute and revoke behind a confirm dialog.
 * There is no "parent" shortcut that creates several purposes at once, and a
 * guardian purpose is never shown as pickup or emergency-contact permission.
 */
import { useRef, useState } from "react";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Paper from "@mui/material/Paper";
import Stack from "@mui/material/Stack";
import TextField from "@mui/material/TextField";
import Typography from "@mui/material/Typography";
import type { IdentityLearnerRelationship } from "@/lib/api/identity/identity-api-types";
import type { IdentityOutcome } from "@/lib/api/identity/identity-error-map";
import { IDENTITY_COPY, revokeCopy } from "./identity-copy";
import { IDENTITY_TARGET_SX, type IdentityViewState } from "./identity-state";
import { IdentityConfirmDialog } from "./IdentityConfirmDialog";
import { IdentityOutcomeMessage } from "./IdentityOutcomeMessage";
import { IdentityStateSwitch } from "./IdentityStateSwitch";
import { IdentityLiveRegion, IdentityOffline } from "./IdentityStates";
import { RelationshipRow, type RelationshipAction } from "./RelationshipRow";

export type RelationshipActionResult =
  | { kind: "done"; action: RelationshipAction; relationship: IdentityLearnerRelationship }
  | { kind: "failed"; outcome: IdentityOutcome };

interface LearnerRelationshipsPanelProps {
  state: IdentityViewState<IdentityLearnerRelationship[]>;
  online: boolean;
  busy: boolean;
  result: RelationshipActionResult | null;
  hasMore?: boolean;
  loadingMore?: boolean;
  onLoadMore?: () => void;
  onReload?: () => void;
  /** `endDate` is the school-local calendar date (YYYY-MM-DD) chosen in the dialog. */
  onNarrow: (relationship: IdentityLearnerRelationship, endDate: string) => void;
  onDispute: (relationship: IdentityLearnerRelationship) => void;
  onRevoke: (relationship: IdentityLearnerRelationship) => void;
}

const C = IDENTITY_COPY.relationships;

function doneMessage(result: RelationshipActionResult | null): string {
  if (result?.kind !== "done") return "";
  if (result.action === "revoke") return revokeCopy(result.relationship.purpose);
  if (result.action === "narrow") return C.narrowed;
  return C.disputedDone;
}

export function LearnerRelationshipsPanel(props: LearnerRelationshipsPanelProps) {
  const { state, online, busy, result, hasMore, loadingMore, onLoadMore, onReload } = props;
  const headingRef = useRef<HTMLHeadingElement>(null);
  const [pending, setPending] = useState<{
    relationship: IdentityLearnerRelationship;
    action: RelationshipAction;
  } | null>(null);
  const [open, setOpen] = useState(false);
  const [revokeConfirmed, setRevokeConfirmed] = useState(false);
  const [endDate, setEndDate] = useState("");

  const openDialog = (relationship: IdentityLearnerRelationship, action: RelationshipAction) => {
    setPending({ relationship, action });
    setEndDate("");
    setRevokeConfirmed(false);
    setOpen(true);
  };

  const confirm = () => {
    if (!pending) return;
    const { relationship, action } = pending;
    setRevokeConfirmed(action === "revoke");
    setOpen(false);
    if (action === "narrow") props.onNarrow(relationship, endDate);
    else if (action === "dispute") props.onDispute(relationship);
    else props.onRevoke(relationship);
  };

  // A revoke removes its own trigger, so focus goes to the panel heading;
  // every other close returns focus to the trigger (MUI restore-focus).
  const onExited = () => {
    if (revokeConfirmed) headingRef.current?.focus();
    setPending(null);
    setRevokeConfirmed(false);
  };

  const dialogTitle =
    pending?.action === "narrow" ? C.narrowTitle : pending?.action === "dispute" ? C.disputeTitle : C.revokeTitle;
  const dialogBody =
    pending?.action === "narrow"
      ? C.narrowBody
      : pending?.action === "dispute"
        ? C.disputeBody
        : pending
          ? revokeCopy(pending.relationship.purpose)
          : "";

  return (
    <Paper component="section" aria-labelledby="identity-relationships-title" sx={{ p: { xs: 2, sm: 3 } }}>
      <Stack spacing={2}>
        <Typography
          id="identity-relationships-title"
          ref={headingRef}
          tabIndex={-1}
          variant="h5"
          component="h1"
          sx={{ outline: "none" }}
        >
          {C.title}
        </Typography>
        <Typography component="p" color="text.secondary">
          {C.independentNote}
        </Typography>
        {!online && state.kind !== "offline" ? <IdentityOffline /> : null}
        {result?.kind === "failed" ? <IdentityOutcomeMessage outcome={result.outcome} onReload={onReload} /> : null}
        <IdentityLiveRegion message={doneMessage(result)} tone={result?.kind === "done" ? "success" : undefined} />
        <IdentityStateSwitch state={state} emptyMessage={C.empty} onRetry={onReload} onReload={onReload}>
          {(relationships) =>
            relationships.length === 0 ? (
              <Typography component="p">{C.empty}</Typography>
            ) : (
              <Stack component="ul" spacing={1.5} sx={{ p: 0, m: 0 }}>
                {relationships.map((relationship) => (
                  <RelationshipRow
                    key={relationship.id}
                    relationship={relationship}
                    online={online}
                    busy={busy}
                    onAction={openDialog}
                  />
                ))}
              </Stack>
            )
          }
        </IdentityStateSwitch>
        {hasMore && onLoadMore ? (
          <Box>
            <Button onClick={onLoadMore} disabled={!online || loadingMore} sx={IDENTITY_TARGET_SX}>
              {C.loadMore}
            </Button>
          </Box>
        ) : null}
      </Stack>
      <IdentityConfirmDialog
        open={open && pending !== null}
        title={dialogTitle}
        body={dialogBody}
        confirmLabel={pending?.action === "revoke" ? C.revoke : C.confirm}
        cancelLabel={C.cancel}
        destructive={pending?.action === "revoke"}
        confirmDisabled={pending?.action === "narrow" && endDate === ""}
        onCancel={() => setOpen(false)}
        onConfirm={confirm}
        disableRestoreFocus={revokeConfirmed}
        onExited={onExited}
      >
        {pending?.action === "narrow" ? (
          <TextField
            type="date"
            label={C.narrowEnd}
            value={endDate}
            onChange={(e) => setEndDate(e.target.value)}
            required
            fullWidth
            margin="normal"
            slotProps={{ inputLabel: { shrink: true } }}
          />
        ) : null}
      </IdentityConfirmDialog>
    </Paper>
  );
}
