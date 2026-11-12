/**
 * Competency Assessments (feature 91).
 *
 * New assessments are recorded through the attempt and component-outcome
 * flow (CompetencyAssessmentDialog). The legacy assessment list stays visible
 * READ-ONLY as history: its stored overall results came from a hard-coded
 * both-competent rule and a failure default, so they are shown as unverified
 * legacy values and are never counted as competent or not-yet-competent here
 * (FR-001, FR-002, FR-008). A missing legacy value is "Not recorded", never a
 * failure. Nothing on this page derives or sends an overall result.
 *
 * Feature 62 FR-007: the certification decision is bound to the selected
 * regulator authority version and programme rule; no regulator is
 * pre-selected, no composition is assumed and the page shows
 * AUTHORITY_REQUIRED until an exact authority rule governs.
 */
import { useState } from 'react';
import AddIcon from '@mui/icons-material/Add';
import SearchIcon from '@mui/icons-material/Search';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Card from '@mui/material/Card';
import CardContent from '@mui/material/CardContent';
import Chip from '@mui/material/Chip';
import InputAdornment from '@mui/material/InputAdornment';
import Skeleton from '@mui/material/Skeleton';
import Table from '@mui/material/Table';
import TableBody from '@mui/material/TableBody';
import TableCell from '@mui/material/TableCell';
import TableContainer from '@mui/material/TableContainer';
import TableHead from '@mui/material/TableHead';
import TableRow from '@mui/material/TableRow';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import { EmptyState } from '@/components/shared/EmptyState';
import { ErrorState } from '@/components/shared/ErrorState';
import { PageHeader } from '@/components/shared/PageHeader';
import { useCompetencyAssessments } from '@/hooks/useTvet';
import type { CompetencyAssessment } from '@/hooks/useTvet/types';
import { formatDbDate } from '@/lib/db-calendar-date';
import { CompetencyAssessmentDialog } from './CompetencyAssessmentDialog';
import { describeCompetencyRefusal } from './competency-attempts/competency-copy';
import { useAuth } from '@/contexts/AuthContext';
import { usePrograms } from '@/hooks/useAcademicData';
import {
  CertificationAuthorityPanel, CertificationText, useCertificationBinding,
  type CertificationSelection,
} from './competency-certification-panel';

/**
 * GET /tvet/assessments returns each row with the RAW competency_units relation,
 * whose columns are `unit_title`/`unit_code` (schema) — not the normalized
 * title/code the CompetencyUnit type declares. Read the raw column with a
 * fallback so the table cell and the search filter resolve instead of "Unknown".
 */
const unitTitle = (a: CompetencyAssessment): string =>
  (a.competency_units as { unit_title?: string; title?: string } | undefined)?.unit_title ??
  a.competency_units?.title ??
  '';

/** A legacy stored value shown verbatim; an absent value is never a failure. */
function LegacyValue({ value }: { value: string | null | undefined }) {
  if (value === null || value === undefined || value === '') {
    return <Typography variant="body2" color="text.secondary">Not recorded</Typography>;
  }
  return <Typography variant="body2">{value}</Typography>;
}

