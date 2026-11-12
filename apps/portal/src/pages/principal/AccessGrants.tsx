/**
 * Access list (FEATURE-30 US-30.3, US-30.4, US-30.5). Shows each person's
 * exact operations, school scope, effective dates and provenance, one keyset
 * page at a time. Grant, Narrow and Revoke appear only when the server allows
 * that operation now; the server checks again on every request.
 */
import { type ReactNode, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useSearchParams } from "react-router-dom";
import Alert from "@mui/material/Alert";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Chip from "@mui/material/Chip";
import Skeleton from "@mui/material/Skeleton";
import Stack from "@mui/material/Stack";
import Table from "@mui/material/Table";
import TableBody from "@mui/material/TableBody";
import TableCell from "@mui/material/TableCell";
import TableHead from "@mui/material/TableHead";
import TableRow from "@mui/material/TableRow";
import Typography from "@mui/material/Typography";
import { useAuth } from "@/contexts/AuthContext";
import { useOnlineStatus } from "@/hooks/useOnlineStatus";
import {
  type AccessDecision,
  type AccessGrant,
  checkOperations,
  correlationId,
  listGrants,
  operationLabel,
} from "./accessCapabilities";
import { GrantIssueDialog } from "./GrantIssueDialog";
import { type GrantChangeMode, GrantNarrowRevokeDialog } from "./GrantNarrowRevokeDialog";

const ACTION_OPERATIONS = ["access.grant.issue", "access.grant.narrow", "access.grant.revoke"] as const;

const STATUS_TEXT: Record<AccessGrant["status"], string> = {
  ACTIVE: "Active",
  REVOKED: "Removed",
  SUPERSEDED: "Replaced by a newer version",
};

function when(value: string | null, empty: string): string {
  return value ? new Date(value).toLocaleString() : empty;
}

export interface AccessGrantsViewProps {
  grants: AccessGrant[];
  decisions: Record<string, AccessDecision | undefined>;
  onChange: (grant: AccessGrant, mode: GrantChangeMode) => void;
}

