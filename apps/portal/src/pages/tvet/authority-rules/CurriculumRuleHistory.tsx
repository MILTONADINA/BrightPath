/**
 * Feature 62 FR-008: version history of one programme's curriculum rule
 * (duration, credit, grading, practical, attachment). Values are shown only
 * as stored in each version; no example value is ever displayed as a default.
 */
import { useQuery } from '@tanstack/react-query';
import Alert from '@mui/material/Alert';
import CircularProgress from '@mui/material/CircularProgress';
import Table from '@mui/material/Table';
import TableBody from '@mui/material/TableBody';
import TableCell from '@mui/material/TableCell';
import TableContainer from '@mui/material/TableContainer';
import TableHead from '@mui/material/TableHead';
import TableRow from '@mui/material/TableRow';
import Paper from '@mui/material/Paper';
import {
  authorityRulesErrorMessage,
  fetchCurriculumRuleVersions,
  type CurriculumRuleVersion,
} from './authorityRulesApi';

function gradingText(v: CurriculumRuleVersion): string {
  const bands = v.grading.bands
    .map((b) => `${b.label} ${b.minimum}-${b.maximum}${b.passing ? '' : ' (not passing)'}`)
    .join('; ');
  return `${v.grading.scale_name}: ${bands}`;
}

const practicalText = (v: CurriculumRuleVersion): string =>
  v.practical.required ? `Required, ${v.practical.minimum_hours} hours` : 'Not required';

const attachmentText = (v: CurriculumRuleVersion): string =>
  v.attachment.required ? `Required, ${v.attachment.minimum_weeks} weeks` : 'Not required';

interface Props {
  organizationId: string;
  programmeId: string;
}

export function CurriculumRuleHistory({ organizationId, programmeId }: Props) {
  const query = useQuery({
    queryKey: ['authority-rules', 'curriculum-rules', organizationId, programmeId],
    queryFn: () => fetchCurriculumRuleVersions(programmeId, { organizationId }),
  });

  if (query.isLoading) {
    return <CircularProgress size={24} aria-label="Loading curriculum rules" />;
  }
  if (query.isError) {
    return <Alert severity="error">{authorityRulesErrorMessage(query.error)}</Alert>;
  }
  const versions = query.data?.items ?? [];
  if (versions.length === 0) {
    return (
      <Alert severity="warning">
        This programme has no curriculum rule version. Duration, credit, grading, practical and
        attachment rules are not assumed.
      </Alert>
    );
  }
  return (
    <TableContainer component={Paper} variant="outlined">
      <Table size="small" aria-label="Curriculum rule versions">
        <TableHead>
          <TableRow>
            <TableCell>Version</TableCell>
            <TableCell>Duration</TableCell>
            <TableCell>Credit</TableCell>
            <TableCell>Grading</TableCell>
            <TableCell>Practical</TableCell>
            <TableCell>Attachment</TableCell>
            <TableCell>Source</TableCell>
          </TableRow>
        </TableHead>
        <TableBody>
          {versions.map((v) => (
            <TableRow key={v.id}>
              <TableCell>{v.version_no}</TableCell>
              <TableCell>
                {v.duration.value} {v.duration.unit}
              </TableCell>
              <TableCell>
                {v.credit.total_required} {v.credit.unit_label} ({v.credit.system})
              </TableCell>
              <TableCell>{gradingText(v)}</TableCell>
              <TableCell>{practicalText(v)}</TableCell>
              <TableCell>{attachmentText(v)}</TableCell>
              <TableCell>{v.source_document_ref}</TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </TableContainer>
  );
}
