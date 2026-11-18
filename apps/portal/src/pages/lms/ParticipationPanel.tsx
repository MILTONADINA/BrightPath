import { useState, type FormEvent } from "react";
import Alert from "@mui/material/Alert";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Chip from "@mui/material/Chip";
import Skeleton from "@mui/material/Skeleton";
import Table from "@mui/material/Table";
import TableBody from "@mui/material/TableBody";
import TableCell from "@mui/material/TableCell";
import TableHead from "@mui/material/TableHead";
import TableRow from "@mui/material/TableRow";
import TextField from "@mui/material/TextField";
import Typography from "@mui/material/Typography";
import { useOnlineStatus } from "@/hooks/useOnlineStatus";
import { useParticipationIndicators } from "@/hooks/useParticipationIndicators";
import {
  participationErrorOf,
  type ParticipationIndicatorQuery,
  type ParticipationIndicatorStatus,
} from "@/lib/api/analytics";
import { ParticipationCalculationPopover } from "./ParticipationCalculationPopover";
import { ParticipationContestDialog } from "./ParticipationContestDialog";

const PAGE_SIZE = 50;

/** Completeness chip text (Screen Requirements): never colour alone. */
export const COMPLETENESS_LABEL: Record<ParticipationIndicatorStatus, string> = {
  COMPLETE: "Complete",
  PARTIAL: "Partial",
  NO_DATA: "No data",
};

const isoDayStart = (day: string) => new Date(`${day}T00:00:00Z`).toISOString();
const isoDayEnd = (day: string) => new Date(`${day}T23:59:59Z`).toISOString();

interface Filters {
  classId: string;
  definitionId: string;
  fromDay: string;
  toDay: string;
}

function isDenied(error: unknown): boolean {
  const { status, code } = participationErrorOf(error);
  return status === 403 || code === "CAPABILITY.NOT_GRANTED";
}

/**
 * Participation panel (teacher) for feature 63 US-63.1. Each row shows one
 * learner's raw-count indicator with a "How is this calculated?" popover, a
 * text completeness chip and a "Contest" action. There is no rank, quality or
 * percentile column, and NO_DATA shows "No data", never 0. Online-only:
 * nothing is cached for offline use; offline shows a message instead.
 */
export function ParticipationPanel() {
  const isOnline = useOnlineStatus();
  const [filters, setFilters] = useState<Filters>({ classId: "", definitionId: "", fromDay: "", toDay: "" });
  const [query, setQuery] = useState<ParticipationIndicatorQuery | null>(null);
  const [contestValueId, setContestValueId] = useState<string | null>(null);
  const indicators = useParticipationIndicators(isOnline ? query : null);

  const ready = Object.values(filters).every((value) => value.trim().length > 0) && filters.fromDay <= filters.toDay;
  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (!ready) return;
    setQuery({
      classId: filters.classId.trim(),
      definitionId: filters.definitionId.trim(),
      from: isoDayStart(filters.fromDay),
      to: isoDayEnd(filters.toDay),
      limit: PAGE_SIZE,
      cursor: null,
    });
  };
  const field = (key: keyof Filters) => ({
    value: filters[key],
    onChange: (event: { target: { value: string } }) => setFilters((prev) => ({ ...prev, [key]: event.target.value })),
  });

  const page = indicators.data;
  return (
    <Box component="section" aria-labelledby="participation-panel-title" sx={{ display: "flex", flexDirection: "column", gap: 2 }}>
      <Typography id="participation-panel-title" variant="h6" component="h2">
        Participation
      </Typography>
      <Typography variant="body2" color="text.secondary">
        Counts of recorded activity for a class window. They are not quality scores or rankings, and a person can
        contest any value.
      </Typography>
      <Box component="form" onSubmit={submit} sx={{ display: "grid", gap: 2, gridTemplateColumns: { md: "repeat(4, 1fr) auto" } }}>
        <TextField label="Class section ID" size="small" required {...field("classId")} />
        <TextField label="Indicator definition ID" size="small" required {...field("definitionId")} />
        <TextField label="From" type="date" size="small" required InputLabelProps={{ shrink: true }} {...field("fromDay")} />
        <TextField label="To" type="date" size="small" required InputLabelProps={{ shrink: true }} {...field("toDay")} />
        <Button type="submit" variant="outlined" disabled={!ready || !isOnline}>
          Show indicators
        </Button>
      </Box>

      {!isOnline ? (
        <Alert severity="info">Participation indicators are online-only. Reconnect to see or contest them.</Alert>
      ) : query === null ? (
        <Typography variant="body2" color="text.secondary">
          Choose a class, an indicator definition and a window to see participation.
        </Typography>
      ) : indicators.isLoading ? (
        <Box aria-busy="true" aria-label="Loading participation indicators">
          {[0, 1, 2].map((key) => (
            <Skeleton key={key} variant="rectangular" height={40} sx={{ mb: 1 }} />
          ))}
        </Box>
      ) : indicators.isError ? (
        isDenied(indicators.error) ? (
          <Alert severity="warning">You do not have access to participation indicators for this class.</Alert>
        ) : (
          <Alert
            severity="error"
            action={
              <Button color="inherit" size="small" onClick={() => void indicators.refetch()}>
                Retry
              </Button>
            }
          >
            Participation indicators could not be loaded. Please try again.
          </Alert>
        )
      ) : !page || page.rows.length === 0 ? (
        <Typography variant="body2" color="text.secondary">
          No participation data for this window
        </Typography>
      ) : (
        <>
          <Table size="small" aria-label="Participation indicators">
            <TableHead>
              <TableRow>
                <TableCell>Learner</TableCell>
                <TableCell>Recorded activity</TableCell>
                <TableCell>Completeness</TableCell>
                <TableCell>Calculation</TableCell>
                <TableCell>Actions</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {page.rows.map((row) => (
                <TableRow key={row.valueId}>
                  <TableCell>{row.studentId}</TableCell>
                  <TableCell>{row.status === "NO_DATA" || row.value === null ? "No data" : row.value}</TableCell>
                  <TableCell>
                    <Chip size="small" variant="outlined" label={COMPLETENESS_LABEL[row.status]} />
                  </TableCell>
                  <TableCell>
                    <ParticipationCalculationPopover row={row} />
                  </TableCell>
                  <TableCell>
                    <Button size="small" variant="outlined" onClick={() => setContestValueId(row.valueId)}>
                      Contest
                    </Button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
          {page.nextCursor ? (
            <Button
              variant="text"
              sx={{ alignSelf: "flex-start" }}
              onClick={() => setQuery((prev) => (prev ? { ...prev, cursor: page.nextCursor } : prev))}
            >
              Next page
            </Button>
          ) : null}
        </>
      )}
      <ParticipationContestDialog valueId={contestValueId} onClose={() => setContestValueId(null)} />
    </Box>
  );
}

export default ParticipationPanel;
