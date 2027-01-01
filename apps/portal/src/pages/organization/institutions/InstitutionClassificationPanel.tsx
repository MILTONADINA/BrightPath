import { useCallback, useEffect, useState } from 'react';
import { Box, Button, List, ListItem, ListItemText, MenuItem, Stack, TextField, Typography } from '@mui/material';
import {
  INSTITUTION_TYPES,
  INSTITUTION_TYPE_LABELS,
  type InstitutionType,
  type TaxonomyVersion,
  latestTaxonomyDraft,
  listTaxonomyVersions,
  publishDraft,
  saveTaxonomyDraft,
} from './institutionsApi';
import { type InstitutionErrorState, institutionErrorState } from './institutionErrors';
import { InstitutionStateNotice } from './InstitutionStateNotice';
import { DraftReview } from './DraftReview';
import { useDraftAct } from './useDraftAct';
import { TYPE_NOTE } from './InstitutionSetupWizard';

/** The school's classification: one person drafts, another publishes. */
export function InstitutionClassificationPanel({ organizationId }: { organizationId: string }) {
  const [versions, setVersions] = useState<TaxonomyVersion[]>([]);
  const [versionsState, setVersionsState] = useState<InstitutionErrorState | null>(null);
  const [type, setType] = useState<InstitutionType | ''>('');
  const [label, setLabel] = useState('');

  const loadVersions = useCallback(async () => {
    try {
      setVersions((await listTaxonomyVersions(organizationId)).items);
      setVersionsState(null);
    } catch (error) {
      setVersionsState(institutionErrorState(error));
    }
  }, [organizationId]);

  useEffect(() => {
    void loadVersions();
  }, [loadVersions]);

  const { latest, loadState, failure, busy, act } = useDraftAct(organizationId, latestTaxonomyDraft, loadVersions);

  const save = () => {
    if (!latest || type === '') return;
    const body = {
      base_version_no: latest.current_version_no,
      institution_type: type,
      ...(label.trim() ? { local_label: label.trim() } : {}),
    };
    void act('taxonomy.draft', body, (intent) => saveTaxonomyDraft(organizationId, body, intent));
  };

  const draft = latest?.draft ?? null;

  return (
    <Box component="section" aria-labelledby="classification-title" sx={{ maxWidth: 720, mb: 4 }}>
      <Typography id="classification-title" variant="h5" component="h2" sx={{ mb: 1 }}>
        Institution classification
      </Typography>
      {failure && <Box sx={{ mb: 2 }}><InstitutionStateNotice state={failure} /></Box>}
      {loadState && <InstitutionStateNotice state={loadState} />}
      {latest && (
        <Stack spacing={2} alignItems="flex-start">
          <TextField select fullWidth label="Classification" value={type} onChange={(e) => setType(e.target.value as InstitutionType)} helperText={TYPE_NOTE}>
            {INSTITUTION_TYPES.map((t) => (
              <MenuItem key={t} value={t}>{INSTITUTION_TYPE_LABELS[t]}</MenuItem>
            ))}
          </TextField>
          <TextField fullWidth label="Local name (optional)" value={label} onChange={(e) => setLabel(e.target.value)} inputProps={{ maxLength: 120 }} />
          <Button variant="contained" onClick={save} disabled={busy || type === ''}>Save classification draft</Button>
        </Stack>
      )}
      {draft && (
        <DraftReview
          rows={[
            ['Classification', INSTITUTION_TYPE_LABELS[draft.institution_type]],
            ['Local name', draft.local_label ?? 'None'],
          ]}
          busy={busy}
          onPublish={() => {
            void act('taxonomy.publish', [draft.id, draft.draft_no], (intent) =>
              publishDraft(organizationId, 'taxonomy-publications', draft, intent),
            );
          }}
        />
      )}
      {versionsState ? (
        <InstitutionStateNotice state={versionsState} />
      ) : (
        <List dense aria-label="Classification versions">
          {versions.map((v) => (
            <ListItem key={v.id} disableGutters>
              <ListItemText primary={`Version ${v.version_no}: ${INSTITUTION_TYPE_LABELS[v.institution_type]}`} secondary={v.local_label} />
            </ListItem>
          ))}
        </List>
      )}
    </Box>
  );
}
