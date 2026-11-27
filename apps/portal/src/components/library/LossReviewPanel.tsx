/**
 * FR-006 review and correct a recorded loss (POST /library/losses/:id/review and
 * :id/corrections). A reviewer must differ from the recorder (403). A correction
 * names the latest version it read; an older one answers STALE_VERSION.
 */
import { useEffect, useState, type FormEvent } from 'react';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import MenuItem from '@mui/material/MenuItem';
import Stack from '@mui/material/Stack';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import { useOnlineStatus } from '@/hooks/useOnlineStatus';
import { useLibraryIntent } from '@/hooks/useLibraryIntent';
import { useCorrectLibraryLoss, useReviewLibraryLoss } from '@/hooks/useLibraryLossDamage';
import type { LibraryLossDecision, LibraryLossFact, LibraryLossKind } from '@/lib/api/library/losses';
import { classifyLibraryError } from '@/lib/api/library/library-request';
import { isReference } from './DeskBorrowerFields.helpers';
import { LibraryFailureMessage, LibraryNote } from './LibraryViewStates';
import { LIBRARY_TARGET_SX } from './LibraryViewStates.helpers';

export interface LossSelection {
  lossId: string;
  version: number;
}

export function LossReviewPanel(props: { selection: LossSelection | null; onFact: (fact: LibraryLossFact) => void }) {
  const online = useOnlineStatus();
  const reviewIntent = useLibraryIntent();
  const correctIntent = useLibraryIntent();
  const review = useReviewLibraryLoss();
  const correct = useCorrectLibraryLoss();
  const [lossId, setLossId] = useState('');
  const [decision, setDecision] = useState<LibraryLossDecision>('confirmed');
  const [baseVersion, setBaseVersion] = useState('');
  const [kind, setKind] = useState<LibraryLossKind>('damaged');
  const [reason, setReason] = useState('');
  const reviewFailure = review.error ? classifyLibraryError(review.error, online) : null;
  const correctFailure = correct.error ? classifyLibraryError(correct.error, online) : null;
  const version = Number(baseVersion);
  const idOk = isReference(lossId);

  const touched = () => {
    reviewIntent.renew();
    correctIntent.renew();
    review.reset();
    correct.reset();
  };
  useEffect(() => {
    if (!props.selection) return;
    setLossId(props.selection.lossId);
    setBaseVersion(String(props.selection.version));
    touched();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- reset only when the selection changes
  }, [props.selection]);

  const submitReview = (event: FormEvent) => {
    event.preventDefault();
    if (!idOk) return;
    review.mutate(
      { lossId: lossId.trim(), decision, intentId: reviewIntent.take() },
      { onSuccess: (fact) => { reviewIntent.renew(); props.onFact(fact); } },
    );
  };
  const submitCorrection = (event: FormEvent) => {
    event.preventDefault();
    if (!idOk || !Number.isInteger(version) || version < 1 || reason.trim() === '') return;
    correct.mutate(
      { lossId: lossId.trim(), input: { base_version: version, kind, reason: reason.trim() }, intentId: correctIntent.take() },
      { onSuccess: (fact) => { correctIntent.renew(); props.onFact(fact); } },
    );
  };

  return (
    <Box component="section" aria-labelledby="loss-review-heading" sx={{ display: 'grid', gap: 2 }}>
      <Typography id="loss-review-heading" component="h2" variant="h6">
        Review or correct a record
      </Typography>
      <TextField
        label="Loss reference"
        value={lossId}
        onChange={(e) => { touched(); setLossId(e.target.value); }}
        helperText="The reference shown when the loss or damage was recorded."
      />
      <LibraryNote>A record must be reviewed by someone other than the person who recorded it.</LibraryNote>
      <Stack component="form" direction={{ xs: 'column', sm: 'row' }} spacing={2} onSubmit={submitReview} noValidate aria-label="Review">
        <TextField select label="Review decision" value={decision} onChange={(e) => { touched(); setDecision(e.target.value as LibraryLossDecision); }} sx={{ minWidth: 200 }}>
          <MenuItem value="confirmed">Confirm the finding</MenuItem>
          <MenuItem value="dismissed">Dismiss the finding</MenuItem>
        </TextField>
        <Button type="submit" variant="contained" sx={LIBRARY_TARGET_SX} disabled={!online || !idOk || review.isPending}>
          {review.isPending ? 'Saving review' : 'Save review'}
        </Button>
      </Stack>
      {reviewFailure && (
        <LibraryFailureMessage
          failure={reviewFailure}
          copy={{ conflict: 'This record was already reviewed, or the copy changed. Nothing changed.' }}
        />
      )}
      <Stack component="form" spacing={2} onSubmit={submitCorrection} noValidate aria-label="Correction">
        <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2}>
          <TextField label="Version you are correcting" type="number" value={baseVersion} onChange={(e) => { touched(); setBaseVersion(e.target.value); }} inputProps={{ min: 1, step: 1 }} />
          <TextField select label="Corrected finding" value={kind} onChange={(e) => { touched(); setKind(e.target.value as LibraryLossKind); }} sx={{ minWidth: 200 }}>
            <MenuItem value="damaged">Damaged</MenuItem>
            <MenuItem value="lost">Lost</MenuItem>
          </TextField>
        </Stack>
        <TextField label="Reason for the correction" value={reason} onChange={(e) => { touched(); setReason(e.target.value); }} inputProps={{ maxLength: 500 }} multiline minRows={2} />
        <Button
          type="submit"
          variant="outlined"
          sx={{ ...LIBRARY_TARGET_SX, alignSelf: 'flex-start' }}
          disabled={!online || !idOk || !Number.isInteger(version) || version < 1 || reason.trim() === '' || correct.isPending}
        >
          {correct.isPending ? 'Saving correction' : 'Save correction'}
        </Button>
      </Stack>
      {correctFailure && (
        <LibraryFailureMessage
          failure={correctFailure}
          copy={{
            conflict: 'The copy is no longer under this record. Nothing changed.',
            stale: 'A newer version of this record exists. Correct the latest version instead.',
          }}
        />
      )}
    </Box>
  );
}
