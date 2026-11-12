/**
 * features/feature-62 FR-008 (BP-BLUEPRINT-0500-001) on the department-chair
 * Course Overview tab: the programme's own versioned curriculum rule
 * (duration, credit, grading, practical, attachment). A programme outside the
 * example duration or grade scale is governed by its own rule; when a
 * programme has no rule version the panel says so and shows NO example or
 * fallback value. Version history reuses the authority-rules screen component.
 */
import { useQuery } from '@tanstack/react-query';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import CircularProgress from '@mui/material/CircularProgress';
import Typography from '@mui/material/Typography';
import { CurriculumRuleHistory } from '../../tvet/authority-rules/CurriculumRuleHistory';
import {
  authorityRulesErrorMessage,
  fetchCurriculumRuleVersions,
  type CurriculumRuleVersion,
} from '../../tvet/authority-rules/authorityRulesApi';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export const isProgrammeId = (value: string | null | undefined): value is string =>
  !!value && UUID.test(value);

/** The governing rule is the programme's highest version; never a default. */
export function currentCurriculumRule(versions: CurriculumRuleVersion[]): CurriculumRuleVersion | null {
  return versions.reduce<CurriculumRuleVersion | null>(
    (best, v) => (!best || v.version_no > best.version_no ? v : best),
    null,
  );
}

function Fact({ label, value }: { label: string; value: string }) {
  return (
    <Box>
      <Typography variant="caption" color="text.secondary" component="p">
        {label}
      </Typography>
      <Typography variant="body2">{value}</Typography>
    </Box>
  );
}

export function CurrentCurriculumRule({ rule }: { rule: CurriculumRuleVersion }) {
  return (
    <Box data-testid="current-curriculum-rule" sx={{ display: 'grid', gap: 1 }}>
      <Typography variant="subtitle2">
        Governing curriculum rule: version {rule.version_no}
      </Typography>
      <Box sx={{ display: 'grid', gap: 1.5, gridTemplateColumns: { md: 'repeat(3, 1fr)' } }}>
        <Fact label="Duration" value={`${rule.duration.value} ${rule.duration.unit}`} />
        <Fact
          label="Credit"
          value={`${rule.credit.total_required} ${rule.credit.unit_label} (${rule.credit.system})`}
        />
        <Fact label="Grading scale" value={rule.grading.scale_name} />
        <Fact
          label="Practical"
          value={rule.practical.required ? `Required, ${rule.practical.minimum_hours} hours` : 'Not required'}
        />
        <Fact
          label="Attachment"
          value={rule.attachment.required ? `Required, ${rule.attachment.minimum_weeks} weeks` : 'Not required'}
        />
      </Box>
      <Box component="ul" aria-label="Grade bands" sx={{ m: 0, pl: 3 }}>
        {rule.grading.bands.map((b) => (
          <li key={b.label}>
            <Typography variant="body2">
              {b.label}: {b.minimum} to {b.maximum}
              {b.passing ? '' : ' (not passing)'}
            </Typography>
          </li>
        ))}
      </Box>
      <Typography variant="caption" color="text.secondary">
        This is the programme's own rule (source {rule.source_document_ref}). No example duration,
        credit or grade scale is used in its place.
      </Typography>
    </Box>
  );
}

interface Props {
  organizationId: string | null;
  programmeId: string | null | undefined;
}

export function ProgrammeCurriculumRulePanel({ organizationId, programmeId }: Props) {
  const validProgramme = isProgrammeId(programmeId) ? programmeId : null;
  const query = useQuery({
    queryKey: ['authority-rules', 'curriculum-rules', organizationId, validProgramme],
    queryFn: () =>
      fetchCurriculumRuleVersions(validProgramme as string, { organizationId: organizationId as string }),
    enabled: !!organizationId && !!validProgramme,
  });

  if (!organizationId) {
    return <Alert severity="warning">Choose a school first. Curriculum rules belong to one school.</Alert>;
  }
  if (!validProgramme) {
    return (
      <Alert severity="info">
        Open this dashboard from a programme to see its curriculum rule. No example rule is shown.
      </Alert>
    );
  }
  if (query.isLoading) return <CircularProgress size={24} aria-label="Loading curriculum rule" />;
  if (query.isError) return <Alert severity="error">{authorityRulesErrorMessage(query.error)}</Alert>;
  const current = currentCurriculumRule(query.data?.items ?? []);
  if (!current) {
    return (
      <Alert severity="warning" data-testid="curriculum-rule-missing">
        This programme has no curriculum rule version. Duration, credit, grading, practical and
        attachment rules are not assumed, and no example value is used.
      </Alert>
    );
  }
  return (
    <Box component="section" aria-label="Programme curriculum rule" sx={{ display: 'grid', gap: 2 }}>
      <CurrentCurriculumRule rule={current} />
      <Typography variant="subtitle2">Version history</Typography>
      <CurriculumRuleHistory organizationId={organizationId} programmeId={validProgramme} />
    </Box>
  );
}
