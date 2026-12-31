/** One request with its reason (health data): read on open and not kept after. */
import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Alert,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Skeleton,
  Stack,
  TextField,
  Typography,
} from '@mui/material';
import { newAcademicIntentId } from '@/lib/api/academic-versions';
import { approveRequest, readRequest } from '@/lib/api/tvet-accommodations';
import { describeCompetencyRefusal } from '../competency-attempts/competency-copy';
import { ReadFailure } from './read-failure';

interface Props {
  school: string;
  id: string;
  mayApprove: boolean;
  onClose: () => void;
}

export function RequestDetailDialog({ school, id, mayApprove, onClose }: Props) {
  const client = useQueryClient();
  const [reference, setReference] = useState('');
  const [intentId] = useState(newAcademicIntentId);
  const request = useQuery({
    queryKey: ['tvet-accommodations', 'request', school, id],
    queryFn: () => readRequest(school, id),
    gcTime: 0,
    retry: false,
  });
  const approve = useMutation({
    mutationFn: () =>
      approveRequest(id, {
        organization_id: school,
        approval_reference: reference.trim(),
        intent_id: intentId,
      }),
    onSuccess: async () => {
      await client.invalidateQueries({ queryKey: ['tvet-accommodations', 'requests', school] });
      onClose();
    },
  });
  const row = request.data;
  const canDecide = mayApprove && row !== undefined && !row.approved && !row.entered_by_you;

  return (
    <Dialog open onClose={onClose} fullWidth maxWidth="sm" aria-labelledby="accommodation-title">
      <DialogTitle id="accommodation-title">Accommodation request</DialogTitle>
      <DialogContent>
        <Stack spacing={2} sx={{ pt: 1 }}>
          {request.isPending && <Skeleton height={80} />}
          {request.isError && (
            <ReadFailure error={request.error} onRetry={() => void request.refetch()} />
          )}
          {row && (
            <>
              <Typography>{`${row.student_name} · ${row.unit_key} · ${row.accommodation_key}`}</Typography>
              <Typography variant="subtitle2">Reason (health information, do not copy)</Typography>
              <Typography>{row.reason}</Typography>
              {row.approved && <Typography>Approved.</Typography>}
              {!row.approved && row.entered_by_you && (
                <Alert severity="info">
                  You entered this request. A different person must approve it.
                </Alert>
              )}
            </>
          )}
          {canDecide && (
            <TextField
              label="Approval reference"
              required
              value={reference}
              onChange={(event) => setReference(event.target.value)}
              inputProps={{ maxLength: 200 }}
            />
          )}
          {approve.isError && (
            <Alert severity="error">{describeCompetencyRefusal(approve.error).message}</Alert>
          )}
        </Stack>
      </DialogContent>
      <DialogActions>
        <Button sx={{ minHeight: 48 }} onClick={onClose}>
          Close
        </Button>
        {canDecide && (
          <Button
            variant="contained"
            sx={{ minHeight: 48 }}
            disabled={!reference.trim() || approve.isPending}
            onClick={() => approve.mutate()}
          >
            Approve
          </Button>
        )}
      </DialogActions>
    </Dialog>
  );
}
