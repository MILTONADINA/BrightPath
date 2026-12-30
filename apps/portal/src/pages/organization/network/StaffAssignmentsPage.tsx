import { useState } from "react";
import { useSearchParams } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import Alert from "@mui/material/Alert";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Dialog from "@mui/material/Dialog";
import DialogActions from "@mui/material/DialogActions";
import DialogContent from "@mui/material/DialogContent";
import DialogTitle from "@mui/material/DialogTitle";
import Paper from "@mui/material/Paper";
import Table from "@mui/material/Table";
import TableBody from "@mui/material/TableBody";
import TableCell from "@mui/material/TableCell";
import TableContainer from "@mui/material/TableContainer";
import TableHead from "@mui/material/TableHead";
import TableRow from "@mui/material/TableRow";
import TextField from "@mui/material/TextField";
import Typography from "@mui/material/Typography";
import {
  describeAuthorityError,
  networkAuthorityApi,
  newIntentId,
  type StaffAssignment,
} from "./networkAuthorityApi";
import { AuthorityQueryState, LeafScopeField, OnlineOnlyNote } from "./AuthorityStates";
import { isLeafId } from "./AuthorityStates.helpers";

function stateOf(row: StaffAssignment): string {
  if (row.revoked_at) return "Revoked";
  const now = Date.now();
  if (new Date(row.effective_from).getTime() > now) return "Scheduled";
  if (row.effective_to && new Date(row.effective_to).getTime() <= now) return "Ended";
  return "Current";
}

/**
 * FR-010 staff-to-leaf assignments for one school: list and revocation. Being
 * listed in the group directory grants nothing; only a current assignment
 * permits its exact operation, and the server rechecks it on every request.
 */
export default function StaffAssignmentsPage() {
  const [params, setParams] = useSearchParams();
  const leaf = params.get("leaf") ?? "";
  const [after, setAfter] = useState<string | undefined>();
  const [target, setTarget] = useState<StaffAssignment | null>(null);
  const [reason, setReason] = useState("");
  const [intentId, setIntentId] = useState(newIntentId);
  const queryClient = useQueryClient();

  const query = useQuery({
    queryKey: ["organization", "staff-assignments", leaf, after],
    queryFn: () => networkAuthorityApi.staffAssignments({ organization_id: leaf, after, limit: 25 }),
    enabled: isLeafId(leaf),
    retry: false,
  });

  const revoke = useMutation({
    mutationFn: () =>
      networkAuthorityApi.revokeStaffAssignment(target!.id, { organization_id: leaf, intent_id: intentId, reason }),
    onSuccess: () => {
      setTarget(null);
      setReason("");
      setIntentId(newIntentId());
      void queryClient.invalidateQueries({ queryKey: ["organization", "staff-assignments", leaf] });
    },
  });

  const rows = query.data?.data ?? [];
  return (
    <Box component="main" sx={{ p: 3 }}>
      <Typography variant="h4" component="h1" gutterBottom>
        Staff assignments
      </Typography>
      <OnlineOnlyNote />
      <Alert severity="info" sx={{ mb: 2 }}>
        Group directory presence does not grant access. Only a current assignment permits its exact operation in its
        school.
      </Alert>
      <LeafScopeField
        value={leaf}
        onChange={(value) => {
          setAfter(undefined);
          setParams(value ? { leaf: value } : {});
        }}
      />
      {isLeafId(leaf) && (
        <AuthorityQueryState
          isLoading={query.isLoading}
          error={query.error}
          isEmpty={!!query.data && rows.length === 0}
          emptyText="No assignments for this school."
        />
      )}
      {rows.length > 0 && (
        <TableContainer component={Paper}>
          <Table size="small" aria-label="Staff assignments">
            <TableHead>
              <TableRow>
                <TableCell>Staff member</TableCell>
                <TableCell>Operation</TableCell>
                <TableCell>From</TableCell>
                <TableCell>To</TableCell>
                <TableCell>State</TableCell>
                <TableCell />
              </TableRow>
            </TableHead>
            <TableBody>
              {rows.map((row) => (
                <TableRow key={row.id}>
                  <TableCell>{row.staff_user_id}</TableCell>
                  <TableCell>{row.operation_id}</TableCell>
                  <TableCell>{new Date(row.effective_from).toLocaleString()}</TableCell>
                  <TableCell>{row.effective_to ? new Date(row.effective_to).toLocaleString() : "Open"}</TableCell>
                  <TableCell>{stateOf(row)}</TableCell>
                  <TableCell align="right">
                    {!row.revoked_at && (
                      <Button color="warning" onClick={() => setTarget(row)}>
                        Revoke
                      </Button>
                    )}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TableContainer>
      )}
      <Box sx={{ display: "flex", gap: 1, mt: 2 }}>
        <Button disabled={!after} onClick={() => setAfter(undefined)}>
          First page
        </Button>
        <Button
          disabled={!query.data?.meta.hasMore}
          onClick={() => setAfter(query.data?.meta.nextCursor ?? undefined)}
        >
          Next
        </Button>
      </Box>

      <Dialog open={!!target} onClose={() => setTarget(null)} aria-labelledby="revoke-assignment-title">
        <DialogTitle id="revoke-assignment-title">Revoke assignment</DialogTitle>
        <DialogContent>
          <Typography sx={{ mb: 2 }}>
            The staff member loses this operation in this school at their next request.
          </Typography>
          <TextField
            label="Reason"
            value={reason}
            onChange={(event) => setReason(event.target.value)}
            fullWidth
            required
            inputProps={{ maxLength: 500 }}
          />
          {revoke.error && (
            <Alert severity="error" sx={{ mt: 2 }}>
              {describeAuthorityError(revoke.error).message}
            </Alert>
          )}
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setTarget(null)}>Cancel</Button>
          <Button color="warning" disabled={!reason.trim() || revoke.isPending} onClick={() => revoke.mutate()}>
            Revoke
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}
