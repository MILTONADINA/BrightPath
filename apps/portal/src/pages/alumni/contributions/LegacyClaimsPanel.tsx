/**
 * Legacy donation claims (feature 44, US-44.3, FR-002).
 *
 * Replaces the old typed-donation list. Every legacy row is shown as
 * "Unverified (no settlement)" with no typed amount and no donor name: the
 * typed amount and the anonymity preference were retired and archived by the
 * backend, so a name could breach an anonymous gift. A row whose alumnus
 * relationship is known offers "Attach settlement", which opens the existing
 * AttachSettlementDialog (POST /alumni/contributions/finance-links). Nothing
 * here is summed into a total. Data comes only from GET /alumni/contributions.
 */
import { useCallback, useState } from 'react';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Stack from '@mui/material/Stack';
import { useContributionStaffAccess } from '@/hooks/queries/useAlumniContributions';
import type { ContributionItem } from '@/lib/api/alumni-contributions';
import { LEGACY_EMPTY_CAUSE, shortRef } from './contribution-labels';
import { ContributionTable } from './ContributionTable';
import { contributionRowId } from './ContributionTable.helpers';
import type { ContributionAction } from './ContributionRowActions';
import { actionTriggerId } from './ContributionRowActions.helpers';
import { ContributionListDenied } from './ContributionListStates';
import { AttachSettlementDialog } from './AttachSettlementDialog';

interface OpenDialog {
  item: ContributionItem;
  key: number;
}

/** Opaque reference only: no legacy donor name is shown (anonymity retired). */
function legacyAlumnusLabel(alumniId: string): string {
  return `Alumnus ${shortRef(alumniId)}`;
}

export function LegacyClaimsPanel() {
  const canAct = useContributionStaffAccess();
  const [dialog, setDialog] = useState<OpenDialog | null>(null);
  const [closing, setClosing] = useState<OpenDialog | null>(null);
  const [announcement, setAnnouncement] = useState('');

  const onAction = useCallback((action: ContributionAction, item: ContributionItem) => {
    // Only the attach flow applies to a legacy money claim.
    if (action === 'attach') setDialog({ item, key: Date.now() });
  }, []);
  const onClose = useCallback(() => {
    setClosing(dialog);
    setDialog(null);
  }, [dialog]);
  const onExited = useCallback(() => {
    if (closing && typeof document !== 'undefined') {
      const trigger = document.getElementById(actionTriggerId('attach', closing.item.id));
      (trigger ?? document.getElementById(contributionRowId(closing.item.id)))?.focus();
    }
    setClosing(null);
  }, [closing]);

  if (!canAct) return <ContributionListDenied />;
  const shown = dialog ?? closing;

  return (
    <Stack spacing={2}>
      <Box role="status" aria-live="polite" sx={{ position: 'absolute', width: 1, height: 1, overflow: 'hidden', clip: 'rect(0 0 0 0)' }}>
        {announcement}
      </Box>
      {announcement && (
        <Alert severity="success" role="none" onClose={() => setAnnouncement('')}>
          {announcement}
        </Alert>
      )}
      <ContributionTable
        tab="money"
        family="LEGACY_UNVERIFIED"
        caption="Unverified money claims (not counted in any total)"
        emptyCause={LEGACY_EMPTY_CAUSE}
        canAct={canAct}
        alumniName={legacyAlumnusLabel}
        onAction={onAction}
      />
      {shown && (
        <AttachSettlementDialog
          key={shown.key}
          open={dialog !== null}
          item={shown.item}
          alumniName={legacyAlumnusLabel(shown.item.alumni_id)}
          onClose={onClose}
          onExited={onExited}
          onDone={setAnnouncement}
        />
      )}
    </Stack>
  );
}
