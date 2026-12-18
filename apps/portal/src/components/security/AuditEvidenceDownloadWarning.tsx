import { useState } from 'react';
import Button from '@mui/material/Button';
import Checkbox from '@mui/material/Checkbox';
import Dialog from '@mui/material/Dialog';
import DialogActions from '@mui/material/DialogActions';
import DialogContent from '@mui/material/DialogContent';
import DialogTitle from '@mui/material/DialogTitle';
import FormControlLabel from '@mui/material/FormControlLabel';
import Typography from '@mui/material/Typography';
import { ExportIrreversibilityNotice } from '@/components/exports/ExportIrreversibilityNotice';
import {
  AUDIT_EVIDENCE_ACK_TEXT,
  auditEvidencePurposeLabel,
} from './audit-evidence-download-warning.helpers';

/**
 * FR-005 (BP-AUDIT-EXPORT-001, BP-EXPORT-DOWNLOAD-001): the confirmation shown
 * before an audit evidence download. It states the purpose the download is
 * bound to and the irreversible-disclosure boundary, and enables Download only
 * after the requester ticks the acknowledgement. The server re-checks purpose
 * and authority at download time; this dialog is presentation only.
 * Audit export is disabled in FIRST_SCHOOL_PORTAL_V1; nothing mounts it there.
 */

export interface AuditEvidenceDownloadWarningProps {
  open: boolean;
  purpose: string;
  scopeLabel: string;
  onConfirm: () => void;
  onCancel: () => void;
  /** True while the download cannot be requested (offline, expired). */
  unavailable?: boolean;
}

export function AuditEvidenceDownloadWarning({
  open,
  purpose,
  scopeLabel,
  onConfirm,
  onCancel,
  unavailable = false,
}: AuditEvidenceDownloadWarningProps) {
  const [acknowledged, setAcknowledged] = useState(false);
  const purposeLabel = auditEvidencePurposeLabel(purpose);

  const handleCancel = () => {
    setAcknowledged(false);
    onCancel();
  };

  const handleConfirm = () => {
    setAcknowledged(false);
    onConfirm();
  };

  return (
    <Dialog open={open} onClose={handleCancel} aria-labelledby="audit-evidence-download-title">
      <DialogTitle id="audit-evidence-download-title">Download audit evidence</DialogTitle>
      <DialogContent>
        <Typography variant="body2" sx={{ mb: 1 }}>
          Purpose: {purposeLabel}
        </Typography>
        <Typography variant="body2" sx={{ mb: 1 }}>
          Scope: {scopeLabel}
        </Typography>
        <ExportIrreversibilityNotice />
        <FormControlLabel
          control={
            <Checkbox
              checked={acknowledged}
              onChange={(e) => setAcknowledged(e.target.checked)}
              inputProps={{ 'aria-describedby': 'audit-evidence-download-ack' }}
            />
          }
          label={<span id="audit-evidence-download-ack">{AUDIT_EVIDENCE_ACK_TEXT}</span>}
        />
      </DialogContent>
      <DialogActions>
        <Button onClick={handleCancel}>Cancel</Button>
        <Button variant="contained" onClick={handleConfirm} disabled={!acknowledged || unavailable}>
          Download
        </Button>
      </DialogActions>
    </Dialog>
  );
}
