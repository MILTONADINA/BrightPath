/** Feature 93 FR-017: one keyset-paged list of drafts or published versions. */
import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import Alert from "@mui/material/Alert";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import CircularProgress from "@mui/material/CircularProgress";
import List from "@mui/material/List";
import ListItem from "@mui/material/ListItem";
import ListItemText from "@mui/material/ListItemText";
import Typography from "@mui/material/Typography";
import { failureText, type Page, type PolicyRow, type SchoolOption } from "./subscriptionPoliciesApi";

interface Props {
  title: string;
  emptyText: string;
  queryKey: readonly string[];
  load: (cursor?: string) => Promise<Page<PolicyRow>>;
  schools: SchoolOption[];
  /** Set for drafts only. */
  onPublish?: (id: string) => void;
  busy?: boolean;
}

export function PolicyList({ title, emptyText, queryKey, load, schools, onPublish, busy }: Props) {
  const [cursor, setCursor] = useState<string | undefined>();
  const page = useQuery({ queryKey: [...queryKey, cursor ?? null], queryFn: () => load(cursor), retry: false });
  const scope = (row: PolicyRow) =>
    row.tenant_id === null
      ? "Platform default"
      : (schools.find((s) => s.id === row.tenant_id)?.name ?? "A school");
  const next = page.data?.next_cursor;

  return (
    <Box component="section" aria-label={title}>
      <Typography variant="h5" component="h2">{title}</Typography>
      {page.isLoading && <CircularProgress size={28} aria-label={`Loading ${title}`} />}
      {page.isError && <Alert severity="error">{failureText(page.error)}</Alert>}
      {page.data && page.data.items.length === 0 && <Typography>{emptyText}</Typography>}
      <List>
        {page.data?.items.map((row) => (
          <ListItem key={row.id} disableGutters
            secondaryAction={
              onPublish && !row.published_at ? (
                <Button disabled={busy} sx={{ minHeight: 48 }} onClick={() => onPublish(row.id)}>Publish</Button>
              ) : undefined
            }>
            <ListItemText
              primary={`${scope(row)}${row.policy_version ? `, version ${row.policy_version}` : ""}${row.published_at ? " (published)" : ""}`}
              secondary={`From ${new Date(row.effective_at).toLocaleString()}: ${row.reason}`}
            />
          </ListItem>
        ))}
      </List>
      {(cursor || next) && (
        <Box sx={{ display: "flex", gap: 1 }}>
          <Button disabled={!cursor} onClick={() => setCursor(undefined)}>First page</Button>
          <Button disabled={!next} onClick={() => next && setCursor(next)}>Next page</Button>
        </Box>
      )}
    </Box>
  );
}
