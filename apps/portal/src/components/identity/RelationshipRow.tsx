/**
 * One purpose-bound learner relationship (US-21.8..US-21.10, FR-007): dates,
 * proof and dispute flags, and narrow / dispute / revoke actions with unique
 * accessible names. Each purpose stands alone; nothing here implies pickup or
 * emergency-contact permission from a guardian purpose.
 */
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Chip from "@mui/material/Chip";
import Paper from "@mui/material/Paper";
import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";
import type { IdentityLearnerRelationship } from "@/lib/api/identity/identity-api-types";
import { IDENTITY_COPY, PURPOSE_LABEL, STATE_LABEL } from "./identity-copy";
import { useIdentityInstant } from "./identity-format-context";
import { IDENTITY_TARGET_SX } from "./identity-state";
import { IdentityPersonName } from "./IdentityStates";

export type RelationshipAction = "narrow" | "dispute" | "revoke";

const OPEN_STATES = new Set(["active", "narrowed", "disputed"]);
const C = IDENTITY_COPY.relationships;

interface RelationshipRowProps {
  relationship: IdentityLearnerRelationship;
  online: boolean;
  busy: boolean;
  onAction: (relationship: IdentityLearnerRelationship, action: RelationshipAction) => void;
}

export function RelationshipRow({ relationship, online, busy, onAction }: RelationshipRowProps) {
  const formatInstant = useIdentityInstant();
  const purpose = PURPOSE_LABEL[relationship.purpose] ?? relationship.purpose;
  const personName = relationship.party_display_name?.trim() || C.unnamedPerson;
  const open = OPEN_STATES.has(relationship.state);
  const disputed = relationship.state === "disputed";
  const titleId = `identity-relationship-${relationship.id}`;
  const actionName = (verb: string) => `${verb}: ${purpose}, ${personName}`;

  return (
    <Paper component="li" variant="outlined" aria-labelledby={titleId} sx={{ p: 2, listStyle: "none" }}>
      <Stack spacing={1}>
        <Typography id={titleId} variant="subtitle1" component="h3">
          {C.purpose}: {purpose}
        </Typography>
        <Box component="dl" sx={{ m: 0, display: "grid", gridTemplateColumns: "max-content 1fr", gap: 0.5, columnGap: 2 }}>
          <Box component="dt" sx={{ color: "text.secondary" }}>{C.person}</Box>
          <Box component="dd" sx={{ m: 0, minWidth: 0 }}>
            <IdentityPersonName name={relationship.party_display_name} fallback={C.unnamedPerson} />
          </Box>
          <Box component="dt" sx={{ color: "text.secondary" }}>{C.from}</Box>
          <Box component="dd" sx={{ m: 0 }}>{formatInstant(relationship.effective_from)}</Box>
          <Box component="dt" sx={{ color: "text.secondary" }}>{C.to}</Box>
          <Box component="dd" sx={{ m: 0 }}>
            {relationship.effective_to ? formatInstant(relationship.effective_to) : C.openEnded}
          </Box>
          <Box component="dt" sx={{ color: "text.secondary" }}>{C.proof}</Box>
          <Box component="dd" sx={{ m: 0 }}>
            {relationship.proof_recorded ? C.proofRecorded : C.proofUnknown}
          </Box>
          <Box component="dt" sx={{ color: "text.secondary" }}>{C.state}</Box>
          <Box component="dd" sx={{ m: 0, display: "flex", gap: 1, flexWrap: "wrap" }}>
            <Chip size="small" label={STATE_LABEL[relationship.state] ?? relationship.state} />
            {disputed ? <Chip size="small" color="warning" label={C.disputed} /> : null}
          </Box>
        </Box>
        {open ? (
          <Box role="group" aria-label={`${C.actions}: ${purpose}`} sx={{ display: "flex", gap: 1, flexWrap: "wrap" }}>
            <Button
              variant="outlined"
              onClick={() => onAction(relationship, "narrow")}
              disabled={!online || busy}
              aria-label={actionName(C.narrow)}
              sx={IDENTITY_TARGET_SX}
            >
              {C.narrow}
            </Button>
            {!disputed ? (
              <Button
                variant="outlined"
                onClick={() => onAction(relationship, "dispute")}
                disabled={!online || busy}
                aria-label={actionName(C.dispute)}
                sx={IDENTITY_TARGET_SX}
              >
                {C.dispute}
              </Button>
            ) : null}
            <Button
              variant="outlined"
              color="error"
              onClick={() => onAction(relationship, "revoke")}
              disabled={!online || busy}
              aria-label={actionName(C.revoke)}
              sx={IDENTITY_TARGET_SX}
            >
              {C.revoke}
            </Button>
          </Box>
        ) : null}
      </Stack>
    </Paper>
  );
}
