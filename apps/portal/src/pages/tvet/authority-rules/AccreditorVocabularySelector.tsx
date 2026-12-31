/**
 * Feature 62 FR-006: choose one exact accreditor vocabulary version. Nothing
 * is pre-selected; two accreditors are listed with their own versions and
 * their own result terms, never a shared pass label.
 */
import { useQuery } from '@tanstack/react-query';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Chip from '@mui/material/Chip';
import CircularProgress from '@mui/material/CircularProgress';
import FormControl from '@mui/material/FormControl';
import FormHelperText from '@mui/material/FormHelperText';
import InputLabel from '@mui/material/InputLabel';
import MenuItem from '@mui/material/MenuItem';
import Select from '@mui/material/Select';
import Typography from '@mui/material/Typography';
import {
  authorityRulesErrorMessage,
  fetchVocabularyVersions,
  type VocabularyVersion,
} from './authorityRulesApi';

interface Props {
  organizationId: string;
  value: string | null;
  onChange: (version: VocabularyVersion | null) => void;
}

export function AccreditorVocabularySelector({ organizationId, value, onChange }: Props) {
  const query = useQuery({
    queryKey: ['authority-rules', 'vocabulary-versions', organizationId],
    queryFn: () => fetchVocabularyVersions({ organizationId }),
  });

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
  const selected = versions.find((v) => v.id === value) ?? null;

  return (
    <Box sx={{ display: 'grid', gap: 1.5 }}>
      <FormControl fullWidth>
        <InputLabel id="accreditor-vocabulary-label">Accreditor vocabulary version</InputLabel>
        <Select
          labelId="accreditor-vocabulary-label"
          label="Accreditor vocabulary version"
          value={selected ? selected.id : ''}
          displayEmpty
          onChange={(event) => onChange(versions.find((v) => v.id === event.target.value) ?? null)}
        >
          <MenuItem value="" disabled>
            <em>Choose a vocabulary version</em>
          </MenuItem>
          {versions.map((v) => (
            <MenuItem key={v.id} value={v.id}>
              {v.accreditor_name} - version {v.version_no}
            </MenuItem>
          ))}
        </Select>
        <FormHelperText>Every version here is recorded by the school.</FormHelperText>
        <FormHelperText>No accreditor is chosen for you.</FormHelperText>
      </FormControl>
      {selected && (
        <Box>
          <Typography variant="subtitle2">Result terms (as worded by this accreditor)</Typography>
          <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1, mt: 0.5 }}>
            {selected.result_terms.map((t) => (
              <Chip key={t.term} label={t.label} size="small" />
            ))}
          </Box>
          <Typography variant="subtitle2" sx={{ mt: 1.5 }}>
            Competencies
          </Typography>
          <Box component="ul" sx={{ m: 0, pl: 3 }}>
            {selected.competencies.map((c) => (
              <li key={c.code}>
                <Typography variant="body2">
                  {c.code} - {c.title}
                  {c.status === 'retired'
                    ? ' (Retired: kept on old assessments, not usable for new ones)'
                    : ''}
                </Typography>
              </li>
            ))}
          </Box>
          <Typography variant="caption" color="text.secondary">
            Source: {selected.source_document_ref}
          </Typography>
        </Box>
      )}
    </Box>
  );
}
