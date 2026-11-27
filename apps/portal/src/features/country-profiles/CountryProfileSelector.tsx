/**
 * CountryProfileSelector: choose one exact EVIDENCED profile version
 * (FR-010). Selecting a country activates no operation, provider or language.
 * PROPOSAL, RETIRED and unrecognised statuses are never offered.
 * A stale base answers 409 and shows "Someone changed this; review."
 */
import { useMemo, useState } from 'react';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import FormControl from '@mui/material/FormControl';
import InputLabel from '@mui/material/InputLabel';
import MenuItem from '@mui/material/MenuItem';
import Select from '@mui/material/Select';
import { useOnlineStatus } from '@/hooks/useOnlineStatus';
import { classifyApiFailure, failureMessage } from './api-errors';
import { COPY } from './copy';
import { useCountryProfileCatalogue, useSelectCountryProfile } from './hooks';
import { isSelectableStatus } from './status';
import type { TenantCountryProfileSelection } from './types';

const keyOf = (code: string, version: string) => `${code}@${version}`;

export function CountryProfileSelector({ selection }: { selection: TenantCountryProfileSelection | null }) {
  const isOnline = useOnlineStatus();
  const catalogue = useCountryProfileCatalogue(isOnline);
  const select = useSelectCountryProfile();
  const current = selection?.profile ? keyOf(selection.profile.country_code, selection.profile.version) : '';
  const [choice, setChoice] = useState<string>('');

  const options = useMemo(
    () => (catalogue.data?.data ?? []).filter((p) => isSelectableStatus(p.status)),
    [catalogue.data],
  );
  const chosen = options.find((p) => keyOf(p.country_code, p.version) === choice);

  if (!isOnline) return null;
  if (catalogue.isLoading) return null;
  if (catalogue.error) {
    const kind = classifyApiFailure(catalogue.error);
    return (
      <Alert
        severity="error"
        action={<Button color="inherit" size="small" onClick={() => void catalogue.refetch()}>{COPY.retry}</Button>}
      >
        {failureMessage(kind)}
      </Alert>
    );
  }
  if (options.length === 0) {
    return <Alert severity="info">{COPY.noEvidencedProfiles}</Alert>;
  }

  const failure = select.error ? classifyApiFailure(select.error) : null;
  const save = () => {
    if (!chosen) return;
    select.mutate({
      country_code: chosen.country_code,
      version: chosen.version,
      base_version: selection?.selection_version ?? null,
    });
  };

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
      <Box sx={{ display: 'flex', gap: 1.5, flexWrap: 'wrap', alignItems: 'center' }}>
        <FormControl size="small" sx={{ minWidth: 240, flex: '1 1 240px' }}>
          <InputLabel id="country-profile-version-label">{COPY.selectProfile}</InputLabel>
          <Select
            labelId="country-profile-version-label"
            label={COPY.selectProfile}
            value={choice || (options.some((p) => keyOf(p.country_code, p.version) === current) ? current : '')}
            onChange={(e) => { setChoice(String(e.target.value)); select.reset(); }}
          >
            {options.map((p) => (
              <MenuItem key={keyOf(p.country_code, p.version)} value={keyOf(p.country_code, p.version)}>
                {`${p.name} (${p.country_code}) · Version ${p.version}`}
              </MenuItem>
            ))}
          </Select>
        </FormControl>
        <Button
          variant="contained"
          onClick={save}
          disabled={!chosen || keyOf(chosen.country_code, chosen.version) === current || select.isPending}
          sx={{ minHeight: 48 }}
        >
          {COPY.saveProfile}
        </Button>
      </Box>
      {failure === 'conflict' && (
        <Alert severity="warning" role="alert" data-testid="country-profile-conflict">{COPY.conflict}</Alert>
      )}
      {failure && failure !== 'conflict' && (
        <Alert
          severity="error"
          role="alert"
          action={failure === 'offline' || failure === 'unknown'
            ? <Button color="inherit" size="small" onClick={save}>{COPY.retry}</Button>
            : undefined}
        >
          {failureMessage(failure)}
        </Alert>
      )}
      {select.isSuccess && <Alert severity="success" role="status">{COPY.saved}</Alert>}
    </Box>
  );
}
