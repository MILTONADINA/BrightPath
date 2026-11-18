/**
 * BPB-ALUMNI-PROFILE-CONSENT US-50.2 (FR-011, FR-012, FR-013) — staff alumni
 * record consent view (Screen Requirements: "Staff alumni record").
 *
 * Header with identity and award associations (read-only labels from the
 * academic authority, never a mutable copy), then the Grants, Directory,
 * Fields and Free text panels. Every panel has its own loading, denied,
 * unavailable and error state; offline replaces the whole view because the
 * record is online-only and nothing is saved locally.
 *
 * Read-only: staff cannot toggle an alumnus's grants, and the directory
 * administration actions (eligible, suspend, correct) are not rendered
 * because no backend capability grants them (deny by default).
 */
import { useMemo } from 'react';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import List from '@mui/material/List';
import ListItem from '@mui/material/ListItem';
import Typography from '@mui/material/Typography';
import CloudOffOutlinedIcon from '@mui/icons-material/CloudOffOutlined';
import { useAlumniConsent } from '@/hooks/useAlumniConsent';
import { classifyAlumniConsentError, type AlumniConsentAward } from '@/lib/api/alumni-consent';
import { AlumniConsentSection } from './AlumniConsentSection';
import { AlumniConsentGrantsList, AlumniDirectoryStatusBlock } from './AlumniConsentGrantsPanel';
import { AlumniConsentFieldsTable } from './AlumniConsentFieldsPanel';
import { AlumniConsentFreeText } from './AlumniConsentFreeTextPanel';
import { DENIED_COPY, ERROR_COPY, OFFLINE_COPY, buildFieldRows } from './alumni-consent-view-model';

function AwardList({ awards }: { awards: AlumniConsentAward[] }) {
  if (awards.length === 0) {
    return (
      <Typography variant="body2" color="text.secondary">
        No award associations. No graduation label is shown without one.
      </Typography>
    );
  }
  return (
    <List dense disablePadding aria-label="Award associations">
      {awards.map((award) => (
        <ListItem key={award.id || `${award.award_ref}:${award.award_version}`} disableGutters>
          <Typography variant="body2">
            {award.projection ? (
              <>
                <Box component="span" sx={{ fontWeight: 500 }}>
                  {award.projection.label}
                </Box>
                {award.projection.issued_period && ` (${award.projection.issued_period})`}
              </>
            ) : (
              <Box component="span" sx={{ color: 'text.secondary' }}>
                Award label unavailable from the academic record
              </Box>
            )}
          </Typography>
        </ListItem>
      ))}
    </List>
  );
}

export function AlumniConsentRecordView({ alumniId }: { alumniId: string }) {
  const { online, record, grantStates, history, awards } = useAlumniConsent(alumniId);

  const staffVisible = useMemo(
    () => new Set(record.data?.staff_visible_fields ?? []),
    [record.data],
  );
  const fieldRows = useMemo(
    () => buildFieldRows(history.data?.visibility ?? [], staffVisible, new Date()),
    [history.data, staffVisible],
  );

  if (!online) {
    return (
      <Alert severity="warning" icon={<CloudOffOutlinedIcon aria-hidden="true" />} role="status">
        {OFFLINE_COPY}
      </Alert>
    );
  }

  let grantsUnavailable: string | null = null;
  if (history.isError) {
    grantsUnavailable = classifyAlumniConsentError(history.error) === 'error' ? ERROR_COPY : DENIED_COPY;
  } else if (!history.isSuccess) {
    grantsUnavailable = history.fetchStatus === 'idle' ? DENIED_COPY : 'Loading recorded grants…';
  }

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }} data-testid="alumni-consent-record">
      <AlumniConsentSection id="alumni-consent-identity" title="Alumnus" query={record}>
        {(data) => (
          <Typography variant="body1" dir="auto" sx={{ fontWeight: 600, unicodeBidi: 'isolate' }}>
            {data.full_name ?? 'Name not shared with staff'}
          </Typography>
        )}
      </AlumniConsentSection>

      <AlumniConsentSection id="alumni-consent-awards" title="Award associations" query={awards}>
        {(data) => <AwardList awards={data} />}
      </AlumniConsentSection>

      <AlumniConsentSection id="alumni-consent-grants" title="Grants" query={grantStates}>
        {(data) => (
          <>
            <Typography variant="body2" color="text.secondary">
              Only the alumnus can grant or withdraw these. Nothing is shared until they choose to share it.
            </Typography>
            <AlumniConsentGrantsList states={data} />
          </>
        )}
      </AlumniConsentSection>

      <AlumniConsentSection id="alumni-consent-directory" title="Directory" query={grantStates}>
        {(data) => (
          <AlumniDirectoryStatusBlock states={data} history={history.isSuccess ? history.data.directory : null} />
        )}
      </AlumniConsentSection>

      <AlumniConsentSection id="alumni-consent-fields" title="Fields" query={record}>
        {() => <AlumniConsentFieldsTable rows={fieldRows} grantsUnavailable={grantsUnavailable} />}
      </AlumniConsentSection>

      <AlumniConsentSection id="alumni-consent-free-text" title="Biography and achievements" query={record}>
        {(data) => <AlumniConsentFreeText record={data} />}
      </AlumniConsentSection>
    </Box>
  );
}
