/**
 * US-86.3 absence excuses (staff). Opening an excuse reads the operational
 * outcome only (GET /excuses/:id); restricted evidence is a separate,
 * explicit reviewer action inside ExcuseReview.
 */
import { useEffect, useState, type FormEvent } from 'react';
import { Box, Button, Stack, TextField, Typography } from '@mui/material';
import { caseworkApi, type CaseworkExcuseOutcome } from '@/lib/api/tertiary-attendance-casework-api';
import {
  CaseworkEmpty,
  CaseworkError,
  CaseworkSkeleton,
  PanelSection,
} from './CaseworkStates';
import { isUuid, useCaseworkAction } from './CaseworkStates.helpers';
import { ExcuseRequestForm } from './ExcuseRequestForm';
import { ExcuseReview } from './ExcuseReview';
import { t } from './casework-messages';

export interface ExcusesPanelProps {
  /** Optional excuse to open on mount. */
  initialExcuseId?: string;
}

export function ExcusesPanel({ initialExcuseId }: ExcusesPanelProps = {}) {
  const [lookup, setLookup] = useState(initialExcuseId ?? '');
  const [requesting, setRequesting] = useState(false);
  const load = useCaseworkAction<CaseworkExcuseOutcome>();

  async function openExcuse(id: string) {
    setRequesting(false);
    await load.run(() => caseworkApi.excuseOutcome(id));
  }

  useEffect(() => {
    if (initialExcuseId && isUuid(initialExcuseId)) void openExcuse(initialExcuseId.trim());
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialExcuseId]);

  function submitLookup(e: FormEvent) {
    e.preventDefault();
    if (isUuid(lookup)) void openExcuse(lookup.trim());
  }

  const outcome = load.result;

  return (
    <Stack spacing={2} data-testid="excuses-panel">
      <Typography variant="h2" sx={{ fontSize: '1.4rem', fontWeight: 600 }}>{t('excuse.title')}</Typography>
      <Box component="form" onSubmit={submitLookup} aria-label={t('excuse.lookup')}>
        <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1}>
          <TextField label="Excuse reference" value={lookup} onChange={(e) => setLookup(e.target.value)}
            error={lookup !== '' && !isUuid(lookup)}
            helperText={lookup !== '' && !isUuid(lookup) ? 'Enter a full excuse reference.' : ' '} sx={{ flex: 1 }} />
          <Button type="submit" variant="outlined" disabled={!isUuid(lookup) || load.pending} sx={{ minHeight: 48, alignSelf: 'flex-start' }}>
            {t('excuse.lookup')}
          </Button>
          <Button variant="contained" onClick={() => { load.reset(); setRequesting(true); }} sx={{ minHeight: 48, alignSelf: 'flex-start' }}>
            {t('excuse.request')}
          </Button>
        </Stack>
      </Box>

      {requesting && (
        <PanelSection title={t('excuse.request')}>
          <ExcuseRequestForm onRequested={(o) => { setRequesting(false); setLookup(o.id); load.setResult(o); }} />
        </PanelSection>
      )}

      {load.pending && <CaseworkSkeleton />}
      {!load.pending && load.error && <CaseworkError error={load.error} />}
      {!load.pending && !load.error && !outcome && !requesting && <CaseworkEmpty message={t('excuse.empty')} />}
      {!load.pending && outcome && (
        <PanelSection title={`Excuse ${outcome.id}`}>
          <ExcuseReview outcome={outcome} onChange={(o) => load.setResult(o)} />
        </PanelSection>
      )}
    </Stack>
  );
}
