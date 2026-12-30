import { useState } from "react";
import { useSearchParams } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import Alert from "@mui/material/Alert";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Paper from "@mui/material/Paper";
import Table from "@mui/material/Table";
import TableBody from "@mui/material/TableBody";
import TableCell from "@mui/material/TableCell";
import TableContainer from "@mui/material/TableContainer";
import TableHead from "@mui/material/TableHead";
import TableRow from "@mui/material/TableRow";
import Typography from "@mui/material/Typography";
import {
  describeAuthorityError,
  networkAuthorityApi,
  newIntentId,
  type MerchantBinding,
} from "./networkAuthorityApi";
import { AuthorityQueryState, LeafScopeField, OnlineOnlyNote } from "./AuthorityStates";
import { isLeafId } from "./AuthorityStates.helpers";
import { MerchantApprovalDialog, MerchantProposalForm } from "./MerchantBindingForms";

const STATE_LABEL: Record<MerchantBinding["state"], string> = {
  proposed: "Proposed (awaiting independent approval)",
  active: "Active",
  superseded: "Superseded",
  revoked: "Revoked",
};

/**
 * FR-013 / FR-014 merchant binding maker/approver view. A maker proposes a
 * binding for one school; a DIFFERENT authorized person reviews the exact
 * proposal (its digest) and approves it. The server enforces the separation,
 * owner verification and substitution checks; this screen only displays them.
 */
export default function MerchantBindingsPage() {
  const [params, setParams] = useSearchParams();
  const leaf = params.get("leaf") ?? "";
  const [reviewing, setReviewing] = useState<MerchantBinding | null>(null);
  const [revokeIntent, setRevokeIntent] = useState(newIntentId);
  const queryClient = useQueryClient();
  const refresh = () => void queryClient.invalidateQueries({ queryKey: ["organization", "merchant-bindings"] });

  const query = useQuery({
    queryKey: ["organization", "merchant-bindings", leaf],
    queryFn: () => networkAuthorityApi.merchantBindings({ organization_id: leaf || undefined, limit: 50 }),
    retry: false,
  });

  const revoke = useMutation({
    mutationFn: (row: MerchantBinding) =>
      networkAuthorityApi.revokeMerchantBinding(row.id, {
        organization_id: row.organization_id,
        intent_id: revokeIntent,
        reason: "Revoked from the merchant binding screen",
      }),
    onSuccess: () => {
      setRevokeIntent(newIntentId());
      refresh();
    },
  });

  const rows = query.data?.data ?? [];
  return (
    <Box component="main" sx={{ p: 3 }}>
      <Typography variant="h4" component="h1" gutterBottom>
        Merchant bindings
      </Typography>
      <OnlineOnlyNote />
      <Alert severity="info" sx={{ mb: 2 }}>
        A binding ties one merchant account to one school and one payment operation. It becomes active only after a
        different person approves the exact proposal. Group membership or a staff assignment never grants this.
      </Alert>
      <LeafScopeField value={leaf} onChange={(value) => setParams(value ? { leaf: value } : {})} />
      {isLeafId(leaf) && <MerchantProposalForm organizationId={leaf} onDone={refresh} />}
      <AuthorityQueryState
        isLoading={query.isLoading}
        error={query.error}
        isEmpty={!!query.data && rows.length === 0}
        emptyText="No merchant bindings for schools you are authorized for."
      />
      {revoke.error && (
        <Alert severity="error" sx={{ my: 2 }}>
          {describeAuthorityError(revoke.error).message}
        </Alert>
      )}
      {rows.length > 0 && (
        <TableContainer component={Paper}>
          <Table size="small" aria-label="Merchant bindings">
            <TableHead>
              <TableRow>
                <TableCell>School</TableCell>
                <TableCell>Operation</TableCell>
                <TableCell>Environment</TableCell>
                <TableCell>Owner</TableCell>
                <TableCell>Account</TableCell>
                <TableCell>State</TableCell>
                <TableCell />
              </TableRow>
            </TableHead>
            <TableBody>
              {rows.map((row) => (
                <TableRow key={row.id}>
                  <TableCell>{row.organization_id}</TableCell>
                  <TableCell>{row.provider_operation_id}</TableCell>
                  <TableCell>{row.environment}</TableCell>
                  <TableCell>{row.merchant_owner_ref}</TableCell>
                  <TableCell>{row.merchant_account_ref}</TableCell>
                  <TableCell>{STATE_LABEL[row.state]}</TableCell>
                  <TableCell align="right" sx={{ whiteSpace: "nowrap" }}>
                    {row.state === "proposed" && <Button onClick={() => setReviewing(row)}>Review</Button>}
                    {(row.state === "proposed" || row.state === "active") && (
                      <Button color="warning" disabled={revoke.isPending} onClick={() => revoke.mutate(row)}>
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
      {reviewing && (
        <MerchantApprovalDialog
          binding={reviewing}
          onClose={() => setReviewing(null)}
          onDone={() => {
            setReviewing(null);
            refresh();
          }}
        />
      )}
    </Box>
  );
}
