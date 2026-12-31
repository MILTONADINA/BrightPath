/**
 * US-32.1: publish or supersede one versioned requisition
 * (features/feature-32-recruitment.md, Screen Requirements). The list shows
 * every version in scope; the checklist comes from the backend and Publish
 * stays disabled until it is complete for the exact revision on screen.
 * Superseding keeps the earlier version and never contacts anyone or decides
 * any applicant. Every mutation carries a stable Idempotency-Key + intent_id.
 */
import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Chip from '@mui/material/Chip';
import List from '@mui/material/List';
import ListItem from '@mui/material/ListItem';
import Paper from '@mui/material/Paper';
import Table from '@mui/material/Table';
import TableBody from '@mui/material/TableBody';
import TableCell from '@mui/material/TableCell';
import TableHead from '@mui/material/TableHead';
import TableRow from '@mui/material/TableRow';
import Typography from '@mui/material/Typography';
import { useAuth } from '@/contexts/AuthContext';
import {
  createRequisition,
  editRequisition,
  getRequisitionChecklist,
  listRequisitions,
  publishRequisition,
  supersedeRequisition,
  type RequisitionContent,
  type RequisitionListItem,
} from '@/lib/api/recruitment';
import { CursorPager } from './components/CursorPager';
import { RecruitmentErrorAlert, RecruitmentPageHeader, RecruitmentStatusGate } from './components/RecruitmentStatus';
import { RequisitionEditorForm } from './components/RequisitionEditorForm';
import { useCursorStack } from './components/useCursorStack';
import { useRecruitmentAction } from './components/useRecruitmentIntent';

type Mode = 'none' | 'create' | 'edit' | 'supersede';

const PART_LABELS: Record<string, string> = {
  purpose: 'Job purpose',
  essential_criteria: 'Essential criteria',
  location: 'Location',
  terms: 'Employment terms',
  terms_ref: 'Employment terms',
  compensation: 'Compensation range',
  compensation_range: 'Compensation range',
  currency: 'Currency',
  reviewers: 'Reviewers',
  reviewer_ids: 'Reviewers',
  conflicts: 'Conflict declarations',
  conflict_declarations: 'Conflict declarations',
  outreach: 'Approved outreach',
  outreach_channels: 'Approved outreach',
};

const partLabel = (part: string) => PART_LABELS[part] ?? part.replace(/_/g, ' ');

function compensationText(row: RequisitionListItem): string {
  if (!row.compensation_min || !row.compensation_max || !row.currency) return 'Not set';
  return `${row.currency} ${row.compensation_min} – ${row.compensation_max}`;
}

