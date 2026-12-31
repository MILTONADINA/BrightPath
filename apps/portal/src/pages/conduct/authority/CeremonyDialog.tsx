/**
 * One conduct authority ceremony. The intent id stays the same while the body
 * does, so a retry after a lost answer yields one effect.
 */
import { useRef, useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import Alert from '@mui/material/Alert';
import Button from '@mui/material/Button';
import Dialog from '@mui/material/Dialog';
import DialogActions from '@mui/material/DialogActions';
import DialogContent from '@mui/material/DialogContent';
import DialogTitle from '@mui/material/DialogTitle';
import MenuItem from '@mui/material/MenuItem';
import Stack from '@mui/material/Stack';
import TextField from '@mui/material/TextField';
import {
  runCeremony,
  type AssignmentCapability,
  type CeremonyBody,
  type CeremonyMandate,
  type CeremonyStep,
} from '@/lib/api/disciplinary/conduct-authority';
import type { ConductPartition } from '@/lib/api/disciplinary/conduct';
import { PARTITION_PURPOSE } from '../conduct-copy';
import { CandidateField } from './CandidateField';
import { ceremonyErrorText, COPY } from './authority-copy';

const REASON = /^[a-z0-9_]{1,100}$/;
export const CAPABILITY_LABEL: Record<AssignmentCapability, string> = {
  conduct_safety_authority: 'Safety authority',
  conduct_retention_operator: 'Retention operator',
};

export interface CeremonyRequest {
  title: string;
  step: CeremonyStep;
  expectedVersion: number;
  /** One mandate, or one per capability an appointment may choose. */
  mandates: Partial<Record<AssignmentCapability | 'purpose', CeremonyMandate>>;
}

export function CeremonyDialog({
  schoolId,
  request,
  onClose,
  onDone,
}: {
  schoolId: string;
  request: CeremonyRequest;
  onClose: () => void;
  onDone: () => void;
}) {
  const { step } = request;
  const choices = Object.keys(request.mandates) as (AssignmentCapability | 'purpose')[];
  const [choice, setChoice] = useState(choices[0]);
  const [person, setPerson] = useState('');
  const [partition, setPartition] = useState<ConductPartition>('allegation');
  const [ends, setEnds] = useState('');
  const [reason, setReason] = useState('school_policy');
  const intent = useRef<{ key: string; id: string } | null>(null);
  const mandate = request.mandates[choice];
  const needsPerson = step.kind === 'purpose.issue' || step.kind === 'assignment.appoint';
  const needsEnd = step.kind === 'purpose.issue' || step.kind === 'purpose.renew';
  const ready =
    !!mandate?.policy_version_id &&
    REASON.test(reason) &&
    (!needsPerson || person !== '') &&
    (!needsEnd || ends !== '');

  const save = useMutation({
    mutationFn: async () => {
      if (!mandate?.policy_version_id) throw new Error('mandate missing');
      const content = {
        organization_id: schoolId,
        authority_grant_id: mandate.authority_grant_id,
        expected_authority_version: mandate.authority_version,
        policy_version_id: mandate.policy_version_id,
        expected_version: request.expectedVersion,
        reason_code: reason,
        ...(needsPerson ? { principal_id: person } : {}),
        ...(step.kind === 'purpose.issue' ? { partition } : {}),
        ...(step.kind === 'assignment.appoint' ? { capability: choice as AssignmentCapability } : {}),
        ...(needsEnd ? { expires_at: new Date(ends).toISOString() } : {}),
      };
      const key = JSON.stringify(content);
      if (intent.current?.key !== key) intent.current = { key, id: crypto.randomUUID() };
      const body: CeremonyBody = { ...content, intent_id: intent.current.id };
      await runCeremony(step, body);
    },
    onSuccess: onDone,
  });

  return (
    <Dialog open onClose={onClose} fullWidth maxWidth="sm" aria-labelledby="ceremony-title">
      <DialogTitle id="ceremony-title">{request.title}</DialogTitle>
      <DialogContent>
        <Stack spacing={2} sx={{ pt: 1 }}>
          {step.kind === 'assignment.appoint' && (
            <TextField select label="Appointment" value={choice} onChange={(e) => setChoice(e.target.value as AssignmentCapability)}>
              {choices.map((value) => (
                <MenuItem key={value} value={value}>
                  {CAPABILITY_LABEL[value as AssignmentCapability]}
                </MenuItem>
              ))}
            </TextField>
          )}
          {needsPerson && <CandidateField schoolId={schoolId} value={person} onChange={setPerson} />}
          {step.kind === 'purpose.issue' && (
            <TextField select label="Purpose" value={partition} onChange={(e) => setPartition(e.target.value as ConductPartition)}>
              {Object.entries(PARTITION_PURPOSE).map(([value, label]) => (
                <MenuItem key={value} value={value}>
                  {label}
                </MenuItem>
              ))}
            </TextField>
          )}
          {needsEnd && (
            <TextField required type="datetime-local" label="Ends" value={ends} onChange={(e) => setEnds(e.target.value)} slotProps={{ inputLabel: { shrink: true } }} />
          )}
          <TextField
            required
            label="Reason code"
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            error={!REASON.test(reason)}
            helperText="Lowercase letters, numbers and underscores."
          />
          {mandate?.mfa_required && <Alert severity="info">{COPY.mfa}</Alert>}
          {save.isError && (
            <Alert severity="error" role="alert">
              {ceremonyErrorText(save.error)}
            </Alert>
          )}
        </Stack>
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose} sx={{ minBlockSize: 48 }}>
          Cancel
        </Button>
        <Button variant="contained" disabled={!ready || save.isPending} onClick={() => save.mutate()} sx={{ minBlockSize: 48 }}>
          Confirm
        </Button>
      </DialogActions>
    </Dialog>
  );
}
