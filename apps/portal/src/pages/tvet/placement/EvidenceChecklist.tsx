/**
 * US-92.1 Evidence checklist: a real table (caption + column/row headers) of
 * every site and plan evidence class with owner, validity, status and the
 * action that clears it.
 *
 * The backend has no evidence read (OQ-92-PD-1), so statuses come from the
 * most recent typed PLACEMENT.EVIDENCE.MISSING refusal. A refusal lists every
 * gap of a required placement, so a class absent from that list is Current.
 * Before any check every row says "Not checked" rather than guessing.
 */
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
  PLACEMENT_EVIDENCE_CLASSES,
  PLACEMENT_SUBJECT_KINDS,
  type PlacementEvidenceGap,
} from '@/lib/api/tvet/placement-detail';
import {
  EVIDENCE_CLASS_LABEL,
  SUBJECT_LABEL,
  gapDetail,
  gapFixAction,
  gapOwner,
  gapStatus,
  type ChecklistStatus,
} from './placementCopy';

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

export interface EvidenceChecklistProps {
  /** Gaps from the latest refusal; null when no check has run in this session. */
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
          validity: gap.reason === 'expired' ? 'Expired' : 'No current record',
          status: gapStatus(gap),
          detail: gapDetail(gap),
          fix: gapFixAction(gap),
        });
      } else if (gaps) {
        rows.push({ ...base, owner: '—', validity: 'Current', status: 'Current', detail: null, fix: 'No action needed.' });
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

export function EvidenceChecklist({ gaps, passedAtApproval, onCheckAgain }: EvidenceChecklistProps) {
  const rows = buildRows(gaps, passedAtApproval);
  const blocking = rows.filter((r) => r.status === 'Missing' || r.status === 'Expired').length;
  return (
    <Box component="section" aria-labelledby="placement-evidence-heading" sx={{ mt: 3 }}>
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 2, flexWrap: 'wrap', mb: 1 }}>
        <Typography id="placement-evidence-heading" variant="h6" component="h2">
          Evidence checklist
        </Typography>
        {gaps && onCheckAgain && (
          <Button size="small" onClick={onCheckAgain} sx={{ minHeight: 48 }}>
            Check again
          </Button>
        )}
      </Box>
      <Typography role="status" variant="body2" color="text.secondary" sx={{ mb: 1 }}>
        {gaps === null
          ? 'Evidence has not been checked in this session.'
          : blocking > 0
            ? `${blocking} evidence item${blocking === 1 ? '' : 's'} must be fixed before approval or start.`
            : 'All required evidence was current at the last check.'}
      </Typography>
      <TableContainer sx={{ maxWidth: '100%', overflowX: 'auto' }}>
        <Table size="small">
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
