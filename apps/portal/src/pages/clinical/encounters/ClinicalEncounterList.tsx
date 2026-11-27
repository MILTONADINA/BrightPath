/**
 * Clinician-only encounter list (Feature 07, US-07.2; Screen Requirements:
 * loading, empty "No visits recorded", error with retry, denied, release
 * disabled). Unknown values render through the FR-012 helpers.
 */

import { useState } from 'react';
import { Link as RouterLink } from 'react-router-dom';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Link from '@mui/material/Link';
import Paper from '@mui/material/Paper';
import Table from '@mui/material/Table';
import TableBody from '@mui/material/TableBody';
import TableCell from '@mui/material/TableCell';
import TableContainer from '@mui/material/TableContainer';
import TableHead from '@mui/material/TableHead';
import TableRow from '@mui/material/TableRow';
import Typography from '@mui/material/Typography';
import AddIcon from '@mui/icons-material/Add';
import { useClinicalEncounterList } from '@/hooks/clinical/useClinicalEncounters';
import { useOnlineStatus } from '@/hooks/useOnlineStatus';
import { isClinicalOperationAdmitted } from '@/lib/clinical/clinical-release-gate';
import { clinicalPaths } from '@/lib/clinical/clinical-paths';
import { ENCOUNTER_STATUS_LABELS } from '@/lib/clinical/clinical-types';
import {
  UNKNOWN,
  clinicalStatusLabel,
  clinicalText,
} from '@/lib/clinical/clinical-unknown-state';
import {
  ClinicalEmpty,
  ClinicalLoading,
  ClinicalNotAvailable,
  ClinicalOnlineOnlyBanner,
  ClinicalReadFailure,
} from '@/lib/clinical/ClinicalStateViews';
import EncounterRecordDialog from './EncounterRecordDialog';

export const NO_VISITS_COPY = 'No visits recorded';

export default function ClinicalEncounterList() {
  const online = useOnlineStatus();
  const [recordOpen, setRecordOpen] = useState(false);
  const readAdmitted = isClinicalOperationAdmitted('clinical-encounter-read');
  const recordAdmitted = isClinicalOperationAdmitted('clinical-encounter-record');
  const list = useClinicalEncounterList();

  if (!readAdmitted) {
    return (
      <Box sx={{ p: 3 }}>
        <ClinicalNotAvailable />
      </Box>
    );
  }

  const encounters = list.data?.pages.flatMap((page) => page.items) ?? [];

  return (
    <Box component="main" sx={{ p: { xs: 2, md: 3 }, display: 'grid', gap: 2 }}>
      <Box
        sx={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: 2,
        }}
      >
        <Typography variant="h4" component="h1">
          Clinical visits
        </Typography>
        {recordAdmitted && (
          <Button
            variant="contained"
            startIcon={<AddIcon />}
            onClick={() => setRecordOpen(true)}
            disabled={!online}
            sx={{ minHeight: 48 }}
          >
            Record visit
          </Button>
        )}
      </Box>

      <ClinicalOnlineOnlyBanner online={online} />

      {list.isPending ? (
        <ClinicalLoading label="Loading visits" />
      ) : list.isError ? (
        <ClinicalReadFailure error={list.error} onRetry={() => void list.refetch()} />
      ) : encounters.length === 0 ? (
        <ClinicalEmpty message={NO_VISITS_COPY} />
      ) : (
        <TableContainer component={Paper} variant="outlined">
          <Table aria-label="Clinical visits">
            <TableHead>
              <TableRow>
                <TableCell>Date</TableCell>
                <TableCell>Learner</TableCell>
                <TableCell>Reason for visit</TableCell>
                <TableCell>Status</TableCell>
                <TableCell>Version</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {encounters.map((encounter) => (
                <TableRow key={encounter.id} hover>
                  <TableCell>
                    <Link
                      component={RouterLink}
                      to={clinicalPaths.encounterDetail(encounter.id)}
                      sx={{ display: 'inline-flex', minHeight: 48, alignItems: 'center' }}
                    >
                      {clinicalText(encounter.visit_date)}
                    </Link>
                  </TableCell>
                  <TableCell sx={{ overflowWrap: 'anywhere' }}>
                    {encounter.learner_name?.trim() ? encounter.learner_name : UNKNOWN}
                  </TableCell>
                  <TableCell sx={{ overflowWrap: 'anywhere' }}>
                    {clinicalText(encounter.complaint)}
                  </TableCell>
                  <TableCell>
                    {clinicalStatusLabel(encounter.status, ENCOUNTER_STATUS_LABELS)}
                  </TableCell>
                  <TableCell>{encounter.version_no ?? UNKNOWN}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TableContainer>
      )}

      {list.hasNextPage && (
        <Box sx={{ display: 'flex', justifyContent: 'center' }}>
          <Button
            onClick={() => void list.fetchNextPage()}
            disabled={list.isFetchingNextPage || !online}
            sx={{ minHeight: 48 }}
          >
            {list.isFetchingNextPage ? 'Loading…' : 'Load more visits'}
          </Button>
        </Box>
      )}

      {recordAdmitted && (
        <EncounterRecordDialog open={recordOpen} onClose={() => setRecordOpen(false)} />
      )}
    </Box>
  );
}
