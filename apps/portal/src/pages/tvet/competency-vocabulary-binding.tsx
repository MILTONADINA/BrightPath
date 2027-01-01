/**
 * Feature 62 FR-006 (BP-BLUEPRINT-0498-001) on the Competency Units page.
 *
 * Each competency unit shows the EXACT accreditor vocabulary version it is
 * bound to (accreditor name + version number), read from the backend. Two
 * accreditors keep two vocabularies: each version lists its own result terms,
 * worded by that accreditor. There is no universal pass label and a unit with
 * no recorded binding says so instead of borrowing another accreditor's
 * vocabulary. Nothing is pre-selected and nothing is inferred from a code.
 */
import { useQuery } from '@tanstack/react-query';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Chip from '@mui/material/Chip';
import CircularProgress from '@mui/material/CircularProgress';
import Paper from '@mui/material/Paper';
import Typography from '@mui/material/Typography';
import Table from '@mui/material/Table';
import TableBody from '@mui/material/TableBody';
import TableCell from '@mui/material/TableCell';
import TableHead from '@mui/material/TableHead';
import TableRow from '@mui/material/TableRow';
import { useAuth } from '@/contexts/AuthContext';
import { useCompetencyUnits } from '@/hooks/useTvet';
import {
  authorityRulesErrorMessage,
  fetchVocabularyVersions,
  type VocabularyVersion,
} from './authority-rules/authorityRulesApi';

/**
 * The optional binding field the backend returns on a competency unit once the
 * integrator applies the staged column (wiring.md). Absent or null means "not
 * bound"; the screen never guesses a version.
 */
export interface UnitVocabularyBinding {
  accreditor_vocabulary_version_id?: string | null;
}

/** Reads the binding off any unit row; anything but a non-empty string is "not bound". */
function unitVocabularyVersionId(unit: object): string | null {
  const value = (unit as UnitVocabularyBinding).accreditor_vocabulary_version_id;
  return typeof value === 'string' && value.length > 0 ? value : null;
}

function vocabularyVersionsQueryKey(organizationId: string | null) {
  return ['authority-rules', 'vocabulary-versions', organizationId] as const;
}

/** Loads this school's vocabulary versions (one page, server-bounded <= 100). */
function useVocabularyVersions(organizationId: string | null) {
  return useQuery({
    queryKey: vocabularyVersionsQueryKey(organizationId),
    queryFn: () => fetchVocabularyVersions({ organizationId: organizationId as string }),
    enabled: !!organizationId,
  });
}

function versionLabel(v: VocabularyVersion): string {
  return `${v.accreditor_name} - version ${v.version_no}`;
}

interface CellProps {
  unit: object;
  versions: VocabularyVersion[] | undefined;
  loading: boolean;
}

/** Table cell: the exact vocabulary version a unit belongs to. */
export function UnitVocabularyCell({ unit, versions, loading }: CellProps) {
  const id = unitVocabularyVersionId(unit);
  if (!id) {
    return (
      <Typography variant="body2" color="text.secondary">
        Not bound to a vocabulary version
      </Typography>
    );
  }
  if (loading) return <CircularProgress size={14} aria-label="Loading vocabulary version" />;
  const version = versions?.find((v) => v.id === id);
  if (!version) {
    // A bound id that is not in this school's list is shown as unknown,
    // never replaced by another accreditor's version.
    return (
      <Typography variant="body2" color="warning.main">
        Vocabulary version not available at this school
      </Typography>
    );
  }
  return (
    <Typography variant="body2" data-testid={`unit-vocabulary-${version.id}`}>
      {versionLabel(version)}
    </Typography>
  );
}

interface PanelProps {
  organizationId: string | null;
}

/** Lists every accreditor vocabulary version with its own result terms. */
/**
 * Feature 62 FR-006: one row per competency unit, labelled with that unit's
 * own vocabulary version. Units come from the competency-unit list (`code`),
 * not from the version catalogue.
 */
export function CompetencyUnitVocabularyTable({ fetchUnits = true }: { fetchUnits?: boolean }) {
  const { getCurrentOrganizationId } = useAuth();
  const units = useCompetencyUnits({ enabled: fetchUnits });
  const listed = (units.data ?? []).filter(
    (unit) => typeof unit.code === 'string' && unit.code.length > 0,
  );
  const versions = useVocabularyVersions(getCurrentOrganizationId());
  if (listed.length === 0) return null;
  return (
    <Table size="small" aria-label="Competency units and vocabulary versions">
      <TableHead>
        <TableRow>
          <TableCell>Code</TableCell>
          <TableCell>Vocabulary</TableCell>
        </TableRow>
      </TableHead>
      <TableBody>
        {listed.map((unit) => (
          <TableRow key={unit.id}>
            <TableCell>{unit.code}</TableCell>
            <TableCell>
              <UnitVocabularyCell
                unit={unit}
                versions={versions.data?.items}
                loading={versions.isLoading}
              />
            </TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}

export function AccreditorVocabulariesPanel({ organizationId }: PanelProps) {
  const query = useVocabularyVersions(organizationId);
  if (!organizationId) {
    return (
      <Alert severity="warning">
        Choose a school first. Accreditor vocabularies belong to one school.
      </Alert>
    );
  }
  if (query.isLoading) {
    return <CircularProgress size={24} aria-label="Loading accreditor vocabularies" />;
  }
  if (query.isError) {
    return <Alert severity="error">{authorityRulesErrorMessage(query.error)}</Alert>;
  }
  const versions = query.data?.items ?? [];
  if (versions.length === 0) {
    return (
      <Alert severity="info">
        No accreditor vocabulary has been entered for this school yet. Nothing is assumed.
      </Alert>
    );
  }
  return (
    <Box component="section" aria-label="Accreditor vocabularies" sx={{ display: 'grid', gap: 1.5 }}>
      <Typography variant="body2" color="text.secondary">
        Each accreditor keeps its own vocabulary and its own result words. There is no shared pass
        label, and missing evidence is shown as missing.
      </Typography>
      {versions.map((v) => (
        <Paper key={v.id} variant="outlined" sx={{ p: 1.5 }} data-testid={`vocabulary-${v.id}`}>
          <Typography variant="subtitle2">{versionLabel(v)}</Typography>
          <Typography variant="caption" color="text.secondary" component="p">
            {v.competencies.length} competencies; source {v.source_document_ref}; recorded by the
            school
          </Typography>
          <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1, mt: 0.5 }}>
            {v.result_terms.map((t) => (
              <Chip key={t.term} label={t.label} size="small" variant="outlined" />
            ))}
          </Box>
        </Paper>
      ))}
    </Box>
  );
}
