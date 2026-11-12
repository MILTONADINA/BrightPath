/**
 * FR-003 / FR-004 / US-49.2 report rendering. The frozen cohort's row count
 * is the approved denominator; nonrespondents and members without a field
 * grant stay inside it as their own categories and are never shown as
 * unemployed. No complete-population claim is rendered, salary is "Not
 * measured" (no approved salary collection), and suppressed cells carry no
 * number.
 */
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import LinearProgress from '@mui/material/LinearProgress';
import Typography from '@mui/material/Typography';
import type { AlumniEmploymentReport } from '@/lib/api/alumni-outcomes';
import { CountTable, PLATFORM_MIN_COHORT } from './CountTable';
import { formatDay } from './OutcomeStates';

const CATEGORY_LABELS: Record<string, string> = {
  EMPLOYED: 'Employed (record on file)',
  NONRESPONSE: 'Did not respond',
  GRANT_ABSENT: 'No consent to use employment data',
};

const PURPOSE_LABELS: Record<string, string> = { RESEARCH: 'Research', REGULATORY: 'Regulatory' };

/** Text label for the nonresponse bar (UX copy: "...did not respond..."). */
export function nonresponseSentence(report: AlumniEmploymentReport): string | null {
  const d = report.denominator;
  const cell = report.categories.find((c) => c.key === 'NONRESPONSE');
  if (d === null || d <= 0 || !cell || cell.suppressed || cell.count === null) return null;
  const pct = Math.round((cell.count / d) * 100);
  return `${cell.count} of ${d} did not respond (${pct}%). They stay in the denominator. Results may not represent them.`;
}

export function EmploymentReportBody({ report }: { report: AlumniEmploymentReport }) {
  const { cohort } = report;
  const nonresponse = report.categories.find((c) => c.key === 'NONRESPONSE');
  const sentence = nonresponseSentence(report);
  const nrPct =
    report.denominator && nonresponse && !nonresponse.suppressed && nonresponse.count !== null
      ? Math.round((nonresponse.count / report.denominator) * 100)
      : null;

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
      <Box component="dl" sx={{ m: 0, display: 'grid', gridTemplateColumns: { xs: '1fr', md: '160px 1fr' }, gap: 0.5 }}>
        <Box component="dt" sx={{ color: 'text.secondary' }}>Cohort</Box>
        <Box component="dd" sx={{ m: 0 }}>{PURPOSE_LABELS[cohort.purpose] ?? cohort.purpose} cohort {cohort.id}</Box>
        <Box component="dt" sx={{ color: 'text.secondary' }}>Period</Box>
        <Box component="dd" sx={{ m: 0 }}>{formatDay(cohort.period_start)} to {formatDay(cohort.period_end)}</Box>
        <Box component="dt" sx={{ color: 'text.secondary' }}>Provenance</Box>
        <Box component="dd" sx={{ m: 0 }}>{cohort.provenance_ref}</Box>
        <Box component="dt" sx={{ color: 'text.secondary' }}>Denominator</Box>
        <Box component="dd" sx={{ m: 0 }}>
          {report.denominator === null ? `Hidden (fewer than ${PLATFORM_MIN_COHORT} people)` : `${report.denominator} people in the approved cohort`}
        </Box>
      </Box>

      <Alert severity="info" variant="outlined" role="note">
        <strong>Selection bias:</strong> {cohort.selection_bias_note}
      </Alert>

      {report.coverage === 'SUPPRESSED' ? (
        <Alert severity="info" role="status">
          Hidden: this cohort has fewer than {PLATFORM_MIN_COHORT} people, so no figure is shown.
        </Alert>
      ) : (
        <>
          <Box>
            <Typography component="h3" variant="subtitle1" sx={{ fontWeight: 600 }}>Nonresponse</Typography>
            {nrPct !== null ? (
              <>
                <LinearProgress
                  variant="determinate"
                  value={nrPct}
                  aria-label={`Nonresponse ${nrPct}% of the approved denominator`}
                  sx={{ height: 12, borderRadius: 1, my: 1 }}
                />
                <Typography variant="body2">{sentence}</Typography>
              </>
            ) : (
              <Typography variant="body2">
                Nonresponse: Hidden (fewer than {PLATFORM_MIN_COHORT} people or protecting a small group).
              </Typography>
            )}
            <Typography variant="body2" color="text.secondary">
              Nonresponse is never counted as unemployment.
            </Typography>
          </Box>
          <CountTable
            caption="Employment status (approved denominator)"
            keyHeader="Category"
            cells={report.categories}
            denominator={report.denominator}
            labelFor={(k) => CATEGORY_LABELS[k] ?? k}
          />
          {report.industries.length > 0 ? (
            <CountTable
              caption="Industries (separately consented field)"
              keyHeader="Industry"
              cells={report.industries}
              denominator={report.denominator}
            />
          ) : (
            <Typography variant="body2" color="text.secondary">
              Industries: no figure is shown (no consented industry data, or the group is too small).
            </Typography>
          )}
          {report.coverage === 'PARTIAL' && (
            <Typography variant="body2" color="text.secondary">
              Coverage is partial: these results describe the respondents with consent, not every alumnus.
            </Typography>
          )}
        </>
      )}

      <Alert severity="info" variant="outlined" role="note" data-testid="salary-not-measured">
        Salary: Not measured. No approved salary collection exists, so no salary figure is published.
      </Alert>
    </Box>
  );
}
