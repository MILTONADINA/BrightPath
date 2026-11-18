/**
 * US-92.1 / FR-002 Evidence checklist: a real table (caption + column/row
 * headers) of every site and plan evidence class with owner, validity,
 * status and the action that clears it.
 *
 * Statuses come from GET /tvet/attachments/:id/evidence-gaps, which runs the
 * same evaluator approval and start use. Expiring is never shown: no
 * requirement defines a notice window. When the read is refused (deny by
 * default) the typed refusal is shown, and any gaps from the latest
 * approve/start refusal are still listed because that refusal is itself an
 * authoritative server answer.
 */
import { useQuery } from '@tanstack/react-query';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Chip from '@mui/material/Chip';
import Table from '@mui/material/Table';
import TableBody from '@mui/material/TableBody';
import TableCell from '@mui/material/TableCell';
import TableContainer from '@mui/material/TableContainer';
import TableHead from '@mui/material/TableHead';
import TableRow from '@mui/material/TableRow';
import Typography from '@mui/material/Typography';
import {
  fetchEvidenceGaps,
  PLACEMENT_EVIDENCE_CLASSES,
  PLACEMENT_SUBJECT_KINDS,
  type PlacementEvidenceGap,
  type PlacementEvidenceGapsRead,
} from '@/lib/api/tvet/placement-detail';
import { placementDetailKeys } from '@/hooks/useTvet/placementDetail';
import {
  EVIDENCE_CLASS_LABEL,
  SUBJECT_LABEL,
  gapDetail,
  gapFixAction,
  gapOwner,
  gapStatus,
  type ChecklistStatus,
} from './placementCopy';
import { classifyPlacementError } from './placementErrors';
import { LoadErrorView, PanelSkeleton } from './PlacementStateViews';

const STATUS_COLOR: Record<ChecklistStatus, 'success' | 'warning' | 'error' | 'default'> = {
  Current: 'success',
  Expiring: 'warning',
  Missing: 'error',
  Expired: 'error',
  'Not checked': 'default',
};

/** OQ-92-PD-4: no evidence-document intake or digest source exists for the portal. */
export const RECORD_EVIDENCE_DISABLED_REASON =
  'Adding evidence from the portal is not available yet: there is no approved way to upload the evidence document.';

export const evidenceGapsKey = (id: string) => [...placementDetailKeys.all(id), 'evidence-gaps'] as const;

export interface EvidenceChecklistProps {
  /** When given, statuses are read from the server evidence-gap read. */
  placementId?: string;
  /** Gaps from the latest approve/start refusal; null when none happened. */
  gaps: PlacementEvidenceGap[] | null;
  /** True once the placement passed the evidence gate at approval. */
  passedAtApproval: boolean;
  onCheckAgain?: () => void;
}

interface Row {
  key: string;
  subject: string;
  label: string;
  owner: string;
  validity: string;
  status: ChecklistStatus;
  detail: string | null;
  fix: string;
}

function isGapsRead(data: unknown): data is PlacementEvidenceGapsRead {
  return !!data && typeof data === 'object' && Array.isArray((data as PlacementEvidenceGapsRead).items);
}

const SERVER_STATUS: Record<'current' | 'expired' | 'missing', ChecklistStatus> = {
  current: 'Current',
  expired: 'Expired',
  missing: 'Missing',
};

/** Rows from the server read: one per subject kind and evidence class. */
function serverRows(read: PlacementEvidenceGapsRead): Row[] {
  return read.items.map((item) => {
    const gap: PlacementEvidenceGap | null = item.gap_reason
      ? { ...item, reason: item.gap_reason }
      : null;
    return {
      key: `${item.subject_kind}.${item.evidence_class}`,
      subject: SUBJECT_LABEL[item.subject_kind],
      label: EVIDENCE_CLASS_LABEL[item.evidence_class],
      owner: gapOwner(gap ?? { ...item, reason: 'missing' as const }),
      validity: item.valid_until ? item.valid_until.slice(0, 10) : 'No current record',
      status: SERVER_STATUS[item.status],
      detail: gap ? gapDetail(gap) : null,
      fix: gap ? gapFixAction(gap) : 'No action needed.',
    };
  });
}

function buildRows(gaps: PlacementEvidenceGap[] | null, passedAtApproval: boolean): Row[] {
  const rows: Row[] = [];
  for (const kind of PLACEMENT_SUBJECT_KINDS) {
    for (const cls of PLACEMENT_EVIDENCE_CLASSES) {
      const gap = gaps?.find((g) => g.subject_kind === kind && g.evidence_class === cls);
      const base = { key: `${kind}.${cls}`, subject: SUBJECT_LABEL[kind], label: EVIDENCE_CLASS_LABEL[cls] };
      if (gap) {
        rows.push({
          ...base,
          owner: gapOwner(gap),
          validity: gap.reason === 'expired' ? 'Past the validity end' : 'No current record',
          status: gapStatus(gap),
          detail: gapDetail(gap),
          fix: gapFixAction(gap),
        });
      } else if (gaps) {
        rows.push({ ...base, owner: '—', validity: '—', status: 'Current', detail: null, fix: 'No action needed.' });
      } else {
        rows.push({
          ...base,
          owner: '—',
          validity: 'Not shown',
          status: 'Not checked',
          detail: passedAtApproval ? 'Current when approved' : null,
          fix: passedAtApproval
            ? 'Checked again automatically when the placement starts.'
            : 'Checked when you approve. Any missing item will be listed here.',
        });
      }
    }
  }
  return rows;
}

