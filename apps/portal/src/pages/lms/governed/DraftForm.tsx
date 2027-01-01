/**
 * One draft: a new record, or the release or withdrawal of one in force. The
 * same content keeps its intent id until the server has accepted it.
 */
import { useState } from 'react';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import MenuItem from '@mui/material/MenuItem';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { academicFailure } from '@/lib/api/academic-versions';
import { PostPicker } from './PostPicker';
import { draftRecord, type GovernedRow } from './governedApi';
import { FAMILIES, PROOF_KINDS, type Family } from './governedCopy';
import { useKeptIntent } from './useKeptIntent';

export function DraftForm({
  family,
  schoolId,
  target,
  ending,
  online,
  onDone,
}: {
  family: Family;
  schoolId: string;
  /** The record in force that is changed or ended; none for a new record. */
  target: GovernedRow | null;
  ending: boolean;
  online: boolean;
  onDone: () => void;
}) {
  const spec = FAMILIES[family];
  const [posts, setPosts] = useState<string[]>(target?.items?.map((item) => item.contributionId) ?? []);
  const [policy, setPolicy] = useState(target?.policyRef ?? '');
  const [kind, setKind] = useState(target?.proofKind ?? '');
  const [receipt, setReceipt] = useState(target?.receiptRef ?? '');
  const [reason, setReason] = useState('');
  const { intentFor, settle } = useKeptIntent();
  const queryClient = useQueryClient();

  const content = () => {
    const common = {
      schoolId,
      action: ending ? spec.stop : spec.start,
      baseVersion: target?.version ?? 0,
      reason: reason.trim(),
    };
    if (family === 'discussion-holds')
      return { ...common, contributionId: target ? target.chainId : posts[0] };
    if (family === 'discussion-retention')
      return {
        ...common,
        planKey: target?.chainId,
        policyRef: policy.trim(),
        items: ending
          ? target?.items
          : posts.map((contributionId) => ({ kind: 'contribution', contributionId })),
      };
    return { ...common, proofKind: kind, receiptRef: receipt.trim() };
  };
  const ready =
    reason.trim() !== '' &&
    (family === 'discussion-holds'
      ? target !== null || posts.length === 1
      : family === 'discussion-retention'
        ? policy.trim() !== '' && (ending || posts.length > 0)
        : kind !== '' && receipt.trim() !== '');

  const save = useMutation({
    mutationFn: () => {
      const body = content();
      return draftRecord(family, { ...body, intentId: intentFor(body) });
    },
    onSuccess: () => {
      settle();
      setReason('');
      setPosts([]);
      void queryClient.invalidateQueries({ queryKey: ['lms-governed', family, schoolId] });
      onDone();
    },
  });

  return (
    <Box
      component="form"
      aria-label={ending ? spec.stopLabel : spec.startLabel}
      onSubmit={(event) => {
        event.preventDefault();
        save.mutate();
      }}
      sx={{ display: 'grid', gap: 2, maxWidth: 640 }}
    >
      <Typography variant="h6" component="h2">
        {ending ? spec.stopLabel : spec.startLabel}
      </Typography>
      {family === 'discussion-holds' && !target && (
        <PostPicker family={family} schoolId={schoolId} label="Post" multiple={false} value={posts} onChange={setPosts} />
      )}
      {family === 'discussion-retention' && !ending && (
        <PostPicker family={family} schoolId={schoolId} label="Posts the plan covers" multiple value={posts} onChange={setPosts} />
      )}
      {family === 'discussion-retention' && (
        <TextField
          label="Policy title the school follows"
          value={policy}
          disabled={ending}
          inputProps={{ maxLength: 200 }}
          onChange={(event) => setPolicy(event.target.value)}
        />
      )}
      {family === 'offline-quiz-proofs' && (
        <>
          <TextField select label="What is proved" value={kind} disabled={target !== null} onChange={(event) => setKind(event.target.value)}>
            {Object.entries(PROOF_KINDS).map(([value, label]) => (
              <MenuItem key={value} value={value}>
                {label}
              </MenuItem>
            ))}
          </TextField>
          <TextField
            label="Where the evidence is kept"
            value={receipt}
            disabled={ending}
            inputProps={{ maxLength: 128 }}
            onChange={(event) => setReceipt(event.target.value)}
          />
        </>
      )}
      <TextField label="Reason" value={reason} inputProps={{ maxLength: 500 }} onChange={(event) => setReason(event.target.value)} />
      {save.isError && <Alert severity="error">{academicFailure(save.error).message}</Alert>}
      <Box sx={{ display: 'flex', gap: 1 }}>
        <Button type="submit" variant="contained" disabled={!online || !ready || save.isPending}>
          Save draft
        </Button>
        {target && <Button onClick={onDone}>Cancel</Button>}
      </Box>
    </Box>
  );
}
