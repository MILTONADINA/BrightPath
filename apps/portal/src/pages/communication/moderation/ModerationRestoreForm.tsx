/**
 * features/feature-09 US-09.2 (FR-009, FR-024.c). Record remedies after a
 * successful appeal. Each target is picked from the list the backend reads from
 * the case; nothing is typed. Revoked access is rechecked by the backend and
 * never recreated; the result of each remedy is shown as returned.
 */

import { useState } from 'react';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import IconButton from '@mui/material/IconButton';
import List from '@mui/material/List';
import ListItem from '@mui/material/ListItem';
import MenuItem from '@mui/material/MenuItem';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import DeleteIcon from '@mui/icons-material/Delete';
import { useMutation, useQuery } from '@tanstack/react-query';
import { errorCode } from '@/lib/api/comm-safety';
import {
  REMEDY_KINDS,
  type Remedy,
  type RemedyKind,
  type RestorationResult,
  fetchRemedyTargets,
  restoreUnderDecision,
} from '@/lib/api/comm-moderation';
import { useContentIntent } from './useContentIntent';
import {
  ErrorStateBox,
  LoadingState,
  MutationError,
} from '@/components/communication-safety/SafetyStates';
import { TOUCH_TARGET } from '@/components/communication-safety/SafetyStates.helpers';
import { RENEW_INTENT_CODES } from '@/components/communication-safety/errorMessages';

const KIND_LABELS: Record<RemedyKind, string> = {
  participant_access: 'Participant access',
  message_visibility: 'Message visibility',
  file_access: 'File access',
  recipient_relationship: 'Recipient relationship',
};

const RESULT_LABELS: Record<string, string> = {
  restored: 'Restored',
  not_restored_access_revoked: 'Not restored: access was revoked since',
  not_restored_not_in_case: 'Not restored: not part of this case',
};

const MAX_REMEDIES = 20;

interface Draft {
  kind: RemedyKind | '';
  target_ref: string;
}

const emptyDraft = (): Draft => ({ kind: '', target_ref: '' });

const draftValid = (d: Draft): boolean => d.kind !== '' && d.target_ref !== '';

export interface ModerationRestoreFormProps {
  decisionId: string;
  disabled: boolean;
  onDone: () => void;
  onError: (error: unknown) => void;
}

