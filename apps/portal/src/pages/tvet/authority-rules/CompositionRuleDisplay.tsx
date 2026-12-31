/**
 * Feature 62 FR-007: show a programme's certification rule versions and the
 * theory/practical composition each one carries, exactly as stored. When no
 * version exists the screen says so; it never shows an assumed rule.
 */
import { useQuery } from '@tanstack/react-query';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import CircularProgress from '@mui/material/CircularProgress';
import Paper from '@mui/material/Paper';
import Typography from '@mui/material/Typography';
import {
  authorityRulesErrorMessage,
  fetchCertificationRuleVersions,
  type CompositionComponent,
  type CompositionRule,
} from './authorityRulesApi';

const EVIDENCE_LABEL: Record<CompositionComponent['evidence'], string> = {
  theory: 'Theory',
  practical: 'Practical',
};

function describeComponent(component: CompositionComponent): string {
  const name = EVIDENCE_LABEL[component.evidence];
  if (component.satisfying_terms) {
    return `${name}: one of ${component.satisfying_terms.join(', ')}`;
  }
  return `${name}: score at least ${component.minimum_score} out of ${component.maximum_score}`;
}

export function CompositionRuleSummary({ rule }: { rule: CompositionRule }) {
  return (
    <Box>
      <Typography variant="body2">
        {rule.operator === 'all_of' ? 'All of these are required:' : 'Any one of these is enough:'}
      </Typography>
      <Box component="ul" sx={{ m: 0, pl: 3 }}>
        {rule.components.map((c) => (
          <li key={c.evidence}>
            <Typography variant="body2">{describeComponent(c)}</Typography>
          </li>
        ))}
      </Box>
      <Typography variant="body2">
        Awarded result: {rule.award_term}. Not awarded result: {rule.not_awarded_term}.
      </Typography>
      <Typography variant="caption" color="text.secondary">
        Missing evidence is shown as missing, never as a result.
      </Typography>
    </Box>
  );
}

interface Props {
  organizationId: string;
  programmeId: string;
}

export function CompositionRuleDisplay({ organizationId, programmeId }: Props) {
  const query = useQuery({
    queryKey: ['authority-rules', 'certification-rules', organizationId, programmeId],
    queryFn: () => fetchCertificationRuleVersions(programmeId, { organizationId }),
  });

  if (query.isLoading) {
    return <CircularProgress size={24} aria-label="Loading certification rules" />;
  }
  if (query.isError) {
    return <Alert severity="error">{authorityRulesErrorMessage(query.error)}</Alert>;
  }
  const versions = query.data?.items ?? [];
  if (versions.length === 0) {
    return (
      <Alert severity="warning">
        This programme has no certification rule version. No certification decision can be made
        until the selected authority supplies one.
      </Alert>
    );
  }
  return (
    <Box sx={{ display: 'grid', gap: 1.5 }}>
      {versions.map((v, index) => (
        <Paper key={v.id} variant="outlined" sx={{ p: 2 }}>
          <Typography variant="subtitle2">
            Version {v.version_no}
            {index === 0 ? ' (latest)' : ''}
          </Typography>
          <Typography variant="caption" color="text.secondary" component="p">
            Regulator authority version {v.regulator_authority_version_id}; vocabulary version{' '}
            {v.accreditor_vocabulary_version_id}; source {v.source_document_ref}; recorded by the
            school
          </Typography>
          <CompositionRuleSummary rule={v.composition_rule} />
        </Paper>
      ))}
    </Box>
  );
}
