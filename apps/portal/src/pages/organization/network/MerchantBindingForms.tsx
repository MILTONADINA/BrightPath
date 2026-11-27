import { useState } from "react";
import { useMutation } from "@tanstack/react-query";
import Alert from "@mui/material/Alert";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Checkbox from "@mui/material/Checkbox";
import Dialog from "@mui/material/Dialog";
import DialogActions from "@mui/material/DialogActions";
import DialogContent from "@mui/material/DialogContent";
import DialogTitle from "@mui/material/DialogTitle";
import FormControlLabel from "@mui/material/FormControlLabel";
import MenuItem from "@mui/material/MenuItem";
import Paper from "@mui/material/Paper";
import TextField from "@mui/material/TextField";
import Typography from "@mui/material/Typography";
import {
  describeAuthorityError,
  networkAuthorityApi,
  newIntentId,
  type MerchantBinding,
} from "./networkAuthorityApi";

const REF = /^[A-Za-z0-9._:-]{1,120}$/;

/** Maker: propose a binding. References only; never a key, secret or password. */
export function MerchantProposalForm({ organizationId, onDone }: { organizationId: string; onDone: () => void }) {
  const [operation, setOperation] = useState("");
  const [environment, setEnvironment] = useState<"sandbox" | "production">("sandbox");
  const [owner, setOwner] = useState("");
  const [account, setAccount] = useState("");
  const [intentId, setIntentId] = useState(newIntentId);
  const valid = REF.test(operation) && REF.test(owner) && REF.test(account);

  const propose = useMutation({
    mutationFn: () =>
      networkAuthorityApi.proposeMerchantBinding({
        organization_id: organizationId,
        intent_id: intentId,
        provider_operation_id: operation,
        environment,
        merchant_owner_ref: owner,
        merchant_account_ref: account,
      }),
    onSuccess: () => {
      setIntentId(newIntentId());
      setOwner("");
      setAccount("");
      onDone();
    },
  });

  return (
    <Paper variant="outlined" sx={{ p: 2, mb: 3 }}>
      <Typography variant="h6" component="h2" gutterBottom>
        Propose a binding
      </Typography>
      <Box sx={{ display: "flex", flexWrap: "wrap", gap: 2 }}>
        <TextField label="Provider operation" value={operation} onChange={(e) => setOperation(e.target.value)} size="small" />
        <TextField
          select
          label="Environment"
          value={environment}
          onChange={(e) => setEnvironment(e.target.value as "sandbox" | "production")}
          size="small"
          sx={{ minWidth: 160 }}
        >
          <MenuItem value="sandbox">Sandbox</MenuItem>
          <MenuItem value="production">Production</MenuItem>
        </TextField>
        <TextField label="Merchant owner reference" value={owner} onChange={(e) => setOwner(e.target.value)} size="small" />
        <TextField label="Merchant account reference" value={account} onChange={(e) => setAccount(e.target.value)} size="small" />
      </Box>
      <Typography variant="body2" color="text.secondary" sx={{ mt: 1 }}>
        Enter references only. Never enter API keys, secrets or passwords.
      </Typography>
      {propose.error && (
        <Alert severity="error" sx={{ mt: 2 }}>
          {describeAuthorityError(propose.error).message}
        </Alert>
      )}
      <Button variant="contained" sx={{ mt: 2 }} disabled={!valid || propose.isPending} onClick={() => propose.mutate()}>
        Propose
      </Button>
    </Paper>
  );
}

/** Approver: review the exact proposal and approve it with owner evidence. */
export function MerchantApprovalDialog({
  binding,
  onClose,
  onDone,
}: {
  binding: MerchantBinding;
  onClose: () => void;
  onDone: () => void;
}) {
  const [evidence, setEvidence] = useState("");
  const [verified, setVerified] = useState(false);
  const [intentId] = useState(newIntentId);

  const approve = useMutation({
    mutationFn: () =>
      networkAuthorityApi.approveMerchantBinding(binding.id, {
        organization_id: binding.organization_id,
        intent_id: intentId,
        reviewed_digest: binding.binding_digest,
        owner_verified: verified,
        owner_verification_ref: evidence || undefined,
      }),
    onSuccess: onDone,
  });

  return (
    <Dialog open onClose={onClose} aria-labelledby="approve-binding-title" maxWidth="sm" fullWidth>
      <DialogTitle id="approve-binding-title">Review merchant binding</DialogTitle>
      <DialogContent>
        <Typography>School: {binding.organization_id}</Typography>
        <Typography>Operation: {binding.provider_operation_id}</Typography>
        <Typography>Environment: {binding.environment}</Typography>
        <Typography>Owner: {binding.merchant_owner_ref}</Typography>
        <Typography>Account: {binding.merchant_account_ref}</Typography>
        <Typography variant="body2" color="text.secondary" sx={{ mt: 1, wordBreak: "break-all" }}>
          Review code: {binding.binding_digest}
        </Typography>
        <Alert severity="info" sx={{ my: 2 }}>
          You cannot approve a binding you proposed. If the binding changes after you open this review, approval is
          refused.
        </Alert>
        <TextField
          label="Owner verification evidence reference"
          value={evidence}
          onChange={(e) => setEvidence(e.target.value)}
          fullWidth
          size="small"
        />
        <FormControlLabel
          control={<Checkbox checked={verified} onChange={(e) => setVerified(e.target.checked)} />}
          label="I have verified the merchant owner against this evidence"
        />
        {approve.error && (
          <Alert severity="error" sx={{ mt: 2 }}>
            {describeAuthorityError(approve.error).message}
          </Alert>
        )}
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose}>Cancel</Button>
        <Button
          variant="contained"
          disabled={!verified || !REF.test(evidence) || approve.isPending}
          onClick={() => approve.mutate()}
        >
          Approve
        </Button>
      </DialogActions>
    </Dialog>
  );
}
