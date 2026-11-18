/**
 * Exceptions drawer (US-89.2, FR-003, FR-004). Lists the reasoned clash
 * exceptions the server recorded for a version, each with its reviewer, reason,
 * exact offering versions and expiry, and shows a stale exception
 * (TIMETABLE.POLICY_STALE) as a CONFLICT for the reviewer to resolve: it is never
 * treated as granted and the current schedule stays in place. A draft also gets
 * the form to record a new exception.
 */
import { useMemo } from "react";
import Alert from "@mui/material/Alert";
import AlertTitle from "@mui/material/AlertTitle";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Chip from "@mui/material/Chip";
import Divider from "@mui/material/Divider";
import Drawer from "@mui/material/Drawer";
import IconButton from "@mui/material/IconButton";
import List from "@mui/material/List";
import ListItem from "@mui/material/ListItem";
import Skeleton from "@mui/material/Skeleton";
import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";
import CloseIcon from "@mui/icons-material/Close";
import {
  classifyTimetableFailure,
  formatSchoolTime,
  timetableFailureCopy,
  useVersionExceptions,
  type ClashExceptionItem,
  type DraftCollisionHint,
  type TimetableVersionItem,
} from "@/hooks/useTimetablePublication";
import { ExceptionForm } from "./ExceptionForm";
import { EXCEPTION_STATUS_COLOR, EXCEPTION_STATUS_LABEL, shortRef, versionLabel } from "./labels";

export interface ExceptionsDrawerProps {
  open: boolean;
  version: TimetableVersionItem | null;
  timezone: string | null;
  collisions?: readonly DraftCollisionHint[];
  onClose: () => void;
}

function ExceptionRow({ item, timezone }: { item: ClashExceptionItem; timezone: string | null }) {
  const stale = item.status === "stale";
  return (
    <ListItem disableGutters sx={{ display: "block", py: 1.5 }}>
      <Stack direction="row" spacing={1} alignItems="center" flexWrap="wrap">
        <Typography variant="subtitle2">
          {item.slot_no_a !== null && item.slot_no_b !== null
            ? `Slots ${item.slot_no_a} and ${item.slot_no_b}`
            : "Clash exception"}
        </Typography>
        <Chip size="small" label={EXCEPTION_STATUS_LABEL[item.status]} color={EXCEPTION_STATUS_COLOR[item.status]} />
      </Stack>
      <Typography variant="body2">Reason: {item.reason || "Not recorded"}</Typography>
      <Typography variant="body2" color="text.secondary">
        Reviewer ref {shortRef(item.reviewer_id)} - expires {formatSchoolTime(item.expires_at, timezone)}
      </Typography>
      <Typography variant="body2" color="text.secondary">
        Offering versions:{" "}
        {item.offering_version_ids.length > 0
          ? item.offering_version_ids.map(shortRef).join(", ")
          : "Not recorded"}
        {item.accommodation_version !== null
          ? ` - accommodation policy version ${item.accommodation_version}`
          : ""}
      </Typography>
      {stale ? (
        <Alert severity="warning" role="alert" sx={{ mt: 1 }}>
          <AlertTitle>Conflict: the policy changed</AlertTitle>
          The offering or accommodation policy changed after this exception was drafted, so it
          cannot be published and does not excuse the clash. The current schedule is preserved.
          Review the clash under the current policy and record a new exception if it still applies.
        </Alert>
      ) : null}
    </ListItem>
  );
}

export function ExceptionsDrawer({ open, version, timezone, collisions, onClose }: ExceptionsDrawerProps) {
  const query = useVersionExceptions(open ? version?.id : undefined);
  const items = useMemo(() => query.data?.pages.flatMap((p) => p.items) ?? [], [query.data]);
  const staleCount = items.filter((i) => i.status === "stale").length;
  const isDraft = version?.state === "draft" || version?.state === "validated";

  return (
    // keepMounted: closing the drawer must not drop an unresolved request's intent.
    <Drawer anchor="right" open={open} onClose={onClose} keepMounted
      slotProps={{ paper: { sx: { width: { xs: "100%", sm: 480 }, p: 2 } } }}>
      <Box role="region" aria-labelledby="timetable-exceptions-title">
        <Stack direction="row" alignItems="center" justifyContent="space-between">
          <Typography id="timetable-exceptions-title" variant="h6" component="h2">
            Clash exceptions{version ? ` - ${versionLabel(version)}` : ""}
          </Typography>
          <IconButton aria-label="Close clash exceptions" onClick={onClose}>
            <CloseIcon />
          </IconButton>
        </Stack>

        {staleCount > 0 ? (
          <Alert severity="warning" sx={{ mt: 1 }}>
            {staleCount === 1
              ? "1 exception is stale and needs your review."
              : `${staleCount} exceptions are stale and need your review.`}
          </Alert>
        ) : null}

        {query.isLoading ? (
          <Stack spacing={1} sx={{ mt: 2 }} aria-busy="true">
            <Skeleton variant="rectangular" height={56} />
            <Skeleton variant="rectangular" height={56} />
          </Stack>
        ) : query.isError ? (
          <Alert severity="error" role="alert" sx={{ mt: 2 }}
            action={<Button color="inherit" size="small" onClick={() => void query.refetch()}>Retry</Button>}>
            {timetableFailureCopy(classifyTimetableFailure(query.error))}
          </Alert>
        ) : items.length === 0 ? (
          <Typography color="text.secondary" sx={{ mt: 2 }} role="status">
            No clash exceptions are recorded for this version.
          </Typography>
        ) : (
          <List aria-label="Recorded clash exceptions">
            {items.map((item) => (
              <ExceptionRow key={item.id} item={item} timezone={timezone} />
            ))}
          </List>
        )}
        {query.hasNextPage ? (
          <Button onClick={() => void query.fetchNextPage()} disabled={query.isFetchingNextPage}>
            {query.isFetchingNextPage ? "Loading..." : "Load more exceptions"}
          </Button>
        ) : null}

        {version && isDraft ? (
          <>
            <Divider sx={{ my: 2 }} />
            <ExceptionForm draftId={version.id} timezone={timezone} collisions={collisions} />
          </>
        ) : version ? (
          <Typography variant="body2" color="text.secondary" sx={{ mt: 2 }}>
            Exceptions are recorded on a draft before it is validated and published.
          </Typography>
        ) : null}
      </Box>
    </Drawer>
  );
}

export default ExceptionsDrawer;
