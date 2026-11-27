/**
 * Versions list (FR-006, US-89.3, US-89.7): published, superseded and withdrawn
 * versions of one period are all retained and listed with their state in text.
 * Drafts are shown to editors as drafts and are never labelled current.
 */
import { useMemo, useState } from "react";
import Alert from "@mui/material/Alert";
import Button from "@mui/material/Button";
import Chip from "@mui/material/Chip";
import Skeleton from "@mui/material/Skeleton";
import Stack from "@mui/material/Stack";
import Table from "@mui/material/Table";
import TableBody from "@mui/material/TableBody";
import TableCell from "@mui/material/TableCell";
import TableContainer from "@mui/material/TableContainer";
import TableHead from "@mui/material/TableHead";
import TableRow from "@mui/material/TableRow";
import Typography from "@mui/material/Typography";
import {
  classifyTimetableFailure,
  formatSchoolTime,
  timetableFailureCopy,
  useCurrentPublication,
  useTimetableVersions,
  type TimetableVersionItem,
} from "@/hooks/useTimetablePublication";
import { VERSION_STATE_COLOR, VERSION_STATE_LABEL, versionLabel } from "./labels";
import { WithdrawDialog } from "./WithdrawDialog";

export interface VersionsListProps {
  periodId: string;
  timezone: string | null;
  /** Fallback publication pointer version (e.g. from the utilization report). */
  pointerVersion?: number | null;
  selectedVersionId: string | null;
  onSelectVersion: (version: TimetableVersionItem) => void;
  onOpenExceptions: (version: TimetableVersionItem) => void;
  onRequestSupersede?: () => void;
}

export function VersionsList(props: VersionsListProps) {
  const { periodId, timezone, pointerVersion, selectedVersionId } = props;
  const query = useTimetableVersions(periodId);
  const current = useCurrentPublication(periodId);
  const [withdrawTarget, setWithdrawTarget] = useState<TimetableVersionItem | null>(null);
  const [withdrawOpen, setWithdrawOpen] = useState(false);

  const versions = useMemo(
    () => query.data?.pages.flatMap((page) => page.items) ?? [],
    [query.data],
  );
  const labelById = useMemo(
    () => new Map(versions.map((v) => [v.id, versionLabel(v)])),
    [versions],
  );
  const live = current.data ?? null;
  const tz = (v: TimetableVersionItem) =>
    v.school_timezone ?? (live?.versionId === v.id ? live.schoolTimezone : null) ?? timezone;
  // The withdraw base is the CURRENT pointer version, read from the server. The row's
  // own base_version is the pointer it was drafted against and is never substituted.
  const baseVersionOf = (v: TimetableVersionItem | null) => {
    if (!v) return null;
    if (v.pointer_version !== null) return v.pointer_version;
    if (live?.versionId === v.id && live.pointerVersion !== null) return live.pointerVersion;
    return pointerVersion ?? null;
  };

  if (query.isLoading) {
    return (
      <Stack spacing={1} aria-busy="true" aria-label="Loading timetable versions">
        <Skeleton variant="rectangular" height={36} />
        <Skeleton variant="rectangular" height={36} />
        <Skeleton variant="rectangular" height={36} />
      </Stack>
    );
  }
  // With rows already shown, a failed refresh must not unmount the dialog (and its intent).
  if (query.isError && versions.length === 0) {
    return (
      <Alert severity="error" role="alert"
        action={<Button color="inherit" size="small" onClick={() => void query.refetch()}>Retry</Button>}>
        {timetableFailureCopy(classifyTimetableFailure(query.error))}
      </Alert>
    );
  }
  if (versions.length === 0) {
    return (
      <Typography color="text.secondary" role="status">
        No timetable versions exist for this period yet.
      </Typography>
    );
  }

  return (
    <>
      <TableContainer>
        <Table size="small" aria-label="Timetable versions">
          <TableHead>
            <TableRow>
              <TableCell>Version</TableCell>
              <TableCell>State</TableCell>
              <TableCell>Published</TableCell>
              <TableCell>Withdrawn</TableCell>
              <TableCell>Replaces</TableCell>
              <TableCell align="right">Actions</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {versions.map((v) => {
              const isDraft = v.state === "draft" || v.state === "validated";
              const selected = v.id === selectedVersionId;
              return (
                <TableRow key={v.id} selected={selected} hover>
                  <TableCell>{versionLabel(v)}</TableCell>
                  <TableCell>
                    <Chip size="small" label={VERSION_STATE_LABEL[v.state]} color={VERSION_STATE_COLOR[v.state]} />
                    {isDraft ? (
                      <Typography variant="caption" display="block" color="text.secondary">
                        Not published; never shown as current
                      </Typography>
                    ) : null}
                  </TableCell>
                  <TableCell>{v.published_at ? formatSchoolTime(v.published_at, tz(v)) : "Not published"}</TableCell>
                  <TableCell>{v.withdrawn_at ? formatSchoolTime(v.withdrawn_at, tz(v)) : "-"}</TableCell>
                  <TableCell>
                    {v.supersedes
                      ? (labelById.get(v.supersedes) ?? "An earlier version")
                      : "-"}
                  </TableCell>
                  <TableCell align="right">
                    <Stack direction="row" spacing={1} justifyContent="flex-end" flexWrap="wrap">
                      {!isDraft ? (
                        <Button size="small" onClick={() => props.onSelectVersion(v)}
                          aria-pressed={selected}
                          aria-label={`Show deliveries for ${versionLabel(v)}`}>
                          Deliveries
                        </Button>
                      ) : null}
                      <Button size="small" onClick={() => props.onOpenExceptions(v)}
                        aria-label={`Clash exceptions for ${versionLabel(v)}`}>
                        Exceptions
                      </Button>
                      {v.state === "published" ? (
                        <Button size="small" color="warning"
                          onClick={() => { setWithdrawTarget(v); setWithdrawOpen(true); }}
                          aria-label={`Withdraw or supersede ${versionLabel(v)}`}>
                          Withdraw / supersede
                        </Button>
                      ) : null}
                    </Stack>
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      </TableContainer>
      {query.hasNextPage ? (
        <Button sx={{ mt: 1 }} onClick={() => void query.fetchNextPage()} disabled={query.isFetchingNextPage}>
          {query.isFetchingNextPage ? "Loading..." : "Load more versions"}
        </Button>
      ) : null}
      <WithdrawDialog
        open={withdrawOpen}
        version={withdrawTarget}
        baseVersion={baseVersionOf(withdrawTarget)}
        timezone={withdrawTarget ? tz(withdrawTarget) : timezone}
        onClose={() => setWithdrawOpen(false)}
        onRequestSupersede={props.onRequestSupersede}
      />
    </>
  );
}

export default VersionsList;
