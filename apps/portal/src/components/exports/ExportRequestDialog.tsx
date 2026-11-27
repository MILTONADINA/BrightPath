import { useEffect, useState } from 'react';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Checkbox from '@mui/material/Checkbox';
import Chip from '@mui/material/Chip';
import Dialog from '@mui/material/Dialog';
import DialogActions from '@mui/material/DialogActions';
import DialogContent from '@mui/material/DialogContent';
import DialogTitle from '@mui/material/DialogTitle';
import FormControlLabel from '@mui/material/FormControlLabel';
import MenuItem from '@mui/material/MenuItem';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import { useAuth } from '@/contexts/AuthContext';
import { useOnlineStatus } from '@/hooks/useOnlineStatus';
import {
  useCohortExportsEnabled,
  useRequestCohortExport,
} from '@/hooks/useCohortExports';
import { classifyCohortExportError, COHORT_EXPORT_ERROR_MESSAGES } from '@/lib/cohort-exports/errors';
import { useCohortExportIntentKey } from '@/lib/cohort-exports/intent-key';
import { COHORT_EXPORT_PURPOSE_LABELS } from '@/lib/cohort-exports/state-labels';
import {
  COHORT_EXPORT_PURPOSE_KEYS,
  type CohortExportJob,
  type CohortExportPurpose,
} from '@/lib/cohort-exports/types';
import { ExportIrreversibilityNotice } from './ExportIrreversibilityNotice';
import {
  INITIAL_EXPORT_REQUEST_FORM,
  buildExportRequestBody,
  isExportRequestValid,
  type ExportRequestFormValues,
} from './export-request-form';

/**
 * BPB-API-COHORT-EXPORT US-52.2 request dialog (Screen Requirements). Purpose,
 * confirmed recipient, format, row-limit warning and the irreversible-download notice;
 * Generate is disabled until the form is valid. One intent id per request: reused on
 * retry, replaced when the user changes what they ask for. Renders nothing while the
 * cohort-export flag is off.
 */

export const ROW_LIMIT_WARNING =
  'If this cohort is larger than the row limit for the purpose, the export will be partly ready (limit reached). A partly ready export is never marked complete.';

export interface ExportRequestDialogProps {
  open: boolean;
  source: string;
  filters: Record<string, string>;
  initialPurpose?: CohortExportPurpose;
  onClose: () => void;
  onRequested?: (job: CohortExportJob) => void;
}

const INTENT_SCOPE = 'request';

export function ExportRequestDialog(props: ExportRequestDialogProps) {
  const { enabled } = useCohortExportsEnabled();
  if (!enabled) return null;
  return <ExportRequestDialogBody {...props} />;
}

function ExportRequestDialogBody({
  open,
  source,
  filters,
  initialPurpose,
  onClose,
  onRequested,
}: ExportRequestDialogProps) {
  const { user, getCurrentOrganizationId } = useAuth();
  const online = useOnlineStatus();
  const request = useRequestCohortExport();
  const intents = useCohortExportIntentKey();
  const [values, setValues] = useState<ExportRequestFormValues>({
    ...INITIAL_EXPORT_REQUEST_FORM,
    purpose: initialPurpose ?? '',
  });

  useEffect(() => {
    if (!open) {
      intents.reset(INTENT_SCOPE);
      request.reset();
      setValues({ ...INITIAL_EXPORT_REQUEST_FORM, purpose: initialPurpose ?? '' });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, initialPurpose]);

  const ctx = {
    organizationId: getCurrentOrganizationId(),
    requesterId: user?.id ?? null,
    online,
  };
  const valid = isExportRequestValid(values, ctx);

  const update = (patch: Partial<ExportRequestFormValues>) => {
    // A changed request is a new intent: never reuse a key for a different digest.
    intents.reset(INTENT_SCOPE);
    request.reset();
    setValues((v) => ({ ...v, ...patch }));
  };

  const submit = () => {
    const locale = typeof document === 'undefined' ? 'en' : document.documentElement.lang;
    const body = buildExportRequestBody(values, ctx, filters, locale, intents.get(INTENT_SCOPE));
    if (!body) return;
    request.mutate(body, {
      onSuccess: (job) => {
        intents.reset(INTENT_SCOPE);
        onRequested?.(job);
        onClose();
      },
    });
  };

  const filterEntries = Object.entries(filters);
  const error = request.error ? classifyCohortExportError(request.error, online) : null;

  return (
    <Dialog open={open} onClose={onClose} aria-labelledby="export-request-title" fullWidth maxWidth="sm">
      <DialogTitle id="export-request-title">{`Request export: ${source}`}</DialogTitle>
      <DialogContent sx={{ display: 'flex', flexDirection: 'column', gap: 2, pt: 1 }}>
        {!online && (
          <Alert severity="warning" role="alert">
            {COHORT_EXPORT_ERROR_MESSAGES.offline}
          </Alert>
        )}
        <TextField
          select
          required
          label="Purpose"
          value={values.purpose}
          onChange={(e) => update({ purpose: e.target.value as CohortExportPurpose })}
          helperText="Each purpose is a separate export with its own permission."
          sx={{ mt: 1 }}
        >
          {COHORT_EXPORT_PURPOSE_KEYS.map((key) => (
            <MenuItem key={key} value={key}>
              {COHORT_EXPORT_PURPOSE_LABELS[key]}
            </MenuItem>
          ))}
        </TextField>
        <TextField select required label="Format" value={values.format} onChange={() => undefined}>
          <MenuItem value="csv">CSV</MenuItem>
        </TextField>
        <Box>
          <Typography variant="subtitle2" component="h3">Filters</Typography>
          {filterEntries.length === 0 ? (
            <Typography variant="body2" color="text.secondary">
              No filters: every record you are allowed to see in this school.
            </Typography>
          ) : (
            <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1, mt: 0.5 }}>
              {filterEntries.map(([k, v]) => (
                <Chip key={k} label={`${k}: ${v}`} size="small" />
              ))}
            </Box>
          )}
        </Box>
        <Box>
          <Typography variant="subtitle2" component="h3">Recipient</Typography>
          <FormControlLabel
            sx={{ minHeight: 24 }}
            control={
              <Checkbox
                checked={values.recipientConfirmed}
                onChange={(e) => update({ recipientConfirmed: e.target.checked })}
                inputProps={{ 'aria-describedby': 'export-recipient-help' }}
              />
            }
            label="I confirm I am the recipient of this file"
          />
          <Typography id="export-recipient-help" variant="caption" color="text.secondary" component="p">
            Only you can download this export.
          </Typography>
        </Box>
        <Alert severity="info">{ROW_LIMIT_WARNING}</Alert>
        <ExportIrreversibilityNotice />
        {error && (
          <Alert severity="error" role="alert">
            {error.message}
          </Alert>
        )}
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose} sx={{ minHeight: 24, minWidth: 24 }}>
          Close
        </Button>
        <Button
          variant="contained"
          onClick={submit}
          disabled={!valid || request.isPending}
          sx={{ minHeight: 24, minWidth: 24 }}
        >
          {request.isPending ? 'Requesting…' : 'Generate'}
        </Button>
      </DialogActions>
    </Dialog>
  );
}

export default ExportRequestDialog;
