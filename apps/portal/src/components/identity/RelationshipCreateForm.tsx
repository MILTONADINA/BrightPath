/**
 * Add one learner relationship (P3 step 6, G-01, US-21.8, FR-007). Exactly
 * one explicit purpose per relationship: there is no default purpose and no
 * "parent" shortcut that creates several at once. Fields are labelled, errors
 * are inline and announced, and nothing is sent offline or while sending.
 * Failure text is fixed copy per outcome, never the server message.
 */
import { useState, type FormEvent } from "react";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Paper from "@mui/material/Paper";
import Stack from "@mui/material/Stack";
import TextField from "@mui/material/TextField";
import Typography from "@mui/material/Typography";
import type {
  IdentityLearnerRelationship,
  IdentityRelationshipPartyType,
  IdentityRelationshipPurpose,
} from "@/lib/api/identity/identity-api-types";
import type { IdentityOutcome } from "@/lib/api/identity/identity-error-map";
import { IDENTITY_COPY, PURPOSE_LABEL } from "./identity-copy";
import { IDENTITY_TARGET_SX } from "./identity-state";
import { IdentityOutcomeMessage } from "./IdentityOutcomeMessage";
import { IdentityLiveRegion, IdentityOffline } from "./IdentityStates";
import {
  RELATIONSHIP_CREATE_PURPOSES,
  trimDraft,
  validateRelationshipDraft,
  type RelationshipCreateDraft,
  type RelationshipCreateErrors,
  type RelationshipCreateValues,
} from "./relationship-create-validation";

export type { RelationshipCreateValues } from "./relationship-create-validation";

export type RelationshipCreateResult =
  | { kind: "created"; relationship: IdentityLearnerRelationship }
  | { kind: "failed"; outcome: IdentityOutcome };

interface RelationshipCreateFormProps {
  online: boolean;
  submitting: boolean;
  result: RelationshipCreateResult | null;
  onSubmit: (values: RelationshipCreateValues) => void;
  onReload?: () => void;
}

const C = IDENTITY_COPY.createRelationship;
const EMPTY: RelationshipCreateDraft = {
  partyType: "guardian",
  partyId: "",
  purpose: "",
  startDate: "",
  endDate: "",
  proofRef: "",
};
const SELECT_SLOTS = { select: { native: true }, inputLabel: { shrink: true } } as const;
const DATE_SLOTS = { inputLabel: { shrink: true } } as const;

export function RelationshipCreateForm({
  online,
  submitting,
  result,
  onSubmit,
  onReload,
}: RelationshipCreateFormProps) {
  const [draft, setDraft] = useState<RelationshipCreateDraft>(EMPTY);
  const [attempted, setAttempted] = useState(false);
  // A new created result clears the form for the next purpose (state adjusted during render).
  const [seenResult, setSeenResult] = useState(result);
  if (result !== seenResult) {
    setSeenResult(result);
    if (result?.kind === "created") {
      setDraft(EMPTY);
      setAttempted(false);
    }
  }
  const errors: RelationshipCreateErrors = attempted ? validateRelationshipDraft(draft) : {};
  const canSend = online && !submitting;

  const set = <K extends keyof RelationshipCreateDraft>(key: K, value: RelationshipCreateDraft[K]) =>
    setDraft((current) => ({ ...current, [key]: value }));

  const send = () => {
    const found = validateRelationshipDraft(draft);
    const trimmed = trimDraft(draft);
    if (Object.keys(found).length > 0 || trimmed.purpose === "" || !canSend) return;
    onSubmit({ ...trimmed, purpose: trimmed.purpose });
  };

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    setAttempted(true);
    send();
  };

  const live = result?.kind === "created" ? C.created : submitting ? C.sending : "";

  return (
    <Paper component="section" aria-labelledby="identity-relationship-create-title" sx={{ p: { xs: 2, sm: 3 } }}>
      <Typography id="identity-relationship-create-title" variant="h6" component="h2" gutterBottom>
        {C.title}
      </Typography>
      <Typography component="p" sx={{ mb: 2 }}>
        {C.intro}
      </Typography>
      {!online ? <IdentityOffline /> : null}
      <Box component="form" noValidate onSubmit={handleSubmit} aria-labelledby="identity-relationship-create-title">
        <Stack spacing={2}>
          <TextField
            select
            label={C.purpose}
            value={draft.purpose}
            onChange={(e) => set("purpose", e.target.value as IdentityRelationshipPurpose | "")}
            slotProps={SELECT_SLOTS}
            required
            error={Boolean(errors.purpose)}
            helperText={errors.purpose}
          >
            <option value="">{C.purposeChoose}</option>
            {RELATIONSHIP_CREATE_PURPOSES.map((purpose) => (
              <option key={purpose} value={purpose}>
                {PURPOSE_LABEL[purpose]}
              </option>
            ))}
          </TextField>
          <TextField
            select
            label={C.partyType}
            value={draft.partyType}
            onChange={(e) => set("partyType", e.target.value as IdentityRelationshipPartyType)}
            slotProps={SELECT_SLOTS}
            required
          >
            <option value="guardian">{C.partyTypeGuardian}</option>
            <option value="principal">{C.partyTypePrincipal}</option>
          </TextField>
          <TextField
            label={C.partyId}
            value={draft.partyId}
            onChange={(e) => set("partyId", e.target.value)}
            autoComplete="off"
            required
            error={Boolean(errors.partyId)}
            helperText={errors.partyId ?? C.partyIdHelp}
            slotProps={{ htmlInput: { maxLength: 64, spellCheck: false } }}
          />
          <TextField
            label={C.startDate}
            type="date"
            value={draft.startDate}
            onChange={(e) => set("startDate", e.target.value)}
            required
            error={Boolean(errors.startDate)}
            helperText={errors.startDate}
            slotProps={DATE_SLOTS}
          />
          <TextField
            label={C.endDate}
            type="date"
            value={draft.endDate}
            onChange={(e) => set("endDate", e.target.value)}
            error={Boolean(errors.endDate)}
            helperText={errors.endDate ?? C.endDateHelp}
            slotProps={DATE_SLOTS}
          />
          <TextField
            label={C.proofRef}
            value={draft.proofRef}
            onChange={(e) => set("proofRef", e.target.value)}
            autoComplete="off"
            required
            error={Boolean(errors.proofRef)}
            helperText={errors.proofRef ?? C.proofRefHelp}
            slotProps={{ htmlInput: { maxLength: 128, spellCheck: false } }}
          />
          {result?.kind === "failed" ? (
            <IdentityOutcomeMessage outcome={result.outcome} onRetry={send} onReload={onReload} />
          ) : null}
          <Box>
            <Button type="submit" variant="contained" disabled={!canSend} sx={IDENTITY_TARGET_SX}>
              {submitting ? C.sending : C.submit}
            </Button>
          </Box>
          <IdentityLiveRegion message={live} />
        </Stack>
      </Box>
    </Paper>
  );
}