export default function CompetencyAssessments() {
  const [searchQuery, setSearchQuery] = useState('');
  const [isCreateDialogOpen, setIsCreateDialogOpen] = useState(false);
  const { data: assessments, isLoading, error, refetch } = useCompetencyAssessments();
  const organizationId = useAuth().getCurrentOrganizationId();
  const { data: programs } = usePrograms();
  // No programme or regulator is pre-selected (FR-007).
  const [selection, setSelection] = useState<CertificationSelection>({ programmeId: null, regulator: null });
  const binding = useCertificationBinding(organizationId, selection);

  const query = searchQuery.toLowerCase();
  const filteredAssessments = (assessments ?? []).filter(
    (assessment) =>
      assessment.students?.first_name?.toLowerCase().includes(query) ||
      assessment.students?.last_name?.toLowerCase().includes(query) ||
      unitTitle(assessment).toLowerCase().includes(query),
  );

  const header = (
    <>
      <PageHeader
        title="Competency Assessments"
        description="Open attempts and record component outcomes under each unit's rule"
      />
      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 2, flexWrap: 'wrap' }}>
        <TextField
          size="small"
          placeholder="Search by learner or unit..."
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          sx={{ flex: 1, maxWidth: '24rem' }}
          slotProps={{
            input: {
              startAdornment: (
                <InputAdornment position="start">
                  <SearchIcon fontSize="small" />
                </InputAdornment>
              ),
            },
            htmlInput: { 'aria-label': 'Search legacy assessments' },
          }}
        />
        <Button variant="contained" startIcon={<AddIcon />} onClick={() => setIsCreateDialogOpen(true)}>
          Record Assessment
        </Button>
      </Box>
    </>
  );

  const dialog = (
    <CompetencyAssessmentDialog open={isCreateDialogOpen} onOpenChange={setIsCreateDialogOpen} />
  );

  if (isLoading) {
    return (
      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
        {header}
        <Skeleton variant="rounded" height={240} aria-label="Loading assessments" />
        {dialog}
      </Box>
    );
  }

  if (error) {
    const refusal = describeCompetencyRefusal(error);
    return (
      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
        {header}
        {refusal.kind === 'denied' ? (
          <Alert severity="error">{refusal.message}</Alert>
        ) : (
          <ErrorState
            error={error}
            title="Failed to load"
            message="The legacy assessment records could not be loaded."
            retry={() => void refetch()}
          />
        )}
        {dialog}
      </Box>
    );
  }

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      {header}

      <Alert severity="info">
        Records below were created by the earlier assessment form. Their results are legacy and unverified: they are
        not counted as competent or not yet competent, and they do not count towards progress or awards.
      </Alert>

      <Card variant="outlined">
        <CardContent>
          <Typography variant="body2" color="text.secondary">Legacy records (unverified)</Typography>
          <Typography variant="h5" component="p" sx={{ fontWeight: 700 }}>{assessments?.length ?? 0}</Typography>
        </CardContent>
      </Card>

      <Card variant="outlined">
        <CardContent>
          <Typography variant="body2" color="text.secondary" sx={{ mb: 1 }}>Certification authority</Typography>
          <CertificationAuthorityPanel
            organizationId={organizationId}
            programmes={programs?.map((p) => ({ id: p.id, name: p.name })) ?? []}
            selection={selection}
            onSelectionChange={setSelection}
            binding={binding}
          />
        </CardContent>
      </Card>

      <Card variant="outlined">
        <CardContent>
          <Typography variant="h6" component="h2" sx={{ mb: 2 }}>Legacy assessment records (read-only)</Typography>
          {filteredAssessments.length > 0 ? (
            <TableContainer>
              <Table size="small" aria-label="Legacy assessment records">
                <TableHead>
                  <TableRow>
                    <TableCell>Learner</TableCell>
                    <TableCell>Competency unit</TableCell>
                    <TableCell>Theory (legacy)</TableCell>
                    <TableCell>Practical (legacy)</TableCell>
                    <TableCell>Stored result</TableCell>
                    <TableCell>Certification</TableCell>
                    <TableCell>Date</TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {filteredAssessments.map((assessment) => (
                    <TableRow key={assessment.id}>
                      <TableCell sx={{ fontWeight: 500 }}>
                        {assessment.students?.first_name} {assessment.students?.last_name}
                      </TableCell>
                      <TableCell>{unitTitle(assessment) || 'Unknown'}</TableCell>
                      <TableCell><LegacyValue value={assessment.theory_result} /></TableCell>
                      <TableCell><LegacyValue value={assessment.practical_result} /></TableCell>
                      <TableCell>
                        {assessment.overall_result ? (
                          <Chip size="small" variant="outlined" label={`${assessment.overall_result} (unverified)`} />
                        ) : (
                          <LegacyValue value={null} />
                        )}
                      </TableCell>
                      <TableCell><CertificationText binding={binding} /></TableCell>
                      <TableCell>
                        {assessment.assessment_date ? formatDbDate(assessment.assessment_date, 'MMM d, yyyy') : 'N/A'}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </TableContainer>
          ) : (
            <EmptyState
              icon={SearchIcon}
              title={searchQuery ? 'No matching legacy records' : 'No legacy assessment records'}
              description="New assessments are recorded as attempts with component outcomes."
              actionLabel="Record Assessment"
              onAction={() => setIsCreateDialogOpen(true)}
            />
          )}
        </CardContent>
      </Card>

      {dialog}
    </Box>
  );
}
