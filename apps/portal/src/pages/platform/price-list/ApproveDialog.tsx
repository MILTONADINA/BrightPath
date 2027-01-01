import { useMutation } from '@tanstack/react-query';
import { Alert, Button, Dialog, DialogActions, DialogContent, DialogTitle, Typography } from '@mui/material';
import { useStepUp } from '@/components/web-session/useStepUp';
import {
  approveVersion, NotConfirmed, refusalMessage, STEP_UP_PURPOSE, type PriceVersion,
} from './price-list-api';
import type { ContentIntents } from './useContentIntents';
import { VersionValues } from './VersionValues';

export function ApproveDialog({ draft, replaces, intents, onClose, onApproved }: {
  draft: PriceVersion;
  replaces: string[];
  intents: ContentIntents;
  onClose: () => void;
  onApproved: () => void;
}) {
  const content = { draft: draft.id, replaces };
  const { requestStepUp } = useStepUp();
  const approve = useMutation({
    mutationFn: async () => {
      if (!await requestStepUp(STEP_UP_PURPOSE)) throw new NotConfirmed();
      await approveVersion(draft.id, intents.intentFor(content), replaces);
    },
    retry: false,
    onSuccess: () => {
      intents.applied(content);
      onApproved();
    },
  });
  return <Dialog open onClose={approve.isPending ? undefined : onClose} fullWidth aria-labelledby="approve-title">
    <DialogTitle id="approve-title">Approve draft</DialogTitle>
    <DialogContent>
      {approve.isError && <Alert severity="error">{refusalMessage(approve.error)}</Alert>}
      <Typography>Takes effect {new Date(draft.effective_at).toLocaleString()}.</Typography>
      <VersionValues version={draft} />
      <Typography>
        {replaces.length === 0 ? 'It replaces no scheduled version.'
          : `It replaces ${replaces.length} scheduled ${replaces.length === 1 ? 'version' : 'versions'}.`}
      </Typography>
    </DialogContent>
    <DialogActions>
      <Button sx={{ minHeight: 48 }} onClick={onClose} disabled={approve.isPending}>Cancel</Button>
      <Button sx={{ minHeight: 48 }} variant="contained" disabled={approve.isPending} onClick={() => approve.mutate()}>Approve</Button>
    </DialogActions>
  </Dialog>;
}
