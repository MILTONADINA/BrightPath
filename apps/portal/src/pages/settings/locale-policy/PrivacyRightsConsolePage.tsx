/**
 * Privacy contact console (feature 24 Screen Requirements; FR-005, FR-006,
 * FR-007). DISABLED in V1: rights requests are handled manually through the
 * school (LB-08-RIGHTS-INCIDENT), so the server answers
 * RELEASE.OPERATION.DISABLED for every rights operation. This screen is
 * read-only: it looks up one case receipt by case id and offers no intake,
 * approve or execute control, so it has no reachable success path for any
 * effect (deny by default). Online-only: nothing is cached or queued.
 */
import { useState, type FormEvent } from 'react';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import List from '@mui/material/List';
import ListItem from '@mui/material/ListItem';
import ListItemText from '@mui/material/ListItemText';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import { useQuery } from '@tanstack/react-query';
import { useAuth } from '@/contexts/AuthContext';
import {
  fetchRightsCase,
  type LocalePolicyErasureWorkItem,
  type LocalePolicyRightsCase,
} from '@/lib/api/locale-policy';
import { EmptyState, FailureState, LoadingState, OfflineBanner } from './LocalePolicyScreenState';
import { useOnline } from './LocalePolicyScreenState.helpers';

const CASE_ID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const ITEM_STATE_LABEL: Record<LocalePolicyErasureWorkItem['state'], string> = {
  pending: 'Waiting',
  completed: 'Done',
  failed: 'Not done yet, will be tried again',
  lawfully_excepted: 'Kept because the law requires it',
};

const COPY_LABEL: Record<LocalePolicyErasureWorkItem['copy_kind'], string> = {
  primary: 'Main record',
  search: 'Search index',
  cache: 'Temporary copy',
  device: 'Copy on a device',
  provider: 'Copy held by a service provider',
  backup: 'Backup',
  tombstone: 'Deletion marker',
};

type RightsReceiptState = 'empty' | 'in_progress' | 'partly_complete' | 'complete';

/** Receipt state from the work items: complete only when nothing is left to do. */
function rightsReceiptState(found: LocalePolicyRightsCase): RightsReceiptState {
  const items = found.work_items;
  if (items.length === 0) return 'empty';
  const open = items.filter((i) => i.state === 'pending' || i.state === 'failed').length;
  if (open === 0 || found.state === 'completed') return 'complete';
  return open < items.length ? 'partly_complete' : 'in_progress';
}

function ReceiptSummary({ found }: { found: LocalePolicyRightsCase }) {
  const state = rightsReceiptState(found);
  const total = found.work_items.length;
  const done = found.work_items.filter((i) => i.state === 'completed').length;
  const kept = found.work_items.filter((i) => i.state === 'lawfully_excepted').length;
  if (state === 'empty') {
    return <EmptyState>No work has been planned for this case yet.</EmptyState>;
  }
  const counts = `Completed for ${done} of ${total} places. ${kept} places are kept because the law requires it.`;
  const text =
    state === 'complete'
      ? `Complete. ${counts}`
      : state === 'partly_complete'
        ? `Partly complete: some places are still waiting. ${counts} See the list.`
        : `In progress: no place is finished yet. ${counts}`;
  return (
    <Typography role="status" sx={{ py: 2 }}>
      {text}
    </Typography>
  );
}

