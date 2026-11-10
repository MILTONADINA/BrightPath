import { useRef } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import Alert from '@mui/material/Alert';
import Button from '@mui/material/Button';
import Dialog from '@mui/material/Dialog';
import DialogActions from '@mui/material/DialogActions';
import DialogContent from '@mui/material/DialogContent';
import DialogContentText from '@mui/material/DialogContentText';
import DialogTitle from '@mui/material/DialogTitle';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import { fetchFeeStructures } from '@/lib/api/financial/invoices';
import {
  feePolicyErrorMessage,
  publishFeePolicyDraft,
  type FeePolicyVersion,
} from '@/lib/api/financial/fee-policies';
import {
  FEE_POLICY_PROBLEM_LABELS,
  feePolicyDraftProblems,
} from '@/lib/api/financial/fee-policy-rules';
import { newOperationId } from './operation-id';

interface Props {
  policy: FeePolicyVersion;
  onClose: () => void;
  onPublished: (version: FeePolicyVersion) => void;
}

/**
 * Publishing freezes exactly the revision shown here. Only an approver who did
 * not draft it can publish (BP-FEE-POLICY-PUBLISH-AC-001); the server enforces that.
 */
export function FeePolicyPublishDialog({ policy, onClose, onPublished }: Props) {
  const queryClient = useQueryClient();
  const attempt = useRef<{ id: string; digest: string } | null>(null);
  const feesQuery = useQuery({
    queryKey: ['fee-policy-fee-items', policy.academic_year_id],
    queryFn: () => fetchFeeStructures(policy.academic_year_id),
  });
  const problems = feePolicyDraftProblems(policy);
  const selectedFees = (feesQuery.data ?? []).filter((fee) => policy.fee_structure_ids.includes(fee.id));

  const publish = useMutation({
    mutationFn: () => {
      // Retrying the same publish reuses its operation id; the server replays one frozen version.
      const digest = `${policy.id}:${policy.revision}`;
      const current = attempt.current?.digest === digest ? attempt.current : { id: newOperationId(), digest };
      attempt.current = current;
      return publishFeePolicyDraft(policy.id, policy.revision, current.id);
    },
    onSuccess: async (version) => {
      await queryClient.invalidateQueries({ queryKey: ['fee-policies'] });
      onPublished(version);
    },
  });

  return (
    <Dialog open onClose={publish.isPending ? undefined : onClose} fullWidth maxWidth="sm">
      <DialogTitle>Publish “{policy.name}”?</DialogTitle>
      <DialogContent>
        <Stack spacing={1.5} sx={{ mt: 1 }}>
          <DialogContentText>
            This freezes revision {policy.revision}. Invoices can be issued only from a published version. Later edits
            start a new draft and do not change this version.
          </DialogContentText>
          <Typography variant="body2">Currency: {policy.currency ?? 'not set'}</Typography>
          <Typography variant="body2">
            Due: {policy.due_rule ? `${policy.due_rule.replace(/_/g, ' ')}, offset ${policy.due_offset}` : 'not set'}
          </Typography>
          <Typography variant="body2">
            Discount order: {policy.discount_precedence.length > 0 ? policy.discount_precedence.join(', ') : 'not set'}
          </Typography>
          <Typography variant="subtitle2">Fee items</Typography>
          {selectedFees.map((fee) => (
            <Typography key={fee.id} variant="body2">
              {fee.name}: {fee.amount}
            </Typography>
          ))}
          {feesQuery.isError && <Alert severity="warning">Fee item names could not be loaded.</Alert>}
          {problems.length > 0 && (
            <Alert severity="warning">
              Cannot publish until this draft has {problems.map((p) => FEE_POLICY_PROBLEM_LABELS[p]).join('; ')}.
            </Alert>
          )}
          {publish.isError && <Alert severity="error">{feePolicyErrorMessage(publish.error, 'Could not publish this draft.')}</Alert>}
        </Stack>
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose} disabled={publish.isPending}>Cancel</Button>
        <Button variant="contained" onClick={() => publish.mutate()} disabled={problems.length > 0 || publish.isPending}>
          Publish revision {policy.revision}
        </Button>
      </DialogActions>
    </Dialog>
  );
}
