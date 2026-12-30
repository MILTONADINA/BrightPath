import Box from '@mui/material/Box';
import Table from '@mui/material/Table';
import TableBody from '@mui/material/TableBody';
import TableCell from '@mui/material/TableCell';
import TableContainer from '@mui/material/TableContainer';
import TableHead from '@mui/material/TableHead';
import TableRow from '@mui/material/TableRow';
import Typography from '@mui/material/Typography';
import type { AttributedReportRow } from '@/lib/api/tenant-isolation-reports';

/**
 * Feature 01 FR-020 and FR-023: one row per assessment from the assessment-mean-scores
 * projection. Every figure is the server's string or count; nothing is
 * calculated here, and a mean the server withholds says why.
 */
const WITHHELD: Readonly<Record<string, string>> = {
  MIXED_MAXIMUM: 'Not shown: maximum marks differ',
  NO_ENTERED_VALUE: 'Not shown: no score entered',
};

function text(value: unknown): string {
  return typeof value === 'string' || typeof value === 'number' ? String(value) : '-';
}

function meanText(detail: Record<string, unknown>): string {
  if (typeof detail.mean_score === 'string') return detail.mean_score;
  return WITHHELD[String(detail.mean_status)] ?? 'Not shown';
}

/** FR-023: the department's own figure, its withheld reason, or a dash for no department. */
function departmentMean(detail: Record<string, unknown>): string {
  if (typeof detail.department_mean_score === 'string') return detail.department_mean_score;
  if (detail.department_mean_status == null) return '-';
  return WITHHELD[String(detail.department_mean_status)] ?? 'Not shown';
}

export function MeanScoreTable({ rows }: { rows: readonly AttributedReportRow[] }) {
  return (
    <Box>
      <Typography variant="body2" sx={{ color: 'text.secondary', mb: 1 }}>
        Mean of the entered, currently published scores, rounded half-up to two decimals. It is not a grade or a pass
        rate.
      </Typography>
      <TableContainer>
        <Table size="small" aria-label="Mean scores by assessment">
          <TableHead>
            <TableRow>
              <TableCell scope="col">Source school</TableCell>
              <TableCell scope="col">Assessment</TableCell>
              <TableCell scope="col">Subject</TableCell>
              <TableCell scope="col" align="right">
                Mean score
              </TableCell>
              <TableCell scope="col" align="right">
                Out of
              </TableCell>
              <TableCell scope="col" align="right">
                Scored
              </TableCell>
              <TableCell scope="col" align="right">
                Not entered
              </TableCell>
              <TableCell scope="col">Department</TableCell>
              <TableCell scope="col" align="right">
                Department mean
              </TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {rows.map((row) => (
              <TableRow key={row.id} data-row-id={row.id}>
                <TableCell>{row.source_organization_id}</TableCell>
                <TableCell>{text(row.detail.assessment_name)}</TableCell>
                <TableCell>{text(row.detail.subject_name)}</TableCell>
                <TableCell align="right">{meanText(row.detail)}</TableCell>
                <TableCell align="right">{text(row.detail.max_value)}</TableCell>
                <TableCell align="right">{text(row.detail.scored_count)}</TableCell>
                <TableCell align="right">{text(row.detail.not_entered_count)}</TableCell>
                <TableCell>{text(row.detail.department_name)}</TableCell>
                <TableCell align="right">{departmentMean(row.detail)}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </TableContainer>
    </Box>
  );
}