function CaseReceipt({ found }: { found: LocalePolicyRightsCase }) {
  const holds = found.work_items.filter((i) => i.state === 'lawfully_excepted');
  return (
    <Box component="section" aria-labelledby="rights-case-receipt" sx={{ mt: 3 }}>
      <Typography id="rights-case-receipt" component="h2" variant="h6">
        Case receipt
      </Typography>
      <List aria-label="Case details">
        <ListItem>
          <ListItemText primary="Request type" secondary={found.right_kind} />
        </ListItem>
        <ListItem>
          <ListItemText primary="Case status" secondary={found.state} />
        </ListItem>
        <ListItem>
          <ListItemText
            primary="Deadline rule"
            secondary={found.deadline_policy_ref ?? 'Not set: no approved legal matrix is recorded'}
          />
        </ListItem>
      </List>
      <ReceiptSummary found={found} />
      {found.work_items.length > 0 && (
        <>
          <Typography component="h3" variant="subtitle1" sx={{ mt: 2 }}>
            Work for each copy
          </Typography>
          <List aria-label="Work for each copy">
            {found.work_items.map((item) => (
              <ListItem key={item.id} divider>
                <ListItemText
                  primary={`${COPY_LABEL[item.copy_kind] ?? item.copy_kind}: ${ITEM_STATE_LABEL[item.state] ?? item.state}`}
                  secondary={item.copy_ref}
                  sx={{ overflowWrap: 'anywhere' }}
                />
              </ListItem>
            ))}
          </List>
          <Typography component="h3" variant="subtitle1" sx={{ mt: 2 }}>
            Holds and exceptions
          </Typography>
          {holds.length === 0 ? (
            <EmptyState>No copy is kept under a hold or exception.</EmptyState>
          ) : (
            <List aria-label="Holds and exceptions">
              {holds.map((item) => (
                <ListItem key={item.id} divider>
                  <ListItemText
                    primary={COPY_LABEL[item.copy_kind] ?? item.copy_kind}
                    secondary={`Reason: ${item.exception_ground ?? 'recorded by the school'}`}
                    sx={{ overflowWrap: 'anywhere' }}
                  />
                </ListItem>
              ))}
            </List>
          )}
        </>
      )}
    </Box>
  );
}

export default function PrivacyRightsConsolePage() {
  const { getCurrentOrganizationId } = useAuth();
  const organizationId = getCurrentOrganizationId();
  const online = useOnline();
  const [draft, setDraft] = useState('');
  const [caseId, setCaseId] = useState<string | null>(null);
  const draftValid = CASE_ID_PATTERN.test(draft.trim());
  const found = useQuery({
    queryKey: ['locale-policy-rights-case', organizationId, caseId],
    enabled: Boolean(organizationId) && Boolean(caseId) && online,
    queryFn: () => fetchRightsCase(organizationId as string, caseId as string),
    retry: false,
    gcTime: 0,
  });

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (draftValid) setCaseId(draft.trim());
  };

  return (
    <Box component="main" aria-labelledby="privacy-rights-title" sx={{ p: { xs: 2, md: 3 } }}>
      <Typography id="privacy-rights-title" variant="h4" component="h1" gutterBottom>
        Privacy requests
      </Typography>
      <Alert severity="info" role="note" sx={{ mb: 2 }}>
        Privacy requests are handled by your school directly for now. This page only shows the receipt of an
        existing case. It cannot open, approve or carry out a request.
      </Alert>
      <OfflineBanner online={online} />
      <Box
        component="form"
        role="search"
        aria-label="Look up a case"
        onSubmit={submit}
        sx={{ display: 'flex', gap: 1, flexWrap: 'wrap', alignItems: 'flex-start' }}
      >
        <TextField
          id="privacy-rights-case-id"
          label="Case reference"
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          error={draft.length > 0 && !draftValid}
          helperText={draft.length > 0 && !draftValid ? 'Enter the full case reference.' : ' '}
          size="small"
          sx={{ minWidth: { xs: '100%', sm: 360 } }}
        />
        <Button type="submit" variant="outlined" disabled={!draftValid || !online}>
          Show receipt
        </Button>
      </Box>
      {!caseId && <EmptyState>Enter a case reference to see its receipt.</EmptyState>}
      {caseId && found.isLoading && <LoadingState label="Loading case receipt" />}
      {caseId && found.isError && <FailureState error={found.error} />}
      {caseId && found.data && <CaseReceipt found={found.data} />}
    </Box>
  );
}
