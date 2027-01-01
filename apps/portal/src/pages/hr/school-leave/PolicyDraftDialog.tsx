import { useRef, useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import {
  Button,
  Checkbox,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  FormControlLabel,
  Stack,
  TextField,
} from '@mui/material';
import { RefusalNotice } from '@/components/governed/refusal';
import { draftPolicy, type LeaveKind } from './schoolLeaveApi';

const EMPTY: LeaveKind = {
  code: '',
  category: '',
  days_per_year: '',
  notice_days: 0,
  half_days_allowed: false,
};
const CODE = /^[A-Z][A-Z0-9_]{0,39}$/;
const DAYS = /^\d{1,3}(\.\d{1,2})?$/;

/** One intent for one content: kept by the screen while it is open or closed. */
export function PolicyDraftDialog({
  intents,
  onClose,
  onSaved,
}: {
  intents: Map<string, string>;
  onClose: () => void;
  onSaved: () => Promise<unknown>;
}) {
  const [from, setFrom] = useState('');
  const [kinds, setKinds] = useState<LeaveKind[]>([EMPTY]);
  const sending = useRef(false);
  const save = useMutation({
    retry: false,
    mutationFn: () => {
      const body = { effective_from: from, kinds };
      const content = JSON.stringify(body);
      const intent = intents.get(content) ?? crypto.randomUUID();
      intents.set(content, intent);
      return draftPolicy(body, intent);
    },
    onSettled: () => {
      sending.current = false;
    },
    onSuccess: async () => {
      await onSaved();
      onClose();
    },
  });
  const set = (at: number, change: Partial<LeaveKind>) =>
    setKinds((old) => old.map((k, i) => (i === at ? { ...k, ...change } : k)));
  const complete =
    from !== '' &&
    kinds.every(
      (k) =>
        CODE.test(k.code) &&
        CODE.test(k.category) &&
        DAYS.test(k.days_per_year) &&
        k.notice_days >= 0 &&
        k.notice_days <= 365
    );
  return (
    <Dialog open onClose={() => !save.isPending && onClose()} fullWidth maxWidth="sm">
      <DialogTitle>Draft leave policy</DialogTitle>
      <DialogContent>
        <Stack spacing={2} sx={{ pt: 1 }}>
          <TextField
            label="Effective from"
            type="date"
            required
            value={from}
            onChange={(e) => setFrom(e.target.value)}
            slotProps={{ inputLabel: { shrink: true } }}
          />
          {kinds.map((kind, at) => (
            <Stack key={at} spacing={1}>
              <TextField
                label="Kind code"
                required
                helperText="Capital letters, for example ANNUAL"
                value={kind.code}
                onChange={(e) => set(at, { code: e.target.value.toUpperCase() })}
              />
              <TextField
                label="Category"
                required
                value={kind.category}
                onChange={(e) => set(at, { category: e.target.value.toUpperCase() })}
              />
              <TextField
                label="Days per year"
                required
                value={kind.days_per_year}
                onChange={(e) => set(at, { days_per_year: e.target.value })}
              />
              <TextField
                label="Notice days"
                type="number"
                value={kind.notice_days}
                onChange={(e) => set(at, { notice_days: Math.trunc(Number(e.target.value)) })}
              />
              <FormControlLabel
                label="Half days allowed"
                control={
                  <Checkbox
                    checked={kind.half_days_allowed}
                    onChange={(e) => set(at, { half_days_allowed: e.target.checked })}
                  />
                }
              />
              {kinds.length > 1 && (
                <Button onClick={() => setKinds((old) => old.filter((_, i) => i !== at))}>
                  Remove this kind
                </Button>
              )}
            </Stack>
          ))}
          {kinds.length < 30 && (
            <Button onClick={() => setKinds((old) => [...old, EMPTY])}>Add a kind of leave</Button>
          )}
          {save.isError && <RefusalNotice error={save.error} />}
        </Stack>
      </DialogContent>
      <DialogActions>
        <Button disabled={save.isPending} onClick={onClose}>
          Cancel
        </Button>
        <Button
          variant="contained"
          disabled={!complete || save.isPending}
          onClick={() => {
            if (sending.current) return;
            sending.current = true;
            save.mutate();
          }}
        >
          Save draft
        </Button>
      </DialogActions>
    </Dialog>
  );
}
