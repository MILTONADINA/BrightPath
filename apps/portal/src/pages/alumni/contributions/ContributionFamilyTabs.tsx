/**
 * Alumni > Contributions: Money, Goods and Service tabs (feature 44,
 * US-44.1..US-44.4). Each tab is its own server-paged lifecycle; there is no
 * combined "Completed" view and no total. Staff only (admin/principal, the
 * backend @Roles); for anyone else every action is absent.
 *
 * Focus returns to the triggering row action (or its row) after a dialog
 * closes; success is announced in a polite live region.
 */
import { useCallback, useMemo, useState } from 'react';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Stack from '@mui/material/Stack';
import Tab from '@mui/material/Tab';
import Tabs from '@mui/material/Tabs';
import Typography from '@mui/material/Typography';
import { useAlumni } from '@/hooks/queries/useDocumentsAlumni';
import { useContributionStaffAccess } from '@/hooks/queries/useAlumniContributions';
import type { ContributionItem } from '@/lib/api/alumni-contributions';
import {
  CONTRIBUTION_TABS,
  EMPTY_CAUSES,
  LEGACY_EMPTY_CAUSE,
  shortRef,
  type ContributionTab,
} from './contribution-labels';
import { ContributionTable } from './ContributionTable';
import { contributionRowId } from './ContributionTable.helpers';
import type { ContributionAction } from './ContributionRowActions';
import { actionTriggerId } from './ContributionRowActions.helpers';
import { ContributionListDenied } from './ContributionListStates';
import { OfferContributionDialog } from './OfferContributionDialog';
import { AcceptContributionDialog } from './AcceptContributionDialog';
import { CustodyActionDialog } from './CustodyActionDialog';
import { AttachSettlementDialog } from './AttachSettlementDialog';

interface OpenDialog {
  action: ContributionAction;
  item: ContributionItem;
  key: number;
}

function returnFocus(dialog: OpenDialog | null) {
  if (!dialog || typeof document === 'undefined') return;
  const trigger = document.getElementById(actionTriggerId(dialog.action, dialog.item.id));
  const row = document.getElementById(contributionRowId(dialog.item.id));
  (trigger ?? row)?.focus();
}

export function ContributionFamilyTabs() {
  const canAct = useContributionStaffAccess();
  const [tab, setTab] = useState<ContributionTab>('money');
  const [dialog, setDialog] = useState<OpenDialog | null>(null);
  const [closing, setClosing] = useState<OpenDialog | null>(null);
  const [announcement, setAnnouncement] = useState('');
  const alumni = useAlumni({});

  const names = useMemo(() => {
    const map = new Map<string, string>();
    for (const row of alumni.data ?? []) {
      if (row?.id && row.full_name) map.set(row.id, row.full_name);
    }
    return map;
  }, [alumni.data]);
  const alumniName = useCallback(
    (alumniId: string) => names.get(alumniId) ?? `Alumnus ${shortRef(alumniId)}`,
    [names],
  );

  const onAction = useCallback((action: ContributionAction, item: ContributionItem) => {
    setDialog({ action, item, key: Date.now() });
  }, []);
  const onClose = useCallback(() => {
    setClosing(dialog);
    setDialog(null);
  }, [dialog]);
  const onExited = useCallback(() => {
    returnFocus(closing);
    setClosing(null);
  }, [closing]);

  if (!canAct) return <ContributionListDenied />;

  const shown = dialog ?? closing;
  const dialogProps = shown
    ? {
        open: dialog !== null,
        item: shown.item,
        alumniName: alumniName(shown.item.alumni_id),
        onClose,
        onExited,
        onDone: setAnnouncement,
      }
    : null;
  const active = CONTRIBUTION_TABS.find((entry) => entry.id === tab) ?? CONTRIBUTION_TABS[0];

  return (
    <Stack spacing={2}>
      <Box role="status" aria-live="polite" sx={{ position: 'absolute', width: 1, height: 1, overflow: 'hidden', clip: 'rect(0 0 0 0)' }}>
        {announcement}
      </Box>
      {announcement && (
        // The polite live region above announces; this visible copy is not a second alert.
        <Alert severity="success" role="none" onClose={() => setAnnouncement('')}>
          {announcement}
        </Alert>
      )}
      <Tabs value={tab} onChange={(_event, value: ContributionTab) => setTab(value)} aria-label="Contribution families" variant="scrollable" allowScrollButtonsMobile>
        {CONTRIBUTION_TABS.map((entry) => (
          <Tab key={entry.id} value={entry.id} label={entry.label} id={`contribution-tab-${entry.id}`} aria-controls={entry.id === tab ? `contribution-panel-${entry.id}` : undefined} sx={{ minHeight: 48, minWidth: 48 }} />
        ))}
      </Tabs>
      <Box role="tabpanel" id={`contribution-panel-${active.id}`} aria-labelledby={`contribution-tab-${active.id}`}>
        {tab === 'money' ? (
          <Stack spacing={4}>
            <ContributionTable key="finance" tab="money" family="finance" caption="Money linked to a finance settlement" emptyCause={EMPTY_CAUSES.money} canAct={canAct} alumniName={alumniName} onAction={onAction} />
            <ContributionTable key="legacy" tab="money" family="LEGACY_UNVERIFIED" caption="Unverified money claims (not counted in any total)" emptyCause={LEGACY_EMPTY_CAUSE} canAct={canAct} alumniName={alumniName} onAction={onAction} />
          </Stack>
        ) : (
          <ContributionTable key={tab} tab={tab} family={active.family} caption={tab === 'goods' ? 'Goods offered by alumni' : 'Service offered by alumni'} emptyCause={EMPTY_CAUSES[tab]} canAct={canAct} alumniName={alumniName} onAction={onAction} />
        )}
      </Box>
      {/* TODO(open-question): a FIRST offer from an alumnus needs their current
          relationship version from BPB-ALUMNI-PROFILE-CONSENT, which exposes no
          portal read yet, so a page-level "Record offer" entry is absent. */}
      <Typography variant="body2" color="text.secondary">
        To record a first offer from an alumnus, their verified relationship is needed from alumni profile
        consent, which is not available yet. A further offer can be recorded from an existing row.
      </Typography>
      {shown && dialogProps && shown.action === 'offer' && shown.item.relationship_version_id && (
        <OfferContributionDialog key={shown.key} {...dialogProps} alumniId={shown.item.alumni_id} relationshipVersionId={shown.item.relationship_version_id} />
      )}
      {shown && dialogProps && shown.action === 'accept' && <AcceptContributionDialog key={shown.key} {...dialogProps} />}
      {shown && dialogProps && (shown.action === 'complete' || shown.action === 'correct') && (
        <CustodyActionDialog key={shown.key} {...dialogProps} mode={shown.action} />
      )}
      {shown && dialogProps && shown.action === 'attach' && <AttachSettlementDialog key={shown.key} {...dialogProps} />}
    </Stack>
  );
}
