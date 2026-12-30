/** J162: read one published invalidation and record its follow-up review. */
import { useState, type FormEvent } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Typography from '@mui/material/Typography';
import { ReadFailure, WriteFailure } from '@/components/tertiary/request-feedback';
import { readInvalidation, recordFollowUp } from '@/lib/api/tvet/rule-publication';
import { useIntentId } from '@/pages/tertiary/staff/staff-intent';
import { formField, type Form } from './fields';

export function InvalidationFollowUp({ id, organizationId }: { id: string; organizationId: string }) {
  const client = useQueryClient();
  const [form, setForm] = useState<Form>({});
  const record = useQuery({
    queryKey: ['tvet-rule-publication', 'invalidation', organizationId, id],
    queryFn: () => readInvalidation(id, organizationId),
  });
  const { intentId, renew } = useIntentId(JSON.stringify([id, form]));
  const save = useMutation({
    mutationFn: () =>
      recordFollowUp(id, {
        intent_id: intentId,
        organization_id: organizationId,
        reason: form.reason ?? '',
        evidence_ref: form.evidence_ref ?? '',
        follow_up_ref: form.follow_up_ref ?? '',
      }),
    onSuccess: async () => {
      renew();
      setForm({});
      await client.invalidateQueries({ queryKey: ['tvet-rule-publication'] });
    },
  });
  const submit = (event: FormEvent) => {
    event.preventDefault();
    save.mutate();
  };

  if (record.isError) return <ReadFailure error={record.error} onRetry={() => void record.refetch()} />;
  if (record.isPending) return <Typography role="status">Loading invalidation</Typography>;

  return (
    <Box component="form" onSubmit={submit} sx={{ display: 'grid', gap: 2 }}>
      <Typography variant="body2">{`Invalidated: ${record.data.invalidation.reason}`}</Typography>
      <Typography variant="body2">
        {record.data.review_state === 'RECORDED' ? 'Follow-up review recorded.' : 'Follow-up review required.'}
      </Typography>
      {formField(form, setForm, 'follow_up_ref', 'Follow-up reference')}
      {formField(form, setForm, 'reason', 'Reason')}
      {formField(form, setForm, 'evidence_ref', 'Evidence reference')}
      <WriteFailure error={save.error} />
      <Button type="submit" variant="outlined" disabled={save.isPending} sx={{ minHeight: 48 }}>
        Record follow-up
      </Button>
    </Box>
  );
}
