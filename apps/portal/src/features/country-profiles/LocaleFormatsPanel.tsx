/**
 * LocaleFormatsPanel: school time zone, currency and calendar policy
 * (feature 11 Screen Requirements "Locale settings", FR-011).
 *
 * Time zone is an IANA picker with search. Currency choices come from the
 * selected profile; a change needs confirmation that restates existing amounts
 * are not converted or reinterpreted. Writes use the existing
 * PATCH /settings/tenants (validated IANA zone, canonical currency only).
 */
import { useMemo, useState } from 'react';
import Alert from '@mui/material/Alert';
import Autocomplete from '@mui/material/Autocomplete';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Dialog from '@mui/material/Dialog';
import DialogActions from '@mui/material/DialogActions';
import DialogContent from '@mui/material/DialogContent';
import DialogContentText from '@mui/material/DialogContentText';
import DialogTitle from '@mui/material/DialogTitle';
import FormControl from '@mui/material/FormControl';
import InputLabel from '@mui/material/InputLabel';
import MenuItem from '@mui/material/MenuItem';
import Select from '@mui/material/Select';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import { useOnlineStatus } from '@/hooks/useOnlineStatus';
import { classifyApiFailure, failureMessage } from './api-errors';
import { COPY } from './copy';
import { useUpdateTenantLocalization } from './hooks';
import type { TenantCountryProfileSelection } from './types';

export function ianaTimeZones(current?: string | null): string[] {
  const intl = Intl as unknown as { supportedValuesOf?: (key: string) => string[] };
  const zones = typeof intl.supportedValuesOf === 'function' ? intl.supportedValuesOf('timeZone') : ['UTC'];
  return current && !zones.includes(current) ? [current, ...zones] : zones;
}

export function LocaleFormatsPanel({ selection }: { selection: TenantCountryProfileSelection | null }) {
  const isOnline = useOnlineStatus();
  const update = useUpdateTenantLocalization();
  const profile = selection?.profile ?? null;
  const savedZone = selection?.timezone ?? null;
  const savedCurrency = selection?.currency ?? '';
  const zones = useMemo(() => ianaTimeZones(savedZone), [savedZone]);
  const [zone, setZone] = useState<string | null>(savedZone);
  const [pendingCurrency, setPendingCurrency] = useState<string | null>(null);
  const currencies = profile?.currencies ?? [];
  const failure = update.error ? classifyApiFailure(update.error) : null;

  const confirmCurrency = () => {
    if (!pendingCurrency) return;
    update.mutate({ currency: pendingCurrency });
    setPendingCurrency(null);
  };

  return (
    <Box component="section" aria-labelledby="locale-formats-heading" sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
      <Typography id="locale-formats-heading" component="h2" variant="subtitle1" sx={{ fontWeight: 600 }}>
        {COPY.localeTitle}
      </Typography>
      <Box sx={{ display: 'flex', gap: 1.5, flexWrap: 'wrap', alignItems: 'flex-start' }}>
        <Autocomplete
          options={zones}
          value={zone}
          onChange={(_e, v) => setZone(v)}
          sx={{ flex: '1 1 260px', maxWidth: 420 }}
          renderInput={(params) => <TextField {...params} label={COPY.timezoneLabel} />}
        />
        <Button
          variant="outlined"
          disabled={!isOnline || !zone || zone === savedZone || update.isPending}
          onClick={() => zone && update.mutate({ timezone: zone })}
          sx={{ minHeight: 48 }}
        >
          {COPY.saveLocale}
        </Button>
      </Box>
      <FormControl size="small" sx={{ maxWidth: 260 }} disabled={!isOnline || currencies.length === 0}>
        <InputLabel id="school-currency-label">{COPY.currencyLabel}</InputLabel>
        <Select
          labelId="school-currency-label"
          label={COPY.currencyLabel}
          value={currencies.includes(savedCurrency) ? savedCurrency : ''}
          onChange={(e) => {
            const next = String(e.target.value);
            if (next && next !== savedCurrency) setPendingCurrency(next);
          }}
        >
          {currencies.map((c) => <MenuItem key={c} value={c}>{c}</MenuItem>)}
        </Select>
      </FormControl>
      <Box>
        <Typography variant="subtitle2">{COPY.calendarPolicyLabel}</Typography>
        <Typography variant="body2" sx={{ color: 'text.secondary' }} data-testid="calendar-policy">
          {profile?.calendar_policy || COPY.calendarPolicyNone}
        </Typography>
      </Box>
      {!isOnline && <Alert severity="warning">{COPY.offline}</Alert>}
      {failure && <Alert severity={failure === 'conflict' ? 'warning' : 'error'} role="alert">{failureMessage(failure)}</Alert>}
      {update.isSuccess && <Alert severity="success" role="status">{COPY.saved}</Alert>}
      <Dialog open={pendingCurrency !== null} onClose={() => setPendingCurrency(null)} aria-labelledby="currency-confirm-title">
        <DialogTitle id="currency-confirm-title">{COPY.currencyConfirmTitle}</DialogTitle>
        <DialogContent>
          <DialogContentText>{COPY.currencyConfirmBody(savedCurrency, pendingCurrency ?? '')}</DialogContentText>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setPendingCurrency(null)}>{COPY.cancel}</Button>
          <Button variant="contained" onClick={confirmCurrency}>{COPY.currencyConfirm}</Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}
