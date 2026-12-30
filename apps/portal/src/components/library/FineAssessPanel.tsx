/**
 * FR-006 assess a fine under the school fine policy (POST /library/fines). The
 * amount is an exact decimal string and the currency must equal the policy's;
 * a refusal (no policy, currency mismatch, no headroom) charges nothing.
 */
import { useState, type FormEvent } from 'react';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import MenuItem from '@mui/material/MenuItem';
import Stack from '@mui/material/Stack';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import { useOnlineStatus } from '@/hooks/useOnlineStatus';
import { useLibraryIntent } from '@/hooks/useLibraryIntent';
import { useAssessLibraryFine } from '@/hooks/useLibraryFinesAppeals';
import {
  CURRENCY_PATTERN,
  FINE_AMOUNT_PATTERN,
  fineRefusalText,
  type LibraryAssessedFine,
} from '@/lib/api/library/fines-appeals';
import { classifyLibraryError } from '@/lib/api/library/library-request';
import { isReference } from './DeskBorrowerFields.helpers';
import { LibraryFailureMessage, LibraryLoadingRows } from './LibraryViewStates';
import { LIBRARY_TARGET_SX } from './LibraryViewStates.helpers';

export function FineAssessPanel({ onFine }: { onFine: (fine: LibraryAssessedFine) => void }) {
  const online = useOnlineStatus();
  const intent = useLibraryIntent();
  const mutation = useAssessLibraryFine();
  const [source, setSource] = useState<'loan' | 'loss'>('loan');
  const [sourceId, setSourceId] = useState('');
  const [amount, setAmount] = useState('');
  const [currency, setCurrency] = useState('');
  const failure = mutation.error ? classifyLibraryError(mutation.error, online) : null;
  const amountOk = FINE_AMOUNT_PATTERN.test(amount.trim());
  const currencyOk = CURRENCY_PATTERN.test(currency.trim());
  const ready = isReference(sourceId) && amountOk && currencyOk;

  const edit = (set: (value: string) => void) => (value: string) => {
    intent.renew();
    mutation.reset();
    set(value);
  };
  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (!ready) return;
    mutation.mutate(
      { input: { source, source_id: sourceId.trim(), amount: amount.trim(), currency: currency.trim() }, intentId: intent.take() },
      { onSuccess: (fine) => { intent.renew(); onFine(fine); } },
    );
  };

  return (
    <Box component="section" aria-labelledby="fine-assess-heading" sx={{ display: 'grid', gap: 2 }}>
      <Typography id="fine-assess-heading" component="h2" variant="h6">
        Assess a fine
      </Typography>
      <Stack component="form" spacing={2} onSubmit={submit} noValidate>
        <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2}>
          <TextField select label="Fine for" value={source} onChange={(e) => edit((v) => setSource(v as 'loan' | 'loss'))(e.target.value)} sx={{ minWidth: 180 }}>
            <MenuItem value="loan">A loan</MenuItem>
            <MenuItem value="loss">A loss or damage record</MenuItem>
          </TextField>
          <TextField
            label={source === 'loan' ? 'Loan reference' : 'Loss reference'}
            value={sourceId}
            onChange={(e) => edit(setSourceId)(e.target.value)}
            fullWidth
          />
        </Stack>
        <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2}>
          <TextField
            label="Amount"
            value={amount}
            onChange={(e) => edit(setAmount)(e.target.value)}
            error={amount !== '' && !amountOk}
            helperText="A positive amount with up to two decimal places, for example 50.00."
            inputProps={{ inputMode: 'decimal' }}
          />
          <TextField
            label="Currency code"
            value={currency}
            onChange={(e) => edit(setCurrency)(e.target.value.toUpperCase())}
            error={currency !== '' && !currencyOk}
            helperText="The three-letter code of the school fine policy."
            inputProps={{ maxLength: 3 }}
          />
        </Stack>
        <Button type="submit" variant="contained" sx={{ ...LIBRARY_TARGET_SX, alignSelf: 'flex-start' }} disabled={!online || !ready || mutation.isPending}>
          {mutation.isPending ? 'Assessing' : 'Assess fine'}
        </Button>
      </Stack>
      {mutation.isPending && <LibraryLoadingRows label="Assessing the fine" />}
      {failure && (
        <LibraryFailureMessage
          failure={failure}
          copy={{
            conflict: 'This fine was already assessed with different details. Nothing new was charged.',
            rejected: fineRefusalText(failure.code),
            notFound: 'We could not find that loan or loss record in your school.',
          }}
        />
      )}
    </Box>
  );
}