/** The table alone, so tests can render it without the network. */
export function AccessGrantsView({ grants, decisions, onChange }: AccessGrantsViewProps) {
  const canNarrow = decisions["access.grant.narrow"]?.allowed === true;
  const canRevoke = decisions["access.grant.revoke"]?.allowed === true;
  if (grants.length === 0) return <Typography variant="body1">No access granted</Typography>;
  return (
    <Table size="small" aria-label="Access grants">
      <TableHead>
        <TableRow>
          <TableCell>Person</TableCell>
          <TableCell>Can do</TableCell>
          <TableCell>Scope</TableCell>
          <TableCell>Effective</TableCell>
          <TableCell>Status</TableCell>
          <TableCell>Granted by</TableCell>
          <TableCell>Actions</TableCell>
        </TableRow>
      </TableHead>
      <TableBody>
        {grants.map((g) => (
          <TableRow key={g.id}>
            <TableCell>{g.principal_id}</TableCell>
            <TableCell>
              <Stack direction="row" spacing={0.5} useFlexGap flexWrap="wrap">
                {g.operations.map((op) => (
                  <Chip key={op} size="small" label={operationLabel(op)} title={op} />
                ))}
              </Stack>
            </TableCell>
            <TableCell>{g.scope_kind === "SCHOOL" ? "This school only" : "Every school"}</TableCell>
            <TableCell>
              {when(g.effective_from, "now")} to {when(g.effective_to, "until removed")}
            </TableCell>
            <TableCell>{STATUS_TEXT[g.status] ?? g.status}</TableCell>
            <TableCell>
              {g.granted_by}
              {g.parent_grant_id ? " (narrowed or reinstated version)" : ""}
              <Typography variant="caption" display="block">on {when(g.created_at, "-")}</Typography>
            </TableCell>
            <TableCell>
              {g.status === "ACTIVE" && (
                <Stack direction="row" spacing={1}>
                  {canNarrow && (
                    <Button size="small" onClick={() => onChange(g, "narrow")}>Narrow</Button>
                  )}
                  {canRevoke && (
                    <Button size="small" color="error" onClick={() => onChange(g, "revoke")}>Revoke</Button>
                  )}
                </Stack>
              )}
            </TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}

export default function AccessGrants() {
  const { getCurrentOrganizationId } = useAuth();
  const organizationId = getCurrentOrganizationId();
  const [params] = useSearchParams();
  const principalId = params.get("principal") ?? undefined;
  const online = useOnlineStatus();
  const queryClient = useQueryClient();
  const [cursors, setCursors] = useState<Array<string | null>>([null]);
  const cursor = cursors[cursors.length - 1];
  const [issuing, setIssuing] = useState(false);
  const [change, setChange] = useState<{ grant: AccessGrant; mode: GrantChangeMode } | null>(null);

  const page = useQuery({
    queryKey: ["access-grants", organizationId, principalId, cursor],
    enabled: Boolean(organizationId),
    retry: false,
    queryFn: () => listGrants(organizationId as string, cursor, principalId),
  });
  const decisions = useQuery({
    queryKey: ["access-decisions", organizationId, ACTION_OPERATIONS.join(",")],
    enabled: Boolean(organizationId),
    staleTime: 0,
    queryFn: () => checkOperations(ACTION_OPERATIONS, organizationId),
  });
  const refresh = () => {
    setIssuing(false);
    setChange(null);
    void queryClient.invalidateQueries({ queryKey: ["access-grants"] });
    void queryClient.invalidateQueries({ queryKey: ["access-decisions"] });
  };

  const nextCursor = page.data?.next_cursor ?? null;
  let body: ReactNode;
  if (!online && !page.data) {
    body = <Alert severity="warning">Access changes need a connection.</Alert>;
  } else if (page.isLoading || decisions.isLoading) {
    body = <Skeleton variant="rectangular" height={240} aria-label="Loading access" />;
  } else if (page.isError || !page.data) {
    const ref = correlationId(page.error);
    body = (
      <Alert severity="error">
        Access could not be loaded.{ref ? ` Reference: ${ref}` : ""}
      </Alert>
    );
  } else {
    body = (
      <AccessGrantsView
        grants={page.data.items}
        decisions={decisions.data ?? {}}
        onChange={(grant, mode) => setChange({ grant, mode })}
      />
    );
  }

  return (
    <Box sx={{ p: 3 }}>
      <Stack direction="row" justifyContent="space-between" alignItems="center" sx={{ mb: 2 }}>
        <Typography variant="h5" component="h1">Access</Typography>
        {decisions.data?.["access.grant.issue"]?.allowed === true && organizationId && (
          <Button variant="contained" onClick={() => setIssuing(true)}>Grant access</Button>
        )}
      </Stack>
      {!online && page.data && (
        <Alert severity="warning" sx={{ mb: 2 }}>Access changes need a connection.</Alert>
      )}
      {body}
      <Stack direction="row" spacing={1} sx={{ mt: 2 }}>
        <Button disabled={cursors.length <= 1} onClick={() => setCursors((c) => c.slice(0, -1))}>Previous</Button>
        <Button disabled={!nextCursor} onClick={() => nextCursor && setCursors((c) => [...c, nextCursor])}>
          Next
        </Button>
      </Stack>
      {issuing && organizationId && (
        <GrantIssueDialog
          open
          organizationId={organizationId}
          principalId={principalId}
          onClose={() => setIssuing(false)}
          onIssued={refresh}
        />
      )}
      {change && (
        <GrantNarrowRevokeDialog
          open
          mode={change.mode}
          grant={change.grant}
          onClose={() => setChange(null)}
          onDone={refresh}
        />
      )}
    </Box>
  );
}
