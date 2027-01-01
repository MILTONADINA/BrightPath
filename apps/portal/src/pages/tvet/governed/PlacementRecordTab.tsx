import { useRef, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Alert, Box, Button, MenuItem, Stack, TextField } from '@mui/material';
import { RefusalNotice } from '@/components/governed/refusal';
import { PLACEMENT_PATH, choicesKey, loadChoices, type Choice } from './governed-api';
import { DraftDialog } from './DraftDialog';
import { RequestList } from './RequestList';

const named = (list: Choice[] | undefined, id: unknown) => list?.find((o) => o.value === id)?.label;

export function PlacementRecordTab({ organizationId, mayDraft }: { organizationId: string; mayDraft: boolean }) {
  const client = useQueryClient();
  const intents = useRef(new Map<string, string>());
  const [chosen, setChosen] = useState('');
  const [drafting, setDrafting] = useState(false);
  const attachments = useQuery({
    queryKey: choicesKey(organizationId, 'attachment'),
    queryFn: () => loadChoices(organizationId, 'attachment'),
    retry: false,
  });
  const partners = useQuery({
    queryKey: choicesKey(organizationId, 'partner'),
    queryFn: () => loadChoices(organizationId, 'partner'),
    retry: false,
  });
  // Read in this render, not only in the list's callbacks, so an answer redraws the list.
  const [attachmentList, partnerList] = [attachments.data, partners.data];
  const label = (list: Choice[] | undefined, id: unknown) => named(list, id) ?? 'not listed';
  const attachment = attachmentList?.find((o) => o.value === chosen);
  return (
    <Box>
      {mayDraft && attachmentList?.length === 0 && <Alert severity="info">Create an attachment before drafting a record.</Alert>}
      {mayDraft && partnerList?.length === 0 && <Alert severity="info">Register an industry partner before drafting a record.</Alert>}
      {mayDraft && (
        <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2} sx={{ mb: 2 }}>
          <TextField select label="Attachment" value={chosen} sx={{ minWidth: 280 }}
            onChange={(e) => setChosen(e.target.value)}>
            {(attachmentList ?? []).map((o) => <MenuItem key={o.value} value={o.value}>{o.label}</MenuItem>)}
          </TextField>
          <Button disabled={!attachment || !partnerList?.length} variant="contained" sx={{ minHeight: 48 }}
            onClick={() => setDrafting(true)}>Draft a record</Button>
        </Stack>
      )}
      {attachments.isError && <RefusalNotice error={attachments.error} />}
      {partners.isError && <RefusalNotice error={partners.error} />}
      <RequestList
        publishable={(row) => !!named(attachmentList, row.payload.attachmentId) && !!named(partnerList, row.payload.partnerId)}
        path={PLACEMENT_PATH} organizationId={organizationId}
        emptyText="No placement record has been drafted. After the first record is published, the school's placement list shows published records only."
        describe={(row) => `${row.payload.withdrawn ? 'Withdrawal' : 'Record'}: ${label(attachmentList, row.payload.attachmentId)} with ${label(partnerList, row.payload.partnerId)}`}
      />
      {drafting && attachment && (
        <DraftDialog
          organizationId={organizationId} attachment={attachment} partners={partnerList ?? []}
          intents={intents.current}
          onClose={() => {
            setDrafting(false);
            void client.invalidateQueries({ queryKey: ['tvet-governed', organizationId] });
          }}
        />
      )}
    </Box>
  );
}
