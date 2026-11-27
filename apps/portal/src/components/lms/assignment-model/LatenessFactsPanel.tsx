/**
 * Feature 65 / US-65.5 / FR-005: lateness facts. Each fact is shown with the exact
 * receipt, deadline and extension versions it binds. There is never a penalised-score
 * field: a penalty exists only as a separate, reasoned consequence record, recorded with
 * the LatenessConsequenceForm and shown as its own record.
 */
import { useState } from "react";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Chip from "@mui/material/Chip";
import Typography from "@mui/material/Typography";
import ScheduleIcon from "@mui/icons-material/Schedule";
import CheckIcon from "@mui/icons-material/Check";
import { asLmsModelError, useLmsLatenessFacts } from "@/hooks/useLmsAssignmentModel";
import type { LmsConsequence, LmsLatenessFact } from "@/lib/api/lmsAssignmentModel";
import { LmsErrorAlert, LmsSkeletonRows, TOUCH_TARGET_SX } from "./LmsModelStates";
import { LatenessConsequenceForm } from "./LatenessConsequenceForm";

export function formatLateBy(seconds: number): string {
  const total = Math.max(0, Math.trunc(seconds));
  const days = Math.floor(total / 86_400);
  const hours = Math.floor((total % 86_400) / 3_600);
  const minutes = Math.floor((total % 3_600) / 60);
  const parts = [days ? `${days} d` : "", hours ? `${hours} h` : "", `${minutes} min`].filter(Boolean);
  return parts.join(" ");
}

function FactRow({ assignmentId, fact }: { assignmentId: string; fact: LmsLatenessFact }) {
  const [deciding, setDeciding] = useState(false);
  const [consequence, setConsequence] = useState<LmsConsequence | null>(null);
  return (
    <Box component="li" sx={{ display: "flex", flexDirection: "column", gap: 0.5 }}>
      <Box sx={{ display: "flex", gap: 1, alignItems: "center", flexWrap: "wrap" }}>
        <Chip
          size="small"
          variant="outlined"
          icon={fact.is_late ? <ScheduleIcon fontSize="small" /> : <CheckIcon fontSize="small" />}
          label={fact.is_late ? `Late by ${formatLateBy(fact.late_by_seconds)}` : "On time"}
        />
        <Typography variant="caption" color="text.secondary">
          Derived {fact.derived_at}
        </Typography>
      </Box>
      <Typography variant="body2">
        Receipt {fact.receipt_id}; deadline {fact.deadline_instant} (policy version {fact.policy_version}); extension
        version {fact.extension_version}
      </Typography>
      {consequence && (
        <Box component="section" aria-label="Consequence record" sx={{ pl: 2, borderLeft: 2, borderColor: "divider" }}>
          <Typography variant="subtitle2">Consequence record</Typography>
          <Typography variant="body2">
            Decision: {consequence.decision === "deduction" ? `deduction of ${consequence.deduction_points ?? ""} points` : "no consequence"}
          </Typography>
          <Typography variant="body2">Reason: {consequence.reason}</Typography>
          <Typography variant="caption" color="text.secondary">
            Decided {consequence.decided_at}
          </Typography>
        </Box>
      )}
      {fact.is_late && !consequence && !deciding && (
        <Box>
          <Button size="small" onClick={() => setDeciding(true)} sx={TOUCH_TARGET_SX}>
            Record consequence decision
          </Button>
        </Box>
      )}
      {deciding && !consequence && (
        <LatenessConsequenceForm
          assignmentId={assignmentId}
          factId={fact.id}
          onCancel={() => setDeciding(false)}
          onRecorded={(c) => {
            setConsequence(c);
            setDeciding(false);
          }}
        />
      )}
    </Box>
  );
}

export function LatenessFactsPanel({ assignmentId }: { assignmentId: string }) {
  const query = useLmsLatenessFacts(assignmentId);
  const error = asLmsModelError(query.error);
  const facts = query.data?.pages.flatMap((p) => p.data) ?? [];

  return (
    <Box component="section" aria-labelledby="lms-lateness-title" sx={{ display: "flex", flexDirection: "column", gap: 2 }}>
      <Typography id="lms-lateness-title" component="h2" variant="h6">
        Lateness facts
      </Typography>
      <Typography variant="body2" color="text.secondary">
        Facts only. Scores are never adjusted here; a penalty is a separate, reasoned consequence record.
      </Typography>
      {query.isLoading && <LmsSkeletonRows label="Loading lateness facts" />}
      {error && <LmsErrorAlert error={error} />}
      {!query.isLoading && !error && facts.length === 0 && <Typography color="text.secondary">No lateness facts yet.</Typography>}
      <Box component="ul" sx={{ m: 0, pl: 3, display: "flex", flexDirection: "column", gap: 2 }}>
        {facts.map((f) => (
          <FactRow key={f.id} assignmentId={assignmentId} fact={f} />
        ))}
      </Box>
      {query.hasNextPage && (
        <Box>
          <Button onClick={() => void query.fetchNextPage()} disabled={query.isFetchingNextPage} sx={TOUCH_TARGET_SX}>
            {query.isFetchingNextPage ? "Loading..." : "Load more facts"}
          </Button>
        </Box>
      )}
    </Box>
  );
}
