/**
 * Optional bulk grade-draft change (FR-005, US-01.5). Rendered ONLY when the
 * server reports the operation enabled (see bulk-draft-availability.ts).
 * The preview lists the exact learners with before/after values; blank
 * entries are never sent as values (a blank never becomes zero); applying
 * needs an explicit confirmation; the result is ordinary drafts that can be
 * undone before submission.
 */
import { useRef, useState } from 'react';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Checkbox from '@mui/material/Checkbox';
import FormControlLabel from '@mui/material/FormControlLabel';
import Table from '@mui/material/Table';
import TableBody from '@mui/material/TableBody';
import TableCell from '@mui/material/TableCell';
import TableHead from '@mui/material/TableHead';
import TableRow from '@mui/material/TableRow';
import Typography from '@mui/material/Typography';
import { useGuardedLeave } from '@/hooks/useUnsavedInputGuard';
import {
  GRADE_ERROR,
  confirmBulkGradeDraft,
  newGradeIntentId,
  previewBulkGradeDraft,
  readGradeFailure,
  saveGradeDraft,
  type BulkDraftEntry,
  type BulkDraftPreview,
  type GradeVersionView,
} from '@/lib/api/academic-publication/grade-drafts';
import { NOT_ENTERED_LABEL, type LifecycleLearner } from './grade-entry-model';

export interface BulkDraftPanelProps {
  assessmentId: string;
  maxValue: string | null;
  learners: readonly LifecycleLearner[];
  /** Explicit per-learner values; blanks are already excluded (null = unchanged). */
  entries: readonly BulkDraftEntry[];
  onApplied: (views: GradeVersionView[]) => void;
}

type Applied = { learnerId: string; version: number; before: string | null }[];

export function BulkDraftPanel({
  assessmentId,
  maxValue,
  learners,
  entries,
  onApplied,
}: BulkDraftPanelProps) {
  const [preview, setPreview] = useState<BulkDraftPreview | null>(null);
  const [confirmed, setConfirmed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{
    severity: 'error' | 'warning' | 'success';
    text: string;
  } | null>(null);
  const [applied, setApplied] = useState<Applied | null>(null);
  const intent = useRef<{ id: string; digest: string } | null>(null);
  const guardedLeave = useGuardedLeave();
  const labelOf = (id: string) =>
    learners.find((l) => l.learnerId === id)?.label ?? 'Unknown learner';
  const sendable = entries.filter((e) => e.value !== null);

  const runPreview = async () => {
    setBusy(true);
    setMessage(null);
    setConfirmed(false);
    try {
      setPreview(await previewBulkGradeDraft(assessmentId, sendable));
    } catch (error) {
      const f = readGradeFailure(error);
      setPreview(null);
      setMessage({
        severity: 'error',
        text:
          f.kind === 'refused' && f.code === GRADE_ERROR.OPERATION_DISABLED
            ? 'Bulk draft changes are not enabled.'
            : 'The preview could not be produced.',
      });
    } finally {
      setBusy(false);
    }
  };

  const runConfirm = async () => {
    if (!preview || !confirmed) return;
    const reuse = intent.current?.digest === preview.preview_digest;
    const intentId = reuse && intent.current ? intent.current.id : newGradeIntentId();
    intent.current = { id: intentId, digest: preview.preview_digest };
    setBusy(true);
    try {
      const result = await confirmBulkGradeDraft(assessmentId, {
        intentId,
        entries: sendable,
        previewDigest: preview.preview_digest,
      });
      intent.current = null;
      const versions = result?.versions ?? [];
      onApplied(versions);
      setApplied(
        preview.changes
          .map((c) => ({
            learnerId: c.learner_id,
            version: versions.find((v) => v.learner_id === c.learner_id)?.version ?? 0,
            before: c.before,
          }))
          .filter((a) => a.version > 0)
      );
      setPreview(null);
      setMessage({
        severity: 'success',
        text: 'Applied as drafts · pending, not published. You can undo before submitting.',
      });
    } catch (error) {
      const f = readGradeFailure(error);
      if (f.kind === 'unknown') {
        setMessage({
          severity: 'warning',
          text: 'Outcome unknown. Apply again to retry the same request.',
        });
        return;
      }
      intent.current = null;
      setPreview(null);
      setMessage({
        severity: 'error',
        text:
          f.code === GRADE_ERROR.BULK_PREVIEW_STALE
            ? 'Grades changed since the preview. Nothing was applied; preview again.'
            : 'Nothing was applied.',
      });
    } finally {
      setBusy(false);
    }
  };

  const runUndo = async () => {
    if (!applied || maxValue === null) return;
    setBusy(true);
    const failed: string[] = [];
    for (const item of applied) {
      try {
        const view = await saveGradeDraft({
          assessmentId,
          learnerId: item.learnerId,
          intentId: newGradeIntentId(),
          baseVersion: item.version,
          value: item.before,
          draftedMaxValue: maxValue,
        });
        onApplied([view]);
      } catch {
        failed.push(labelOf(item.learnerId));
      }
    }
    setBusy(false);
    setApplied(null);
    setMessage(
      failed.length
        ? {
            severity: 'error',
            text: `Undo did not complete for: ${failed.join(', ')}. Check these rows before submitting.`,
          }
        : {
            severity: 'success',
            text: 'Bulk change undone; previous values restored as new drafts.',
          }
    );
  };

  return (
    <Box data-testid="bulk-draft-panel" sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
      <Typography variant="subtitle1" component="h2">
        Bulk draft change
      </Typography>
      <Typography variant="body2">
        {sendable.length} learner value(s) ready to preview. Blank fields are left unchanged, never
        set to zero.
      </Typography>
      <Box>
        <Button
          variant="outlined"
          sx={{ minHeight: 48 }}
          disabled={busy || sendable.length === 0}
          onClick={() => void runPreview()}
        >
          Preview bulk change
        </Button>
      </Box>
      {preview && (
        <>
          <Table size="small" aria-label="Bulk change preview">
            <TableHead>
              <TableRow>
                <TableCell>Learner</TableCell>
                <TableCell>Before</TableCell>
                <TableCell>After</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {preview.changes.map((c) => (
                <TableRow key={c.learner_id}>
                  <TableCell>{labelOf(c.learner_id)}</TableCell>
                  <TableCell>{c.before ?? NOT_ENTERED_LABEL}</TableCell>
                  <TableCell>{c.after}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
          <FormControlLabel
            control={
              <Checkbox checked={confirmed} onChange={(e) => setConfirmed(e.target.checked)} />
            }
            label={`I checked all ${preview.changes.length} learner(s) and values above`}
          />
          <Box sx={{ display: 'flex', gap: 1 }}>
            <Button
              variant="contained"
              sx={{ minHeight: 48 }}
              disabled={busy || !confirmed}
              onClick={() => void runConfirm()}
            >
              Apply as drafts
            </Button>
            <Button
              sx={{ minHeight: 48 }}
              disabled={busy}
              onClick={() =>
                void guardedLeave(async () => {
                  setPreview(null);
                  setConfirmed(false);
                })
              }
            >
              Cancel
            </Button>
          </Box>
        </>
      )}
      {applied && applied.length > 0 && (
        <Box>
          <Button
            sx={{ minHeight: 48 }}
            disabled={busy || maxValue === null}
            onClick={() => void runUndo()}
          >
            Undo bulk change
          </Button>
        </Box>
      )}
      <Box role="status" aria-live="polite">
        {message && <Alert severity={message.severity}>{message.text}</Alert>}
      </Box>
    </Box>
  );
}
