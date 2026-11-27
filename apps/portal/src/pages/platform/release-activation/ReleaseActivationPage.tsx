import { useState } from "react";
import { useParams } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import Alert from "@mui/material/Alert";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Chip from "@mui/material/Chip";
import CircularProgress from "@mui/material/CircularProgress";
import Paper from "@mui/material/Paper";
import Stack from "@mui/material/Stack";
import Table from "@mui/material/Table";
import TableBody from "@mui/material/TableBody";
import TableCell from "@mui/material/TableCell";
import TableHead from "@mui/material/TableHead";
import TableRow from "@mui/material/TableRow";
import TextField from "@mui/material/TextField";
import Typography from "@mui/material/Typography";
import {
  RELEASE_PROFILE_ID_PATTERN,
  fetchReleaseProfile,
  releaseErrorCode,
  submitReleaseTransition,
  type ReleaseActivationState,
  type ReleaseTransitionRequest,
} from "./releaseActivationApi";
import {
  RELEASE_STATE_PRESENTATION,
  RELEASE_TRANSITION_VERB,
  releaseErrorMessage,
} from "./releaseActivationPresentation";
import { ReleaseTransitionDialog } from "./ReleaseTransitionDialog";

function StateChip({ state }: { state: ReleaseActivationState | null }) {
  if (!state) return <Chip label="No activation" variant="outlined" />;
  const p = RELEASE_STATE_PRESENTATION[state];
  return <Chip label={p.label} color={p.color} title={p.description} />;
}

/**
 * Release status (operator). Shows the activation state chip, only the next
 * transitions the backend allows, and receipt references. There is no
 * "enable" shortcut: every move, including Enable, goes through the same
 * signed-receipt confirmation and the backend state machine.
 */
export default function ReleaseActivationPage() {
  const params = useParams<{ profileId?: string }>();
  const [draftId, setDraftId] = useState(params.profileId ?? "");
  const [profileId, setProfileId] = useState(params.profileId ?? "");
  const [target, setTarget] = useState<ReleaseActivationState | null>(null);
  const [stagingNew, setStagingNew] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const queryClient = useQueryClient();
  const validId = RELEASE_PROFILE_ID_PATTERN.test(profileId);

  const profile = useQuery({
    queryKey: ["platform", "release-profile", profileId],
    queryFn: () => fetchReleaseProfile(profileId),
    enabled: validId,
    retry: false,
  });

  const transition = useMutation({
    mutationFn: (request: ReleaseTransitionRequest) => submitReleaseTransition(profileId, request),
    onSuccess: () => {
      setTarget(null);
      setErrorMessage(null);
      void queryClient.invalidateQueries({ queryKey: ["platform", "release-profile", profileId] });
    },
    onError: (error) => setErrorMessage(releaseErrorMessage(releaseErrorCode(error))),
  });

  const view = profile.data;

  return (
    <Box sx={{ p: 3 }} component="main" aria-labelledby="release-activation-title">
      <Typography id="release-activation-title" variant="h4" component="h1" gutterBottom>
        Release activation
      </Typography>
      <Stack direction={{ xs: "column", sm: "row" }} spacing={2} sx={{ mb: 3 }}>
        <TextField
          label="Release profile id"
          value={draftId}
          onChange={(event) => setDraftId(event.target.value.trim().toUpperCase())}
          error={draftId.length > 0 && !RELEASE_PROFILE_ID_PATTERN.test(draftId)}
          helperText="For example FIRST_SCHOOL_PORTAL_V1"
        />
        <Button
          variant="outlined"
          sx={{ minHeight: 48 }}
          disabled={!RELEASE_PROFILE_ID_PATTERN.test(draftId)}
          onClick={() => setProfileId(draftId)}
        >
          Load profile
        </Button>
      </Stack>

      {!validId && <Alert severity="info">Enter a release profile id to view its activation.</Alert>}
      {validId && profile.isLoading && (
        <Box role="status" aria-live="polite" sx={{ display: "flex", gap: 1, alignItems: "center" }}>
          <CircularProgress size={20} /> Loading activation
        </Box>
      )}
      {validId && profile.isError && (
        <Alert severity="error" role="alert">
          {releaseErrorMessage(releaseErrorCode(profile.error))}
        </Alert>
      )}

      {view && (
        <Paper sx={{ p: 2 }}>
          <Stack direction="row" spacing={2} alignItems="center" sx={{ mb: 2 }}>
            <Typography variant="h6" component="h2">
              {view.profile_id}
            </Typography>
            <StateChip state={view.state} />
          </Stack>
          <Typography variant="body2" sx={{ mb: 1, wordBreak: "break-all" }}>
            Manifest: {view.manifest_digest ?? "none"}
          </Typography>
          <Typography variant="body2" sx={{ mb: 2 }}>
            Receipt: {view.receipt_id ?? "none"} · Executable operations: {view.operations.length}
          </Typography>

          <Typography variant="subtitle1" component="h3">
            Allowed next transitions
          </Typography>
          {view.allowed_next_states.length === 0 ? (
            <Typography variant="body2" sx={{ mb: 2 }}>
              No transition is available from this state.
            </Typography>
          ) : (
            <Stack direction="row" spacing={1} sx={{ my: 1, flexWrap: "wrap" }}>
              {view.allowed_next_states.map((next) => (
                <Button
                  key={next}
                  variant="outlined"
                  sx={{ minHeight: 48 }}
                  onClick={() => {
                    setErrorMessage(null);
                    setStagingNew(false);
                    setTarget(next);
                  }}
                >
                  {RELEASE_TRANSITION_VERB[next]}
                </Button>
              ))}
            </Stack>
          )}

          <Button
            variant="text"
            sx={{ minHeight: 48, mt: 1 }}
            onClick={() => {
              setErrorMessage(null);
              setStagingNew(true);
              setTarget("STAGED");
            }}
          >
            Stage a new manifest version
          </Button>

          <Typography variant="subtitle1" component="h3" sx={{ mt: 2 }}>
            Recent manifest versions
          </Typography>
          {view.activations.length === 0 ? (
            <Typography variant="body2">No manifest version has been activated.</Typography>
          ) : (
            <Table size="small" aria-label="Recent manifest versions">
              <TableHead>
                <TableRow>
                  <TableCell>State</TableCell>
                  <TableCell>Sequence</TableCell>
                  <TableCell>Manifest</TableCell>
                  <TableCell>Receipt</TableCell>
                  <TableCell>Updated</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {view.activations.map((row) => (
                  <TableRow key={row.manifest_digest}>
                    <TableCell>
                      <StateChip state={row.state} />
                    </TableCell>
                    <TableCell>{row.manifest_sequence}</TableCell>
                    <TableCell sx={{ wordBreak: "break-all" }}>{row.manifest_digest}</TableCell>
                    <TableCell>{row.receipt_id}</TableCell>
                    <TableCell>{new Date(row.updated_at).toLocaleString()}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </Paper>
      )}

      <ReleaseTransitionDialog
        open={target !== null}
        toState={target}
        manifestDigest={stagingNew ? "" : (view?.manifest_digest ?? "")}
        digestEditable={stagingNew || !view?.manifest_digest}
        submitting={transition.isPending}
        errorMessage={errorMessage}
        onCancel={() => setTarget(null)}
        onSubmit={(request) => transition.mutate(request)}
      />
    </Box>
  );
}
