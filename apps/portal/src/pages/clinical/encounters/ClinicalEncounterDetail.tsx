/**
 * Clinician-only encounter detail (Feature 07, US-07.2). Shows the current
 * version and its attributable history; corrections are new versions made
 * against the version read (409 stale base opens the conflict dialog).
 * Every clinical value renders through the FR-012 helpers.
 */

import { useState } from 'react';
import { Link as RouterLink, useParams } from 'react-router-dom';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Divider from '@mui/material/Divider';
import Link from '@mui/material/Link';
import List from '@mui/material/List';
import ListItem from '@mui/material/ListItem';
import ListItemText from '@mui/material/ListItemText';
import Paper from '@mui/material/Paper';
import Typography from '@mui/material/Typography';
import EditNoteIcon from '@mui/icons-material/EditNote';
import { useClinicalEncounter } from '@/hooks/clinical/useClinicalEncounters';
import { useOnlineStatus } from '@/hooks/useOnlineStatus';
import { isClinicalOperationAdmitted } from '@/lib/clinical/clinical-release-gate';
import { clinicalPaths, isUuid } from '@/lib/clinical/clinical-paths';
import { ENCOUNTER_STATUS_LABELS, type ClinicalEncounter } from '@/lib/clinical/clinical-types';
import {
  NOT_RECORDED,
  UNKNOWN,
  clinicalMeasure,
  clinicalStatusLabel,
  clinicalText,
  clinicalYesNo,
} from '@/lib/clinical/clinical-unknown-state';
import {
  ClinicalLoading,
  ClinicalNotAvailable,
  ClinicalOnlineOnlyBanner,
  ClinicalReadFailure,
} from '@/lib/clinical/ClinicalStateViews';
import { CLINICAL_ERROR_COPY } from '@/lib/clinical/clinical-errors';
import EncounterCorrectionDialog from './EncounterCorrectionDialog';

export function encounterFields(encounter: ClinicalEncounter): Array<[string, string]> {
  return [
    ['Visit date', clinicalText(encounter.visit_date)],
    ['Visit time', clinicalText(encounter.visit_time)],
    ['Status', clinicalStatusLabel(encounter.status, ENCOUNTER_STATUS_LABELS)],
    ['Reason for visit', clinicalText(encounter.complaint)],
    ['Assessment', clinicalText(encounter.diagnosis)],
    ['Care given', clinicalText(encounter.treatment)],
    ['Temperature', clinicalMeasure(encounter.temperature, '°C')],
    ['Weight', clinicalMeasure(encounter.weight, 'kg')],
    ['Blood pressure', clinicalText(encounter.blood_pressure)],
    ['Referred to', clinicalText(encounter.referred_to)],
    [
      'Returned to class',
      clinicalYesNo(encounter.return_to_class, { yes: 'Yes', no: 'No' }),
    ],
    ['Notes', clinicalText(encounter.notes)],
  ];
}

export default function ClinicalEncounterDetail() {
  const { encounterId } = useParams<{ encounterId: string }>();
  const online = useOnlineStatus();
  const [correcting, setCorrecting] = useState(false);
  const readAdmitted = isClinicalOperationAdmitted('clinical-encounter-read');
  const correctAdmitted = isClinicalOperationAdmitted('clinical-encounter-correction');
  const validId = isUuid(encounterId);
  const query = useClinicalEncounter(validId ? encounterId : undefined);

  if (!readAdmitted) {
    return (
      <Box sx={{ p: 3 }}>
        <ClinicalNotAvailable />
      </Box>
    );
  }

  const back = (
    <Link component={RouterLink} to={clinicalPaths.encounters()} sx={{ minHeight: 48 }}>
      Back to visits
    </Link>
  );

  if (!validId) {
    return (
      <Box sx={{ p: 3, display: 'grid', gap: 2 }}>
        {back}
        <Typography role="status">{CLINICAL_ERROR_COPY.not_found}</Typography>
      </Box>
    );
  }

  return (
    <Box component="main" sx={{ p: { xs: 2, md: 3 }, display: 'grid', gap: 2 }}>
      {back}
      <ClinicalOnlineOnlyBanner online={online} />
      {query.isPending ? (
        <ClinicalLoading label="Loading visit" />
      ) : query.isError ? (
        <ClinicalReadFailure error={query.error} onRetry={() => void query.refetch()} />
      ) : (
        <>
          <Box
            sx={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              flexWrap: 'wrap',
              gap: 2,
            }}
          >
            <Box>
              <Typography variant="h4" component="h1">
                Clinical visit
              </Typography>
              <Typography color="text.secondary" sx={{ overflowWrap: 'anywhere' }}>
                {query.data.learner_name?.trim() ? query.data.learner_name : UNKNOWN} · Version{' '}
                {query.data.version_no ?? UNKNOWN}
              </Typography>
            </Box>
            {correctAdmitted && (
              <Button
                variant="outlined"
                startIcon={<EditNoteIcon />}
                onClick={() => setCorrecting(true)}
                disabled={!online}
                sx={{ minHeight: 48 }}
              >
                Correct this visit
              </Button>
            )}
          </Box>

          <Paper variant="outlined" sx={{ p: 2 }}>
            <Box
              component="dl"
              sx={{
                display: 'grid',
                gridTemplateColumns: { xs: '1fr', sm: 'minmax(10rem, 14rem) 1fr' },
                columnGap: 2,
                rowGap: 1,
                m: 0,
              }}
            >
              {encounterFields(query.data).map(([label, value]) => (
                <Box key={label} sx={{ display: 'contents' }}>
                  <Typography component="dt" sx={{ fontWeight: 600 }}>
                    {label}
                  </Typography>
                  <Typography component="dd" sx={{ m: 0, overflowWrap: 'anywhere' }}>
                    {value}
                  </Typography>
                </Box>
              ))}
            </Box>
          </Paper>

          <Paper variant="outlined" sx={{ p: 2 }}>
            <Typography variant="h6" component="h2">
              Version history
            </Typography>
            <Divider sx={{ my: 1 }} />
            {(query.data.versions ?? []).length === 0 ? (
              <Typography>{NOT_RECORDED}</Typography>
            ) : (
              <List dense aria-label="Version history">
                {(query.data.versions ?? []).map((version) => (
                  <ListItem key={version.version_no} disableGutters>
                    <ListItemText
                      primary={`Version ${version.version_no} · ${clinicalText(version.recorded_at)}`}
                      secondary={`By ${clinicalText(version.recorded_by)} · Reason: ${clinicalText(version.reason)}`}
                    />
                  </ListItem>
                ))}
              </List>
            )}
          </Paper>

          {correctAdmitted && (
            <EncounterCorrectionDialog
              open={correcting}
              encounter={query.data}
              reloading={query.isFetching}
              onClose={() => setCorrecting(false)}
            />
          )}
        </>
      )}
    </Box>
  );
}
