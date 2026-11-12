/**
 * Feature 62 FR-007 (BP-BLUEPRINT-0499-001) on the Competency Assessments page.
 *
 * A certification decision is bound to the exact regulator authority version
 * and the programme's certification rule version supplied by that authority.
 * No regulator is pre-selected (no NITA or other default), no threshold or
 * theory/practical composition is assumed, and until the user selects an
 * authority that has a rule for the programme the page is in the
 * AUTHORITY_REQUIRED state. The composition shown is the stored rule data.
 * The page never computes a decision itself: the backend decides from the
 * selected versions (see notes.md open question on the decision read).
 */
import { useQuery } from '@tanstack/react-query';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import CircularProgress from '@mui/material/CircularProgress';
import FormControl from '@mui/material/FormControl';
import InputLabel from '@mui/material/InputLabel';
import MenuItem from '@mui/material/MenuItem';
import Select from '@mui/material/Select';
import Typography from '@mui/material/Typography';
import { CompositionRuleSummary } from './authority-rules/CompositionRuleDisplay';
import { RegulatorAuthoritySelector } from './authority-rules/RegulatorAuthoritySelector';
import {
  authorityRulesErrorMessage,
  fetchCertificationRuleVersions,
  type CertificationRuleVersion,
  type RegulatorVersion,
} from './authority-rules/authorityRulesApi';

/** Stable state code shown when no exact authority rule governs the decision. */
export const AUTHORITY_REQUIRED = 'AUTHORITY_REQUIRED';

export interface CertificationSelection {
  programmeId: string | null;
  regulator: RegulatorVersion | null;
}

export type CertificationBinding =
  | { state: typeof AUTHORITY_REQUIRED; reason: 'no_programme' | 'no_regulator' | 'no_rule'; loading: boolean; error: unknown }
  | { state: 'BOUND'; rule: CertificationRuleVersion; regulator: RegulatorVersion; loading: false; error: null };

/**
 * Resolves the latest certification rule version of the programme that is
 * bound to the selected regulator authority version. Versions bound to any
 * other regulator are never used, even when they are the programme's latest.
 */
export function useCertificationBinding(
  organizationId: string | null,
  selection: CertificationSelection,
): CertificationBinding {
  const { programmeId, regulator } = selection;
  const query = useQuery({
    queryKey: ['authority-rules', 'certification-rules', organizationId, programmeId],
    queryFn: () =>
      fetchCertificationRuleVersions(programmeId as string, { organizationId: organizationId as string }),
    enabled: !!organizationId && !!programmeId,
  });
  if (!programmeId) return { state: AUTHORITY_REQUIRED, reason: 'no_programme', loading: false, error: null };
  if (!regulator) return { state: AUTHORITY_REQUIRED, reason: 'no_regulator', loading: false, error: null };
  if (query.isLoading || query.isError) {
    return { state: AUTHORITY_REQUIRED, reason: 'no_rule', loading: query.isLoading, error: query.error };
  }
  const bound = (query.data?.items ?? [])
    .filter((v) => v.regulator_authority_version_id === regulator.id)
    .sort((a, b) => b.version_no - a.version_no)[0];
  if (!bound) return { state: AUTHORITY_REQUIRED, reason: 'no_rule', loading: false, error: null };
  return { state: 'BOUND', rule: bound, regulator, loading: false, error: null };
}

const REQUIRED_TEXT: Record<'no_programme' | 'no_regulator' | 'no_rule', string> = {
  no_programme: 'Choose the programme first.',
  no_regulator: 'Choose the exact regulator authority version. No regulator is chosen for you.',
  no_rule:
    'The selected authority has supplied no certification rule for this programme. No certification decision can be made.',
};

interface PanelProps {
  organizationId: string | null;
  programmes: Array<{ id: string; name: string }>;
  selection: CertificationSelection;
  onSelectionChange: (next: CertificationSelection) => void;
  binding: CertificationBinding;
}

export function CertificationAuthorityPanel({
  organizationId,
  programmes,
  selection,
  onSelectionChange,
  binding,
}: PanelProps) {
  if (!organizationId) {
    return <Alert severity="warning">Choose a school first. Certification rules belong to one school.</Alert>;
  }
  return (
    <Box component="section" aria-label="Certification authority" sx={{ display: 'grid', gap: 2 }}>
      <FormControl fullWidth size="small">
        <InputLabel id="certification-programme-label">Programme</InputLabel>
        <Select
          labelId="certification-programme-label"
          label="Programme"
          value={selection.programmeId ?? ''}
          displayEmpty
          onChange={(e) => onSelectionChange({ ...selection, programmeId: (e.target.value as string) || null })}
        >
          <MenuItem value="" disabled>
            <em>Choose a programme</em>
          </MenuItem>
          {programmes.map((p) => (
            <MenuItem key={p.id} value={p.id}>
              {p.name}
            </MenuItem>
          ))}
        </Select>
      </FormControl>
      <RegulatorAuthoritySelector
        organizationId={organizationId}
        value={selection.regulator?.id ?? null}
        onChange={(regulator) => onSelectionChange({ ...selection, regulator })}
      />
      <CertificationBindingStatus binding={binding} />
    </Box>
  );
}

export function CertificationBindingStatus({ binding }: { binding: CertificationBinding }) {
  if (binding.state === AUTHORITY_REQUIRED) {
    if (binding.loading) return <CircularProgress size={20} aria-label="Loading certification rules" />;
    if (binding.error) return <Alert severity="error">{authorityRulesErrorMessage(binding.error)}</Alert>;
    return (
      <Alert severity="warning" data-testid="certification-authority-required">
        <Typography variant="subtitle2" component="p">
          Authority required ({AUTHORITY_REQUIRED})
        </Typography>
        {REQUIRED_TEXT[binding.reason]}
      </Alert>
    );
  }
  const { rule, regulator } = binding;
  return (
    <Box data-testid="certification-bound-rule" sx={{ display: 'grid', gap: 1 }}>
      <Typography variant="subtitle2">
        Certification rule version {rule.version_no} from {regulator.regulator_name} (
        {regulator.jurisdiction_country}), authority version {regulator.version_no}
      </Typography>
      <Typography variant="caption" color="text.secondary">
        Vocabulary version {rule.accreditor_vocabulary_version_id}; source {rule.source_document_ref}
      </Typography>
      <CompositionRuleSummary rule={rule.composition_rule} />
    </Box>
  );
}

/** One component's recorded evidence, verbatim. Missing is never a result. */
export function EvidenceText({ value }: { value: string | null | undefined }) {
  if (!value) {
    return (
      <Typography variant="body2" color="text.secondary">
        Missing evidence
      </Typography>
    );
  }
  if (value === 'pending') return <Typography variant="body2">Pending</Typography>;
  return <Typography variant="body2">Recorded: {value.replace(/_/g, ' ')}</Typography>;
}

/** The certification column: bound rule or AUTHORITY_REQUIRED, never a default label. */
export function CertificationText({ binding }: { binding: CertificationBinding }) {
  if (binding.state === AUTHORITY_REQUIRED) {
    return (
      <Typography variant="body2" color="warning.main">
        Authority required
      </Typography>
    );
  }
  return (
    <Typography variant="body2">
      Awaiting the server decision under rule version {binding.rule.version_no}
    </Typography>
  );
}
