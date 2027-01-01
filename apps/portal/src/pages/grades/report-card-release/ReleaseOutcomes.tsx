import { useEffect, useState } from "react";
import Alert from "@mui/material/Alert";
import Box from "@mui/material/Box";
import List from "@mui/material/List";
import ListItemText from "@mui/material/ListItemText";
import Typography from "@mui/material/Typography";
import { Pager } from "./Pager";
import { fetchOutcomes, reasonText, type Outcome } from "./release-api";

export function ReleaseOutcomes({ releaseId, organizationId }: { releaseId: string; organizationId: string }) {
  const [cursors, setCursors] = useState<Array<string | null>>([null]);
  const [page, setPage] = useState<{ data: Outcome[]; next_cursor: string | null } | null>(null);
  const [failed, setFailed] = useState(false);
  const after = cursors[cursors.length - 1];

  useEffect(() => {
    let live = true;
    setPage(null);
    setFailed(false);
    fetchOutcomes(releaseId, organizationId, after).then(
      (next) => live && setPage(next),
      () => live && setFailed(true),
    );
    return () => {
      live = false;
    };
  }, [releaseId, organizationId, after]);

  return (
    <Box>
      <Typography variant="h6" component="h2">Outcome per learner</Typography>
      {failed && <Alert severity="error">The outcomes could not be loaded.</Alert>}
      <List aria-label="Outcomes">
        {(page?.data ?? []).map((row) => (
          <ListItemText
            key={row.student_id}
            primary={row.name ?? "Removed learner"}
            secondary={
              row.outcome === "NOT_SENT"
                ? `Not sent: ${reasonText(row.reason)}`
                : `Held, sending is off. Guardians: ${row.guardian_count}`
            }
          />
        ))}
      </List>
      <Pager label="outcomes" cursors={cursors} next={page?.next_cursor ?? null} onChange={setCursors} />
    </Box>
  );
}