export default function RequisitionPublish() {
  const { getCurrentOrganizationId } = useAuth();
  const organizationId = getCurrentOrganizationId();
  const queryClient = useQueryClient();
  const pages = useCursorStack();
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [mode, setMode] = useState<Mode>('none');
  const action = useRecruitmentAction(() => queryClient.invalidateQueries({ queryKey: ['recruitment'] }));

  const list = useQuery({
    queryKey: ['recruitment', 'requisitions', pages.after ?? null],
    queryFn: () => listRequisitions({ after: pages.after, limit: 25 }),
  });
  const rows = list.data?.data ?? [];
  const selected = rows.find((row) => row.id === selectedId) ?? null;
  const checklist = useQuery({
    queryKey: ['recruitment', 'checklist', selectedId],
    queryFn: () => getRequisitionChecklist(selectedId as string),
    enabled: selectedId !== null,
  });

  const checklistCurrent = Boolean(
    selected && checklist.data && checklist.data.revision === selected.revision,
  );
  const canPublish = Boolean(
    selected && selected.status === 'draft' && checklistCurrent && checklist.data?.complete,
  );

  const submit = async (content: RequisitionContent) => {
    let result: RequisitionListItem | undefined;
    if (mode === 'create' && organizationId) {
      result = await action.run('create', (intent) => createRequisition(organizationId, content, intent));
    } else if (mode === 'edit' && selected) {
      result = await action.run(`edit:${selected.id}:${selected.revision}`, (intent) =>
        editRequisition(selected.id, content, selected.revision, intent));
    } else if (mode === 'supersede' && selected) {
      result = await action.run(`supersede:${selected.id}`, (intent) => supersedeRequisition(selected.id, content, intent));
    }
    if (result) {
      setMode('none');
      setSelectedId(result.id);
    }
  };

  const publish = () => {
    if (!selected || !checklist.data) return;
    const revision = checklist.data.revision;
    void action.run(`publish:${selected.id}:${revision}`, (intent) => publishRequisition(selected.id, revision, intent));
  };

  return (
    <Box sx={{ p: 3, display: 'flex', flexDirection: 'column', gap: 2 }}>
      <RecruitmentPageHeader
        title="Requisitions"
        description="Publish one complete, approved version. Edits make earlier reviews stale; superseding keeps the earlier version."
      />
      <Box sx={{ display: 'flex', gap: 1 }}>
        <Button
          variant="contained"
          onClick={() => { setSelectedId(null); setMode('create'); }}
          disabled={!organizationId}
        >
          New requisition
        </Button>
        {!organizationId && (
          <Typography variant="body2" sx={{ color: 'text.secondary', alignSelf: 'center' }}>
            A school must be selected before a requisition can be created.
          </Typography>
        )}
      </Box>

      {action.error !== null && <RecruitmentErrorAlert error={action.error} />}

      {mode !== 'none' && (
        <Paper sx={{ p: 2 }} aria-label="Requisition draft">
          <Typography component="h2" variant="h6" sx={{ mb: 2 }}>
            {mode === 'create' ? 'New requisition draft' : mode === 'edit' ? 'Edit draft' : 'Supersede with a new version'}
          </Typography>
          {mode === 'supersede' && (
            <Alert severity="info" sx={{ mb: 2 }}>
              The published version is kept. Superseding does not submit, decide or contact anyone.
            </Alert>
          )}
          <RequisitionEditorForm
            key={`${mode}:${selected?.id ?? 'new'}:${selected?.revision ?? 0}`}
            initial={mode === 'create' ? null : selected}
            organizationId={mode === 'create' ? organizationId : selected?.organization_id ?? organizationId}
            submitLabel={mode === 'create' ? 'Save draft' : mode === 'edit' ? 'Save changes' : 'Create new version'}
            busy={action.busy !== null}
            onSubmit={(content) => { void submit(content); }}
            onCancel={() => setMode('none')}
          />
        </Paper>
      )}

      <RecruitmentStatusGate
        loading={list.isLoading}
        error={list.error}
        empty={rows.length === 0}
        emptyText="No requisitions yet."
        onRetry={() => { void list.refetch(); }}
      >
        <Table size="small" aria-label="Requisition versions">
          <TableHead>
            <TableRow>
              <TableCell>Purpose</TableCell>
              <TableCell>Version</TableCell>
              <TableCell>Status</TableCell>
              <TableCell>Compensation</TableCell>
              <TableCell>Checklist</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {rows.map((row) => (
              <TableRow
                key={row.id}
                hover
                selected={row.id === selectedId}
                onClick={() => { setSelectedId(row.id); setMode('none'); }}
                sx={{ cursor: 'pointer' }}
              >
                <TableCell>
                  <Button variant="text" onClick={() => { setSelectedId(row.id); setMode('none'); }} sx={{ textAlign: 'left', p: 0 }}>
                    {row.purpose ?? 'Untitled draft'}
                  </Button>
                </TableCell>
                <TableCell>v{row.version_no} · rev {row.revision}</TableCell>
                <TableCell><Chip size="small" label={row.status} /></TableCell>
                <TableCell>{compensationText(row)}</TableCell>
                <TableCell>{row.checklist_complete ? 'Complete' : `${row.missing.length} missing`}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
        <CursorPager
          pageNumber={pages.pageNumber}
          hasMore={Boolean(list.data?.has_more)}
          onPrevious={pages.previous}
          onNext={() => pages.next(list.data?.next_after ?? null)}
        />
      </RecruitmentStatusGate>

      {selected && (
        <Paper sx={{ p: 2 }} aria-label="Completeness checklist">
          <Typography component="h2" variant="h6">Completeness checklist</Typography>
          <RecruitmentStatusGate loading={checklist.isLoading} error={checklist.error} onRetry={() => { void checklist.refetch(); }}>
            {checklist.data && (
              <>
                {checklist.data.complete ? (
                  <Typography sx={{ my: 1 }}>Every required part is present for revision {checklist.data.revision}.</Typography>
                ) : (
                  <List dense aria-label="Missing parts">
                    {checklist.data.missing.map((part) => (
                      <ListItem key={part}>Missing: {partLabel(part)}</ListItem>
                    ))}
                  </List>
                )}
                {!checklistCurrent && (
                  <Alert severity="warning">The draft changed since this checklist was loaded. Reload before publishing.</Alert>
                )}
              </>
            )}
          </RecruitmentStatusGate>
          <Box sx={{ display: 'flex', gap: 1, mt: 2 }}>
            <Button variant="contained" onClick={publish} disabled={!canPublish || action.busy !== null}>
              Publish this version
            </Button>
            {selected.status === 'draft' && (
              <Button onClick={() => setMode('edit')} disabled={action.busy !== null}>Edit draft</Button>
            )}
            {selected.status === 'published' && (
              <Button onClick={() => setMode('supersede')} disabled={action.busy !== null}>Supersede</Button>
            )}
          </Box>
        </Paper>
      )}
    </Box>
  );
}