export function EvidenceChecklist({ placementId, gaps, passedAtApproval, onCheckAgain }: EvidenceChecklistProps) {
  const server = useQuery({
    queryKey: evidenceGapsKey(placementId ?? ''),
    queryFn: () => fetchEvidenceGaps(placementId ?? ''),
    enabled: !!placementId,
    retry: false,
  });
  const heading = (
    <Box sx={{ display: 'flex', alignItems: 'center', gap: 2, flexWrap: 'wrap', mb: 1 }}>
      <Typography id="placement-evidence-heading" variant="h6" component="h2">
        Evidence checklist
      </Typography>
      {(isGapsRead(server.data) || gaps !== null) && (
        <Button
          size="small"
          onClick={() => {
            onCheckAgain?.();
            if (placementId) void server.refetch();
          }}
          disabled={server.isFetching}
          sx={{ minHeight: 48 }}
        >
          Check again
        </Button>
      )}
    </Box>
  );
  if (placementId && server.isLoading) {
    return (
      <Box component="section" aria-labelledby="placement-evidence-heading" sx={{ mt: 3 }}>
        {heading}
        <PanelSkeleton label="Loading evidence" />
      </Box>
    );
  }
  if (isGapsRead(server.data) && gaps === null && !server.data.required) {
    return (
      <Box component="section" aria-labelledby="placement-evidence-heading" sx={{ mt: 3 }}>
        {heading}
        <Typography role="status" variant="body2" color="text.secondary">
          This programme version publishes no placement requirement, so no site or plan evidence is required.
        </Typography>
      </Box>
    );
  }
  const loadError = placementId && server.error ? classifyPlacementError(server.error) : null;
  if (loadError && !gaps) {
    return (
      <Box component="section" aria-labelledby="placement-evidence-heading" sx={{ mt: 3 }}>
        {heading}
        <LoadErrorView error={loadError} onRetry={() => void server.refetch()} />
      </Box>
    );
  }
  const serverRead = isGapsRead(server.data) ? server.data : null;
  // A refusal is the latest authoritative answer and overrides a prior read.
  const rows = gaps !== null ? buildRows(gaps, passedAtApproval) : serverRead ? serverRows(serverRead) : buildRows(null, passedAtApproval);
  const blocking = rows.filter((r) => r.status === 'Missing' || r.status === 'Expired').length;
  return (
    <Box component="section" aria-labelledby="placement-evidence-heading" sx={{ mt: 3 }}>
      {heading}
      {loadError && <LoadErrorView error={loadError} onRetry={() => void server.refetch()} />}
      <Typography role="status" variant="body2" color="text.secondary" sx={{ mb: 1 }}>
        {!serverRead && gaps === null
          ? 'Evidence has not been checked yet.'
          : blocking > 0
            ? `${blocking} evidence item${blocking === 1 ? '' : 's'} must be fixed before approval or start.`
            : 'All required evidence is current.'}
      </Typography>
      <TableContainer sx={{ maxWidth: '100%', overflowX: 'auto' }}>
        <Table size="small" aria-label="Site and plan evidence required before this placement can be approved or started">
          <caption>Site and plan evidence required before this placement can be approved or started</caption>
          <TableHead>
            <TableRow>
              <TableCell component="th" scope="col">Evidence class</TableCell>
              <TableCell component="th" scope="col">Applies to</TableCell>
              <TableCell component="th" scope="col">Issuer / owner</TableCell>
              <TableCell component="th" scope="col">Validity end</TableCell>
              <TableCell component="th" scope="col">Status</TableCell>
              <TableCell component="th" scope="col">Fix action</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {rows.map((row) => (
              <TableRow key={row.key} data-testid={`evidence-row-${row.key}`}>
                <TableCell component="th" scope="row">{row.label}</TableCell>
                <TableCell>{row.subject}</TableCell>
                <TableCell>{row.owner}</TableCell>
                <TableCell>{row.validity}</TableCell>
                <TableCell>
                  <Chip size="small" label={row.status} color={STATUS_COLOR[row.status]} variant="outlined" />
                  {row.detail && (
                    <Typography variant="caption" display="block" color="text.secondary">{row.detail}</Typography>
                  )}
                </TableCell>
                <TableCell>
                  <Typography variant="body2">{row.fix}</Typography>
                  {(row.status === 'Missing' || row.status === 'Expired') && (
                    <Box sx={{ mt: 0.5 }}>
                      <Button
                        size="small"
                        variant="outlined"
                        disabled
                        aria-describedby="record-evidence-disabled-reason"
                        sx={{ minHeight: 48 }}
                      >
                        Add evidence
                      </Button>
                    </Box>
                  )}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </TableContainer>
      {blocking > 0 && (
        <Typography id="record-evidence-disabled-reason" variant="caption" color="text.secondary" display="block" sx={{ mt: 1 }}>
          {RECORD_EVIDENCE_DISABLED_REASON}
        </Typography>
      )}
    </Box>
  );
}
