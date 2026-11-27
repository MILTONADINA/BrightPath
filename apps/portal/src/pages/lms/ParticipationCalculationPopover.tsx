import { useId, useState } from "react";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Popover from "@mui/material/Popover";
import Typography from "@mui/material/Typography";
import type { ParticipationIndicatorRow } from "@/lib/api/analytics";

function formatDay(iso: string): string {
  const date = new Date(iso);
  return Number.isNaN(date.getTime()) ? iso : date.toLocaleDateString();
}

function sourceList(names: readonly string[]): string {
  return names.length > 0 ? names.join(", ") : "none";
}

/**
 * "How is this calculated?" (US-63.1, Screen Requirements). A focusable button
 * opens a popover with the definition, its version, the window and the
 * sources present, missing and stale. MUI Popover moves focus into the
 * dialog and Escape closes it, so it is reachable and dismissible by keyboard.
 */
export function ParticipationCalculationPopover({ row }: { row: ParticipationIndicatorRow }) {
  const [anchor, setAnchor] = useState<HTMLElement | null>(null);
  const titleId = useId();
  const open = anchor !== null;
  return (
    <>
      <Button
        size="small"
        variant="text"
        aria-haspopup="dialog"
        aria-expanded={open}
        onClick={(event) => setAnchor(event.currentTarget)}
      >
        How is this calculated?
      </Button>
      <Popover
        open={open}
        anchorEl={anchor}
        onClose={() => setAnchor(null)}
        anchorOrigin={{ vertical: "bottom", horizontal: "left" }}
        slotProps={{ paper: { role: "dialog", "aria-labelledby": titleId } as Record<string, unknown> }}
      >
        <Box sx={{ p: 2, maxWidth: 360, display: "flex", flexDirection: "column", gap: 1 }}>
          <Typography id={titleId} variant="subtitle2" component="h3">
            How this value is calculated
          </Typography>
          <Typography variant="body2">
            Definition: {row.definitionId} (version {row.version})
          </Typography>
          <Typography variant="body2">
            Window: {formatDay(row.windowStart)} to {formatDay(row.windowEnd)}
          </Typography>
          <Typography variant="body2">Sources used: {sourceList(row.completeness.present)}</Typography>
          <Typography variant="body2">Sources missing: {sourceList(row.completeness.missing)}</Typography>
          <Typography variant="body2">Sources out of date: {sourceList(row.completeness.stale)}</Typography>
          <Typography variant="body2" color="text.secondary">
            This is a count of recorded activity. It is not a quality score or a ranking, and it does not change marks
            or attendance.
          </Typography>
          <Button size="small" onClick={() => setAnchor(null)} sx={{ alignSelf: "flex-end" }}>
            Close
          </Button>
        </Box>
      </Popover>
    </>
  );
}
