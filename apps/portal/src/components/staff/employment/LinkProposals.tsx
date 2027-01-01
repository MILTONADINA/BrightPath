/**
 * Feature 17 CAP-LINK-WRITE: two staff records of one person take two people.
 * One side is the record that is open; the other is picked from the staff of
 * the same school. The second person confirms the version they were shown.
 */
import { useState, type FormEvent } from 'react';
import { useInfiniteQuery } from '@tanstack/react-query';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import MenuItem from '@mui/material/MenuItem';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import { LINK_PROOF_CLASSES, confirmLink, listLinkProposals, proposeLink, type HrLinkProposal, type LinkProofClass } from '@/lib/api/hr-employment-acts';
import { listEmploymentChoices } from '@/lib/api/hr-employment-choices';
import { withStepUp } from '@/lib/web-session/step-up-broker';
import { classifyEmploymentError, type EmploymentError } from './employmentErrors';
import { EmploymentEmpty, EmploymentErrorAlert, EmploymentLoading } from './EmploymentStatePanels';
import { proofSentence, stateSentence } from './linkWords';
import { useDraftIntent } from './useDraftIntent';

export interface LinkProposalsProps {
  staffId: string;
  organizationId: string;
  personName: string;
  online: boolean;
}

const once = { retry: false, gcTime: 0, staleTime: 0, refetchOnWindowFocus: false } as const;

export function LinkProposals({ staffId, organizationId, personName, online }: LinkProposalsProps) {
  const [other, setOther] = useState('');
  const [proof, setProof] = useState<LinkProofClass | ''>('');
  const [error, setError] = useState<EmploymentError | null>(null);
  const [busy, setBusy] = useState(false);
  const proposeIntent = useDraftIntent();
  const confirmIntent = useDraftIntent();

  const choices = useInfiniteQuery({
    queryKey: ['hr-link-choices', organizationId],
    queryFn: ({ pageParam }) => listEmploymentChoices(pageParam),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (page) => page.next_cursor ?? undefined,
    ...once,
  });
  const proposals = useInfiniteQuery({
    queryKey: ['hr-link-proposals', organizationId],
    queryFn: ({ pageParam }) => listLinkProposals(organizationId, pageParam),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (page) => page.next_cursor ?? undefined,
    ...once,
  });
  // The picker list spans every school held; only this record's school is offered.
  const people = (choices.data?.pages.flatMap((page) => page.data) ?? []).filter(
    (p) => p.organization_id === organizationId && p.staff_id !== staffId,
  );
  const rows = proposals.data?.pages.flatMap((page) => page.data) ?? [];
  const listError = proposals.isError ? classifyEmploymentError(proposals.error) : null;

  // An answered act ends its intent: the same content sent later is a new act.
  const act = async (action: () => Promise<void>, answered: () => void) => {
    setBusy(true);
    setError(null);
    try {
      await action();
      answered();
      await proposals.refetch();
    } catch (e: unknown) {
      const failed = classifyEmploymentError(e);
      setError(failed);
      if (failed.kind === 'versionConflict') await proposals.refetch();
    } finally {
      setBusy(false);
    }
  };

  const propose = (event: FormEvent) => {
    event.preventDefault();
    if (!other || !proof || !online) return;
    const input = { left_staff_id: staffId, right_staff_id: other, proof_class: proof };
    void act(
      () => proposeLink(organizationId, proposeIntent.intentFor({ organizationId, input }), input),
      proposeIntent.reset,
    );
  };

  const confirm = (row: HrLinkProposal) => {
    const id = confirmIntent.intentFor({ organizationId, proposal: row.id, version: row.version });
    void act(() => withStepUp('ROLE_GRANT', () => confirmLink(row.id, id, row.version)), confirmIntent.reset);
  };

  return (
    <Box component="section" aria-labelledby="link-proposals-heading" sx={{ display: 'grid', gap: 2 }}>
      <Typography id="link-proposals-heading" variant="subtitle1" component="h4">Same person, two staff records</Typography>
      {error && <EmploymentErrorAlert error={error} />}
      <Box component="form" noValidate onSubmit={propose} aria-label="Propose a link" sx={{ display: 'grid', gap: 2 }}>
        <TextField select label={`Other record of ${personName}`} required value={other} onChange={(e) => setOther(e.target.value)}>
          {people.map((p) => (
            <MenuItem key={p.staff_id} value={p.staff_id}>{p.display_name}</MenuItem>
          ))}
        </TextField>
        {choices.hasNextPage && (
          <Box><Button onClick={() => void choices.fetchNextPage()} disabled={choices.isFetchingNextPage}>Load more staff</Button></Box>
        )}
        <TextField select label="How it was shown" required value={proof} onChange={(e) => setProof(e.target.value as LinkProofClass)}>
          {LINK_PROOF_CLASSES.map((p) => (
            <MenuItem key={p} value={p}>{proofSentence(p)}</MenuItem>
          ))}
        </TextField>
        <Box><Button type="submit" variant="contained" disabled={busy || !online || !other || !proof}>Propose link</Button></Box>
      </Box>
      {proposals.isPending ? (
        <EmploymentLoading label="Loading proposed links…" />
      ) : listError ? (
        <EmploymentErrorAlert error={listError} onRetry={() => void proposals.refetch()} />
      ) : rows.length === 0 ? (
        <EmploymentEmpty>No links proposed at this school.</EmploymentEmpty>
      ) : (
        <Box component="ul" aria-label="Proposed links" sx={{ listStyle: 'none', p: 0, m: 0, display: 'grid', gap: 1 }}>
          {rows.map((row) => (
            <Alert component="li" key={row.id} severity={row.state === 'confirmed' ? 'success' : 'info'}
              action={row.can_confirm ? (
                <Button color="inherit" disabled={busy || !online} onClick={() => confirm(row)}>Confirm</Button>
              ) : undefined}>
              {row.left_name} and {row.right_name}. {proofSentence(row.proof_class)} {stateSentence(row.state)}
            </Alert>
          ))}
        </Box>
      )}
      {proposals.hasNextPage && (
        <Box><Button onClick={() => void proposals.fetchNextPage()} disabled={proposals.isFetchingNextPage}>Load more links</Button></Box>
      )}
    </Box>
  );
}
