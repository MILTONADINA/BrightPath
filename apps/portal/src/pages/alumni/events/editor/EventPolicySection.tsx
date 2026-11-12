/**
 * US-46.3: the event references one exact registration policy version; it
 * never carries capacity or a window itself. The API has no policy list read,
 * so the selector offers the version already on the event plus the versions
 * created or versioned in this editor session.
 */
import { useState } from 'react';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import FormControl from '@mui/material/FormControl';
import FormHelperText from '@mui/material/FormHelperText';
import InputLabel from '@mui/material/InputLabel';
import MenuItem from '@mui/material/MenuItem';
import Select from '@mui/material/Select';
import Typography from '@mui/material/Typography';
import type { AlumniEventPolicyView } from '@/lib/api/alumni-event-setup';
import { RegistrationPolicyForm } from './RegistrationPolicyForm';
import { utcToLocalWall } from './alumniEventLocalTime';

interface Props {
  organizationId: string | null;
  timezone: string | null;
  policies: AlumniEventPolicyView[];
  selectedId: string;
  disabled?: boolean;
  onSelect: (policyVersionId: string) => void;
  onPolicySaved: (policy: AlumniEventPolicyView) => void;
}

function describe(policy: AlumniEventPolicyView, timezone: string | null): string {
  const window = timezone
    ? `${utcToLocalWall(policy.window_start, timezone).replace('T', ' ')} to ${utcToLocalWall(policy.window_end, timezone).replace('T', ' ')}`
    : 'window set';
  const waitlist = policy.waitlist_enabled ? 'waiting list on' : 'no waiting list';
  return `Version ${policy.version}: ${policy.capacity} places, ${window}, ${waitlist}`;
}

export function EventPolicySection({
  organizationId,
  timezone,
  policies,
  selectedId,
  disabled,
  onSelect,
  onPolicySaved,
}: Props) {
  const [mode, setMode] = useState<'closed' | 'create' | 'version'>('closed');
  const selected = policies.find((p) => p.policy_version_id === selectedId) ?? null;
  const unknownSelected = Boolean(selectedId) && !selected;

  return (
    <Box component="fieldset" sx={{ border: 0, p: 0, m: 0, display: 'flex', flexDirection: 'column', gap: 1.5 }}>
      <Typography component="legend" variant="subtitle1" sx={{ fontWeight: 600 }}>
        Registration policy
      </Typography>
      <FormControl fullWidth disabled={disabled}>
        <InputLabel id="alumni-event-policy-label">Policy version</InputLabel>
        <Select
          labelId="alumni-event-policy-label"
          label="Policy version"
          value={selectedId}
          onChange={(e) => onSelect(String(e.target.value))}
          inputProps={{ 'aria-describedby': 'alumni-event-policy-help' }}
        >
          <MenuItem value="">
            <em>No policy yet (cannot publish)</em>
          </MenuItem>
          {unknownSelected && (
            <MenuItem value={selectedId}>Policy on this event (reference {selectedId.slice(0, 8)}…)</MenuItem>
          )}
          {policies.map((policy) => (
            <MenuItem key={policy.policy_version_id} value={policy.policy_version_id}>
              {describe(policy, timezone)}
            </MenuItem>
          ))}
        </Select>
        <FormHelperText id="alumni-event-policy-help">
          Capacity and the registration window come only from a policy version. Changing a policy makes a
          new version; events keep the exact version they point to.
        </FormHelperText>
      </FormControl>
      {mode === 'closed' && (
        <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap' }}>
          <Button
            variant="outlined"
            onClick={() => setMode('create')}
            disabled={disabled || !organizationId}
            sx={{ minHeight: 48 }}
          >
            New policy
          </Button>
          <Button
            variant="outlined"
            onClick={() => setMode('version')}
            disabled={disabled || !selected}
            sx={{ minHeight: 48 }}
          >
            New version of selected policy
          </Button>
        </Box>
      )}
      {mode !== 'closed' && organizationId && (
        <RegistrationPolicyForm
          organizationId={organizationId}
          timezone={timezone}
          base={mode === 'version' ? selected : null}
          onCancel={() => setMode('closed')}
          onSaved={(policy) => {
            setMode('closed');
            onPolicySaved(policy);
          }}
        />
      )}
    </Box>
  );
}
