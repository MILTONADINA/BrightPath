import { useState } from "react";
import ChevronRightIcon from "@mui/icons-material/ChevronRight";
import ErrorOutlineIcon from "@mui/icons-material/ErrorOutline";
import FlagIcon from "@mui/icons-material/Flag";
import Alert from "@mui/material/Alert";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import CircularProgress from "@mui/material/CircularProgress";
import { useAuth } from "@/contexts/AuthContext";
import { useOnlineStatus } from "@/hooks/useOnlineStatus";
import { useSupportCueLearners } from "@/hooks/useSupportCues";
import { cueReasonLabel } from "@/lib/api/analytics";

const RELEASE_CODES = ["RELEASE_AUTHORITY_UNAVAILABLE", "RELEASE.OPERATION.DISABLED"];
const TOUCH = { minHeight: 48 };

function refusalOf(error: unknown): { words: string; retry: boolean } {
  const response = (error as {
    response?: { status?: number; data?: { code?: string; error?: { code?: string } } };
  } | null)?.response;
  const code = response?.data?.code ?? response?.data?.error?.code;
  if (code && RELEASE_CODES.includes(code)) {
    return { words: "This is not available in your school's release.", retry: false };
  }
  if (response?.status === 403 || response?.status === 404) {
    return { words: "Support cues are not available to you for this school.", retry: false };
  }
  return { words: "Could not load. Try again.", retry: true };
}

/**
 * One learner's cues with their reasons (feature 63, J062, PROVISIONAL). The
 * learner is chosen from a list, never typed. There is no score, level or rank
 * for a child. Online-only: nothing is cached for offline use.
 */
export function LearnerCuesTab() {
  const isOnline = useOnlineStatus();
  const { getCurrentOrganizationId } = useAuth();
  const [cursor, setCursor] = useState<string | undefined>(undefined);
  const [chosen, setChosen] = useState<string | null>(null);
  const query = useSupportCueLearners(cursor);
  const learner = query.data?.rows.find((row) => row.studentId === chosen);

  const show = (next: string | undefined) => {
    setChosen(null);
    setCursor(next);
  };

  if (!isOnline) return <Alert severity="info">Support cues are online-only. Reconnect to see them.</Alert>;
  if (!getCurrentOrganizationId()) return <Alert severity="info">Select a school to see its support cues.</Alert>;
  if (query.isLoading) return <CircularProgress size={32} aria-label="Loading learners" />;
  if (query.isError) {
    const refusal = refusalOf(query.error);
    return (
      <Alert
        severity="error"
        role="alert"
        icon={<ErrorOutlineIcon />}
        action={refusal.retry ? <Button sx={TOUCH} onClick={() => void query.refetch()}>Retry</Button> : undefined}
      >
        {refusal.words}
      </Alert>
    );
  }

  const rows = query.data?.rows ?? [];
  return (
    <Box sx={{ display: "flex", flexDirection: "column", gap: 2 }}>
      <Box component="p">Choose a learner to see why each cue was suggested. Cues are not decisions.</Box>
      {rows.length === 0 ? (
        <Box component="p" sx={{ color: "text.secondary" }}>No learner has a cue waiting for review.</Box>
      ) : (
        <Box component="ul" aria-label="Learners with cues" sx={{ listStyle: "none", p: 0, m: 0 }}>
          {rows.map((row) => (
            <li key={row.studentId}>
              <Button
                fullWidth
                sx={{ ...TOUCH, justifyContent: "space-between", textAlign: "left" }}
                variant={row.studentId === chosen ? "contained" : "text"}
                aria-pressed={row.studentId === chosen}
                endIcon={<ChevronRightIcon />}
                onClick={() => setChosen(row.studentId)}
              >
                {row.firstName} {row.lastName} ({row.admissionNumber})
              </Button>
            </li>
          ))}
        </Box>
      )}
      <Box sx={{ display: "flex", gap: 1 }}>
        {cursor && <Button sx={TOUCH} onClick={() => show(undefined)}>First learners</Button>}
        {query.data?.nextCursor && (
          <Button sx={TOUCH} onClick={() => show(query.data.nextCursor ?? undefined)}>Next learners</Button>
        )}
      </Box>
      {learner && (
        <Box
          component="section"
          aria-label={`Cues for ${learner.firstName} ${learner.lastName}`}
          sx={{ display: "flex", flexDirection: "column", gap: 2 }}
        >
          {learner.cues.map((cue) => (
            <Box key={cue.cueId} sx={{ border: 1, borderColor: "divider", borderRadius: 2, p: 2 }}>
              <Box sx={{ display: "flex", alignItems: "center", gap: 1 }}>
                <FlagIcon fontSize="small" aria-hidden />
                {cue.state === "UNDER_REVIEW" ? "Under review" : "Suggested - needs review"}
              </Box>
              <Box component="p" sx={{ fontWeight: 500 }}>Why this was suggested:</Box>
              <ul>
                {cue.reasonCodes.map((code) => <li key={code}>{cueReasonLabel(code)}</li>)}
              </ul>
              <Box component="p" sx={{ color: "text.secondary" }}>
                Based on: {cue.sources.join(", ")}.
                {cue.missingSources.length > 0 ? ` Missing: ${cue.missingSources.join(", ")}.` : ""} {cue.limits}
              </Box>
            </Box>
          ))}
        </Box>
      )}
    </Box>
  );
}
