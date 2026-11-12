/**
 * One graduation card: its own projection with loading, empty, error with
 * retry, and denied states. Cards never share a status: each one renders only
 * the rows of its own backend read.
 */
import type { ReactNode } from "react";
import Alert from "@mui/material/Alert";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Card from "@mui/material/Card";
import CardContent from "@mui/material/CardContent";
import CardHeader from "@mui/material/CardHeader";
import Skeleton from "@mui/material/Skeleton";
import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";
import LockOutlinedIcon from "@mui/icons-material/LockOutlined";
import InboxOutlinedIcon from "@mui/icons-material/InboxOutlined";
import type { GraduationList } from "./useGraduationList";

interface GraduationListCardProps<T> {
  id: string;
  title: string;
  description: string;
  emptyText: string;
  list: GraduationList<T>;
  renderRow: (row: T) => ReactNode;
  getKey: (row: T) => string;
  toolbar?: ReactNode;
}

export function GraduationListCard<T>({
  id,
  title,
  description,
  emptyText,
  list,
  renderRow,
  getKey,
  toolbar,
}: GraduationListCardProps<T>) {
  const headingId = `${id}-heading`;
  return (
    <Card component="section" aria-labelledby={headingId} variant="outlined">
      <CardHeader
        title={
          <Typography id={headingId} variant="h6" component="h2">
            {title}
          </Typography>
        }
        subheader={description}
        action={toolbar}
      />
      <CardContent>
        <Box aria-live="polite" aria-busy={list.isLoading}>
          {list.isLoading ? (
            <Stack spacing={1} aria-label={`Loading ${title}`}>
              <Skeleton variant="rounded" height={56} />
              <Skeleton variant="rounded" height={56} />
            </Stack>
          ) : list.isDenied ? (
            <Alert severity="info" icon={<LockOutlinedIcon />}>
              You do not have access to {title.toLowerCase()} for this school.
            </Alert>
          ) : list.isError ? (
            <Alert
              severity="error"
              action={
                <Button color="inherit" size="small" onClick={list.retry}>
                  Retry
                </Button>
              }
            >
              {title} could not be loaded. Check your connection and retry.
            </Alert>
          ) : list.rows.length === 0 ? (
            <Stack
              direction="row"
              spacing={1}
              sx={{ alignItems: "center", color: "text.secondary", py: 2 }}
            >
              <InboxOutlinedIcon aria-hidden />
              <Typography>{emptyText}</Typography>
            </Stack>
          ) : (
            <Stack component="ul" spacing={1} sx={{ listStyle: "none", m: 0, p: 0 }}>
              {list.rows.map((row) => (
                <Box
                  component="li"
                  key={getKey(row)}
                  sx={{ border: 1, borderColor: "divider", borderRadius: 1, p: 1.5 }}
                >
                  {renderRow(row)}
                </Box>
              ))}
            </Stack>
          )}
        </Box>
        {list.historyTruncated && (
          <Alert severity="warning" sx={{ mt: 2 }}>
            Some history was cut to keep this page small. Narrow the list to see all of it.
          </Alert>
        )}
        {list.hasMore && !list.isError && (
          <Button
            sx={{ mt: 2 }}
            variant="outlined"
            onClick={list.loadMore}
            disabled={list.isLoadingMore}
          >
            {list.isLoadingMore ? "Loading..." : "Load more"}
          </Button>
        )}
      </CardContent>
    </Card>
  );
}

/** Small label/value line used inside a card row. */
export function GraduationField({ label, value }: { label: string; value: ReactNode }) {
  return (
    <Typography variant="body2" component="div">
      <Box component="span" sx={{ color: "text.secondary", mr: 0.5 }}>
        {label}:
      </Box>
      {value}
    </Typography>
  );
}
