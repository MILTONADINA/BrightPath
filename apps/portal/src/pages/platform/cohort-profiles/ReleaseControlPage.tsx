/** Online-only release control. Each read and action requires its own projection. */
import { useIsOperationAdmitted } from "@/components/navigation/capability-projection/useCapabilityProjection";
import { refusalCode } from "@/pages/tenancy-lifecycle/lifecycle-screen-shared";
import { ROSTER_NOTICE } from "@/pages/tenancy-lifecycle/platform/platform-lifecycle-shared";
import { ManifestActions } from "./ManifestActions";
import Alert from "@mui/material/Alert";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import List from "@mui/material/List";
import ListItem from "@mui/material/ListItem";
import Paper from "@mui/material/Paper";
import Table from "@mui/material/Table";
import TableBody from "@mui/material/TableBody";
import TableCell from "@mui/material/TableCell";
import TableContainer from "@mui/material/TableContainer";
import TableHead from "@mui/material/TableHead";
import TableRow from "@mui/material/TableRow";
import Typography from "@mui/material/Typography";
import { PageHeader } from "@/components/shared/PageHeader";
import { useOnlineStatus } from "@/hooks/useOnlineStatus";
import {
  failureReason,
  shortDigest,
  useCohortMembers,
  useReleaseManifests,
} from "@/hooks/cohort-profiles/useReleaseControl";
import type { ReleaseManifestItem } from "@/hooks/cohort-profiles/cohort-profiles-api";
import { CohortEmpty, CohortError, CohortLoading, OnlineOnlyNotice } from "./CohortProfileStates";

const when = (iso: string) => new Date(iso).toLocaleString();

function TransitionHistory({ manifest }: { manifest: ReleaseManifestItem }) {
  const history = manifest.transitions ?? [];
  if (history.length === 0) return <Typography variant="body2">No transitions recorded</Typography>;
  return (
    <List dense disablePadding aria-label={`Transition history of sequence ${manifest.sequence}`}>
      {history.map((t, i) => (
        <ListItem key={`${t.receipt_digest}-${i}`} disableGutters sx={{ display: "block" }}>
          <Typography variant="body2">
            {t.from_state ?? "(new)"} to {t.to_state}, {when(t.created_at)}
          </Typography>
          <Typography variant="caption" sx={{ fontFamily: "monospace", overflowWrap: "anywhere" }}>
            Receipt {t.receipt_digest}
          </Typography>
        </ListItem>
      ))}
    </List>
  );
}

function MoreButton({ label, onClick, busy }: { label: string; onClick: () => void; busy: boolean }) {
  return (
    <Button variant="outlined" onClick={onClick} disabled={busy} sx={{ alignSelf: "flex-start" }}>
      {busy ? "Loading…" : label}
    </Button>
  );
}

