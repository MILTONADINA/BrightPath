/**
 * Feature 91 (FR-014, FR-015): read-only history of one unit's immutable
 * versions. Superseded versions are shown as they were authored; there is no
 * edit or delete action, and learner evidence stays bound to its version.
 */

import { useEffect, useState } from "react";
import Alert from "@mui/material/Alert";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Dialog from "@mui/material/Dialog";
import DialogActions from "@mui/material/DialogActions";
import DialogContent from "@mui/material/DialogContent";
import DialogTitle from "@mui/material/DialogTitle";
import List from "@mui/material/List";
import ListItem from "@mui/material/ListItem";
import Skeleton from "@mui/material/Skeleton";
import Typography from "@mui/material/Typography";
import {
  classifyTvetUnitVersionError,
  useTvetUnitVersionHistory,
  type TvetCompetencyUnitVersion,
} from "@/hooks/useTvet/competencyUnitVersions";
import { UnitVersionChip } from "./UnitVersionChip";

export interface UnitVersionHistoryProps {
  open: boolean;
  organizationId: string;
  unitKey: string | null;
  onClose: () => void;
}

function VersionDetails({ version }: { version: TvetCompetencyUnitVersion }) {
  const hours = version.hours ?? [];
  return (
    <Box sx={{ display: "flex", flexDirection: "column", gap: 0.5, width: "100%" }}>
      <Box sx={{ display: "flex", gap: 1, alignItems: "center", flexWrap: "wrap" }}>
        <UnitVersionChip version={version} />
        <Typography variant="body2" color="text.secondary">
          Authored {new Date(version.created_at).toLocaleString()}
        </Typography>
      </Box>
      <Typography variant="body2">Rule version: {version.rule_version_id}</Typography>
      <Typography variant="body2">Components: {(version.components ?? []).join(", ")}</Typography>
      {(version.required_evidence ?? []).map((ev) => (
        <Typography key={ev.component_key} variant="body2">
          Evidence for {ev.component_key}: {ev.evidence_forms.join(", ")}
        </Typography>
      ))}
      <Typography variant="body2">
        Durations:{" "}
        {hours.length === 0
          ? "none declared"
          : hours.map((h) => `${h.component_key} ${h.required} ${h.unit}`).join("; ")}
      </Typography>
      {(version.learning_outcomes ?? []).length > 0 && (
        <Box component="ul" sx={{ m: 0, pl: 3 }}>
          {version.learning_outcomes.map((o, i) => (
            <Typography component="li" variant="body2" key={i}>
              {o}
            </Typography>
          ))}
        </Box>
      )}
      {version.provenance && (
        <Typography variant="body2" color="text.secondary">
          Provenance: {version.provenance.source} - {version.provenance.reference}
        </Typography>
      )}
    </Box>
  );
}

export function UnitVersionHistory({ open, organizationId, unitKey, onClose }: UnitVersionHistoryProps) {
  const [page, setPage] = useState(1);
  useEffect(() => {
    if (open) setPage(1);
  }, [open, unitKey]);
  const history = useTvetUnitVersionHistory(open ? organizationId : null, unitKey, page);
  const rows = history.data?.data ?? [];
  const total = history.data?.total ?? 0;
  const limit = history.data?.limit ?? 25;
  const lastPage = Math.max(1, Math.ceil(total / limit));

  return (
    <Dialog open={open} onClose={onClose} fullWidth maxWidth="md" aria-labelledby="unit-history-title">
      <DialogTitle id="unit-history-title">Version history{unitKey ? ` - ${unitKey}` : ""}</DialogTitle>
      <DialogContent dividers>
        {history.isLoading && (
          <Box aria-busy="true">
            <Skeleton height={56} />
            <Skeleton height={56} />
          </Box>
        )}
        {history.isError && (
          <Alert
            severity="error"
            role="alert"
            action={<Button color="inherit" size="small" onClick={() => void history.refetch()}>Retry</Button>}
          >
            {classifyTvetUnitVersionError(history.error) === "denied"
              ? "You do not have permission to view this unit's versions."
              : "The version history could not be loaded."}
          </Alert>
        )}
        {!history.isLoading && !history.isError && rows.length === 0 && (
          <Typography color="text.secondary">No versions recorded for this unit.</Typography>
        )}
        {rows.length > 0 && (
          <List aria-label="Unit versions, newest first">
            {rows.map((v) => (
              <ListItem key={v.id} divider sx={{ px: 0 }}>
                <VersionDetails version={v} />
              </ListItem>
            ))}
          </List>
        )}
      </DialogContent>
      <DialogActions>
        <Button onClick={() => setPage((p) => Math.max(1, p - 1))} disabled={page <= 1}>
          Newer
        </Button>
        <Typography variant="body2" sx={{ mx: 1 }}>
          Page {page} of {lastPage}
        </Typography>
        <Button onClick={() => setPage((p) => p + 1)} disabled={page >= lastPage}>
          Older
        </Button>
        <Button onClick={onClose} variant="contained">
          Close
        </Button>
      </DialogActions>
    </Dialog>
  );
}
