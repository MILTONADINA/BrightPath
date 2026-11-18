/**
 * Profile Claims panel (feature 08 US-08.1, FR-001, Screen Requirements:
 * country / preset / locale settings). Each country, language or provider is
 * shown as "Evidenced" or "Not yet available" in words plus an icon, never by
 * colour alone and never as "coming soon". Read-only and online-only.
 */
import Box from "@mui/material/Box";
import Chip from "@mui/material/Chip";
import Paper from "@mui/material/Paper";
import Table from "@mui/material/Table";
import TableBody from "@mui/material/TableBody";
import TableCell from "@mui/material/TableCell";
import TableContainer from "@mui/material/TableContainer";
import TableHead from "@mui/material/TableHead";
import TableRow from "@mui/material/TableRow";
import Typography from "@mui/material/Typography";
import CheckCircleOutlineIcon from "@mui/icons-material/CheckCircleOutline";
import RemoveCircleOutlineIcon from "@mui/icons-material/RemoveCircleOutline";
import { PageHeader } from "@/components/shared/PageHeader";
import { useOnlineStatus } from "@/hooks/useOnlineStatus";
import { useProfileClaims } from "@/hooks/cohort-profiles/useProfileClaims";
import type { ProfileCellStatus } from "@/hooks/cohort-profiles/cohort-profiles-api";
import {
  CohortEmpty,
  CohortError,
  CohortLoading,
  OnlineOnlyNotice,
} from "./CohortProfileStates";

const DIMENSION_TITLE: Record<string, string> = {
  country: "Countries",
  locale: "Languages",
  provider: "Providers",
};

const CLAIM_STATUS_LABEL: Record<ProfileCellStatus, string> = {
  EVIDENCED: "Evidenced",
  UNAVAILABLE: "Not yet available",
};

function dimensionTitle(dimension: string): string {
  return DIMENSION_TITLE[dimension] ?? dimension.replace(/[_.-]+/g, " ");
}

function ClaimStatus({ status }: { status: ProfileCellStatus }) {
  const evidenced = status === "EVIDENCED";
  return (
    <Chip
      size="small"
      variant={evidenced ? "filled" : "outlined"}
      color={evidenced ? "success" : "default"}
      icon={
        evidenced ? (
          <CheckCircleOutlineIcon aria-hidden="true" />
        ) : (
          <RemoveCircleOutlineIcon aria-hidden="true" />
        )
      }
      label={CLAIM_STATUS_LABEL[status]}
    />
  );
}

const ProfileClaimsPanel = () => {
  const online = useOnlineStatus();
  const { isLoading, errorKind, refetch, data, groups } = useProfileClaims(online);

  let body: JSX.Element;
  if (!online) {
    body = <OnlineOnlyNotice offline />;
  } else if (isLoading) {
    body = <CohortLoading label="Loading profile claims" />;
  } else if (errorKind) {
    body = <CohortError kind={errorKind} onRetry={() => void refetch()} />;
  } else if (!data || groups.length === 0) {
    body = (
      <CohortEmpty
        title="No profile cells"
        message="No release profile cell exists. Nothing is available until a cell is evidenced."
      />
    );
  } else {
    body = (
      <Box sx={{ display: "flex", flexDirection: "column", gap: 3 }}>
        <Typography variant="body2">
          {data.profile
            ? `Release profile ${data.profile.profile_key}, version ${data.profile.version}.`
            : "No active signed release profile: every cell is not yet available."}
        </Typography>
        {groups.map((group) => {
          const headingId = `claims-${group.dimension}`;
          const evidenced = group.cells.filter((c) => c.status === "EVIDENCED").length;
          return (
            <Box component="section" key={group.dimension} aria-labelledby={headingId}>
              <Typography id={headingId} variant="h6" component="h2" sx={{ mb: 1 }}>
                {dimensionTitle(group.dimension)} ({evidenced} of {group.cells.length} evidenced)
              </Typography>
              <TableContainer component={Paper} variant="outlined">
                <Table size="small" aria-labelledby={headingId}>
                  <TableHead>
                    <TableRow>
                      <TableCell scope="col">Name</TableCell>
                      <TableCell scope="col">Code</TableCell>
                      <TableCell scope="col">Status</TableCell>
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {group.cells.map((cell) => (
                      <TableRow key={`${cell.dimension}:${cell.subject}`}>
                        <TableCell
                          scope="row"
                          component="th"
                          sx={{ overflowWrap: "anywhere", maxWidth: 360 }}
                        >
                          {cell.label}
                        </TableCell>
                        <TableCell>{cell.subject}</TableCell>
                        <TableCell>
                          <ClaimStatus status={cell.status} />
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </TableContainer>
            </Box>
          );
        })}
      </Box>
    );
  }

  return (
    <Box sx={{ display: "flex", flexDirection: "column", gap: 3 }}>
      <PageHeader
        title="Profile claims"
        description="What the release profile evidences. A missing cell is never available."
      />
      {online && <OnlineOnlyNotice offline={false} />}
      <Typography variant="body2" role="note">
        The draft profile is English-only. Other languages stay not yet available until their
        login and recovery journeys pass locale admission.
      </Typography>
      {body}
    </Box>
  );
};

export default ProfileClaimsPanel;
