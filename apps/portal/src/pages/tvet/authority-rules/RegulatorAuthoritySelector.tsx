/**
 * Feature 62 FR-007: choose one exact regulator authority version. No
 * regulator is pre-selected and none is seeded: the list shows only the
 * reviewed versions this school has entered.
 */
import { useQuery } from '@tanstack/react-query';
import Alert from '@mui/material/Alert';
import CircularProgress from '@mui/material/CircularProgress';
import FormControl from '@mui/material/FormControl';
import FormHelperText from '@mui/material/FormHelperText';
import InputLabel from '@mui/material/InputLabel';
import MenuItem from '@mui/material/MenuItem';
import Select from '@mui/material/Select';
import {
  authorityRulesErrorMessage,
  fetchRegulatorVersions,
  type RegulatorVersion,
} from './authorityRulesApi';

interface Props {
  organizationId: string;
  value: string | null;
  onChange: (version: RegulatorVersion | null) => void;
}

export function RegulatorAuthoritySelector({ organizationId, value, onChange }: Props) {
  const query = useQuery({
    queryKey: ['authority-rules', 'regulator-versions', organizationId],
    queryFn: () => fetchRegulatorVersions({ organizationId }),
  });

  if (query.isLoading) {
    return <CircularProgress size={24} aria-label="Loading regulator authority versions" />;
  }
  if (query.isError) {
    return <Alert severity="error">{authorityRulesErrorMessage(query.error)}</Alert>;
  }
  const versions = query.data?.items ?? [];
  if (versions.length === 0) {
    return (
      <Alert severity="info">
        No regulator authority version has been entered for this school. No regulator is assumed.
      </Alert>
    );
  }
  const selected = versions.find((v) => v.id === value) ?? null;

  return (
    <FormControl fullWidth>
      <InputLabel id="regulator-authority-label">Regulator authority version</InputLabel>
      <Select
        labelId="regulator-authority-label"
        label="Regulator authority version"
        value={selected ? selected.id : ''}
        displayEmpty
        onChange={(event) =>
          onChange(versions.find((v) => v.id === event.target.value) ?? null)
        }
      >
        <MenuItem value="" disabled>
          <em>Choose a regulator authority version</em>
        </MenuItem>
        {versions.map((v) => (
          <MenuItem key={v.id} value={v.id}>
            {v.regulator_name} ({v.jurisdiction_country}) - version {v.version_no}, from{' '}
            {v.effective_from}
          </MenuItem>
        ))}
      </Select>
      <FormHelperText>Every version here is recorded by the school.</FormHelperText>
      <FormHelperText>
        No regulator is chosen for you. Certification uses only the version you select.
      </FormHelperText>
    </FormControl>
  );
}