export function ModerationRestoreForm({ decisionId, disabled, onDone, onError }: ModerationRestoreFormProps) {
  const { intentFor, forget } = useContentIntent();
  const [drafts, setDrafts] = useState<Draft[]>([emptyDraft()]);
  const [reasons, setReasons] = useState('');
  const [touched, setTouched] = useState(false);
  const [result, setResult] = useState<RestorationResult | null>(null);
  const valid = reasons.trim() !== '' && drafts.length > 0 && drafts.every(draftValid);
  const targets = useQuery({
    queryKey: ['moderation-remedy-targets', decisionId],
    queryFn: () => fetchRemedyTargets(decisionId),
    retry: false,
  });
  const targetsOf = (kind: Draft['kind']) => (targets.data?.data ?? []).filter((t) => t.kind === kind);

  const mutation = useMutation({
    mutationFn: () => {
      const content = {
        reasons: reasons.trim(),
        remedies: drafts.map<Remedy>((d) => {
          const purpose = targetsOf(d.kind).find((t) => t.target_ref === d.target_ref)?.purpose;
          return { kind: d.kind as RemedyKind, target_ref: d.target_ref, ...(purpose ? { purpose } : {}) };
        }),
      };
      return restoreUnderDecision(decisionId, {
        intent_id: intentFor({ decisionId, ...content }),
        ...content,
      });
    },
    onSuccess: (res) => {
      forget();
      setResult(res);
      onDone();
    },
    onError: (error) => {
      const code = errorCode(error);
      if (code && RENEW_INTENT_CODES.has(code)) forget();
      onError(error);
    },
  });

  const update = (i: number, patch: Partial<Draft>) =>
    setDrafts((list) => list.map((d, j) => (j === i ? { ...d, ...patch } : d)));

  if (result) {
    return (
      <Box sx={{ border: 1, borderColor: 'divider', borderRadius: 1, p: 2, mb: 2 }} role="status">
        <Typography component="h3" variant="subtitle1" sx={{ fontWeight: 600 }}>
          Restoration recorded
        </Typography>
        <List dense>
          {result.remedies.map((r) => (
            <ListItem key={`${r.kind}-${r.target_ref}`}>
              {KIND_LABELS[r.kind as RemedyKind] ?? r.kind}: {RESULT_LABELS[r.result] ?? r.result}
            </ListItem>
          ))}
        </List>
      </Box>
    );
  }

  if (targets.isLoading) return <LoadingState label="Loading what can be restored…" />;
  if (!targets.data) {
    return (
      <Box sx={{ mb: 2 }}>
        <ErrorStateBox
          error={targets.error}
          title="Could not load. Try again."
          onRetry={() => void targets.refetch()}
        />
      </Box>
    );
  }

  return (
    <Box
      component="form"
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        setTouched(true);
        if (valid && !disabled) mutation.mutate();
      }}
      sx={{ border: 1, borderColor: 'divider', borderRadius: 1, p: 2, mb: 2 }}
    >
      <Typography component="h3" variant="subtitle1" sx={{ fontWeight: 600 }}>
        Restoration
      </Typography>
      <Typography variant="body2" sx={{ mb: 2, color: 'text.secondary' }}>
        Each remedy is checked again. Access that was revoked since is not recreated.
      </Typography>
      {!targets.data.complete && (
        <Alert severity="warning" role="alert" sx={{ mb: 2 }}>
          Not every target of this case is listed.
        </Alert>
      )}
      {drafts.map((d, i) => (
        <Box key={i} sx={{ display: 'flex', flexWrap: 'wrap', gap: 1, mb: 2, alignItems: 'flex-start' }}>
          <TextField
            select
            label="Remedy"
            required
            value={d.kind}
            onChange={(e) => update(i, { kind: e.target.value as RemedyKind, target_ref: '' })}
            error={touched && d.kind === ''}
            sx={{ minWidth: 200 }}
          >
            {REMEDY_KINDS.map((k) => (
              <MenuItem key={k} value={k} sx={TOUCH_TARGET}>
                {KIND_LABELS[k]}
              </MenuItem>
            ))}
          </TextField>
          <TextField
            select
            label="Applies to"
            required
            disabled={d.kind === ''}
            value={d.target_ref}
            onChange={(e) => update(i, { target_ref: e.target.value })}
            error={touched && d.target_ref === ''}
            helperText={
              d.kind !== '' && targetsOf(d.kind).length === 0 ? 'This case has nothing of this kind.' : ' '
            }
            sx={{ minWidth: 280, flex: 1 }}
          >
            {targetsOf(d.kind).map((t) => (
              <MenuItem key={t.target_ref} value={t.target_ref} sx={TOUCH_TARGET}>
                {t.purpose ? `${t.label} · ${t.purpose.replace(/_/g, ' ')}` : t.label}
              </MenuItem>
            ))}
          </TextField>
          {drafts.length > 1 && (
            <IconButton
              aria-label={`Remove remedy ${i + 1}`}
              onClick={() => setDrafts((list) => list.filter((_, j) => j !== i))}
              sx={TOUCH_TARGET}
            >
              <DeleteIcon />
            </IconButton>
          )}
        </Box>
      ))}
      {drafts.length < MAX_REMEDIES && (
        <Button onClick={() => setDrafts((list) => [...list, emptyDraft()])} sx={{ ...TOUCH_TARGET, mb: 2 }}>
          Add another remedy
        </Button>
      )}
      <TextField
        label="Reasons"
        required
        fullWidth
        multiline
        minRows={2}
        value={reasons}
        onChange={(e) => setReasons(e.target.value.slice(0, 1000))}
        error={touched && reasons.trim() === ''}
        helperText={touched && reasons.trim() === '' ? 'Please write the reasons.' : 'Kept with the case.'}
        sx={{ mb: 2 }}
      />
      <Button type="submit" variant="contained" disabled={disabled || mutation.isPending} sx={TOUCH_TARGET}>
        {mutation.isPending ? 'Saving…' : 'Record restoration'}
      </Button>
      <MutationError error={mutation.error} />
    </Box>
  );
}