function ManifestsSection({ enabled }: { enabled: boolean }) {
  const m = useReleaseManifests(enabled);
  if (m.isLoading) return <CohortLoading label="Loading manifests" />;
  if (refusalCode(m.error) === "OPERATOR_ROSTER_UNVERIFIED") return <Alert severity="warning">{ROSTER_NOTICE}</Alert>;
  if (m.errorKind) return <CohortError kind={m.errorKind} onRetry={() => void m.refetch()} />;
  return (
    <Box sx={{ display: "flex", flexDirection: "column", gap: 2 }}>
      <Box component="section" aria-labelledby="verification-failures">
        <Typography id="verification-failures" variant="h6" component="h2" sx={{ mb: 1 }}>
          Verification failures
        </Typography>
        {m.failures.length === 0 ? (
          <Typography variant="body2">No verification failure recorded.</Typography>
        ) : (
          <List dense disablePadding>
            {m.failures.map((f, i) => (
              <ListItem key={`${f.created_at}-${i}`} disableGutters>
                <Alert severity="error" sx={{ width: "100%" }}>
                  Verification failed: {failureReason(f.outcome_code)} (reason code {f.outcome_code},{" "}
                  {f.action === "release.manifest.transition_refused" ? "transition" : "admission"},{" "}
                  {when(f.created_at)})
                </Alert>
              </ListItem>
            ))}
          </List>
        )}
      </Box>
      <Typography id="manifests" variant="h6" component="h2">
        Manifests
      </Typography>
      {m.items.length === 0 ? (
        <CohortEmpty
          title="No manifests"
          message="No signed manifest has been admitted in this environment. No operation is enabled."
        />
      ) : (
        <TableContainer component={Paper} variant="outlined">
          <Table size="small" aria-labelledby="manifests">
            <TableHead>
              <TableRow>
                <TableCell scope="col">Sequence</TableCell>
                <TableCell scope="col">State</TableCell>
                <TableCell scope="col">Cohort and profile</TableCell>
                <TableCell scope="col">Digest</TableCell>
                <TableCell scope="col">Transition history and receipts</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {m.items.map((item) => (
                <TableRow key={item.id}>
                  <TableCell component="th" scope="row">
                    {item.sequence}
                  </TableCell>
                  <TableCell>
                    {item.state}
                    <Typography variant="caption" display="block">
                      since {when(item.state_changed_at)}
                    </Typography>
                  </TableCell>
                  <TableCell sx={{ overflowWrap: "anywhere" }}>
                    {item.cohort_key} / {item.profile_key} v{item.profile_version}
                  </TableCell>
                  <TableCell sx={{ fontFamily: "monospace" }}>
                    <span title={item.manifest_digest}>{shortDigest(item.manifest_digest)}</span>
                    <Typography variant="caption" display="block">
                      Predecessor {shortDigest(item.predecessor_digest)}
                    </Typography>
                  </TableCell>
                  <TableCell>
                    <TransitionHistory manifest={item} />
                    <ManifestActions row={item} />
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TableContainer>
      )}
      {m.hasNextPage && (
        <MoreButton label="Load more manifests" onClick={() => void m.fetchNextPage()} busy={m.isFetchingNextPage} />
      )}
    </Box>
  );
}

function CohortsSection({ enabled }: { enabled: boolean }) {
  const c = useCohortMembers(enabled);
  if (c.isLoading) return <CohortLoading label="Loading cohorts" />;
  if (refusalCode(c.error) === "OPERATOR_ROSTER_UNVERIFIED") return <Alert severity="warning">{ROSTER_NOTICE}</Alert>;
  if (c.errorKind) return <CohortError kind={c.errorKind} onRetry={() => void c.refetch()} />;
  return (
    <Box sx={{ display: "flex", flexDirection: "column", gap: 2 }}>
      <Typography id="cohorts" variant="h6" component="h2">
        Cohort membership
      </Typography>
      {c.items.length === 0 ? (
        <CohortEmpty title="No cohort members" message="No tenant is in any release cohort." />
      ) : (
        <TableContainer component={Paper} variant="outlined">
          <Table size="small" aria-labelledby="cohorts">
            <TableHead>
              <TableRow>
                <TableCell scope="col">Cohort</TableCell>
                <TableCell scope="col">Tenant</TableCell>
                <TableCell scope="col">Status</TableCell>
                <TableCell scope="col">Added</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {c.items.map((member) => (
                <TableRow key={member.id}>
                  <TableCell component="th" scope="row">
                    {member.cohort_key}
                  </TableCell>
                  <TableCell sx={{ fontFamily: "monospace", overflowWrap: "anywhere" }}>{member.tenant_id}</TableCell>
                  <TableCell>{member.status}</TableCell>
                  <TableCell>{when(member.created_at)}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TableContainer>
      )}
      {c.hasNextPage && (
        <MoreButton label="Load more cohort members" onClick={() => void c.fetchNextPage()} busy={c.isFetchingNextPage} />
      )}
    </Box>
  );
}

const ReleaseControlPage = () => {
  const online = useOnlineStatus();
  const manifests = useIsOperationAdmitted("release.manifest.read");
  const cohorts = useIsOperationAdmitted("release.cohort.read");
  return (
    <Box sx={{ display: "flex", flexDirection: "column", gap: 3 }}>
      <PageHeader
        title="Release control"
        description="Signed manifests, transitions and cohorts. Changes require separate approval and verified signatures."
      />
      <OnlineOnlyNotice offline={!online} />
      {online && <ManifestActions />}
      {online && manifests && <ManifestsSection enabled />}
      {online && cohorts && <CohortsSection enabled />}
    </Box>
  );
};

export default ReleaseControlPage;
