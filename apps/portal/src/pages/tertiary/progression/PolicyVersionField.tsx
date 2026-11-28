/**
 * Choose the exact approved policy version a decision is made against. When
 * the viewer may list policy versions, published versions are offered in a
 * select; otherwise (the list route is held by the policy publisher) the exact
 * version id is entered and the backend checks it. There is never a default:
 * nothing is selected until the decision-maker chooses.
 */
import { useQuery } from '@tanstack/react-query';
import MenuItem from '@mui/material/MenuItem';
import TextField from '@mui/material/TextField';
import {
  fetchPolicyVersions,
  writeKeys,
  type PolicyVersion,
} from './progression-write-api';

interface Props {
  organizationId: string;
  policyKind: 'standing' | 'deferral';
  label: string;
  value: string;
  onChange: (id: string, policy: PolicyVersion | null) => void;
  disabled: boolean;
  error?: string;
}

export function PolicyVersionField({
  organizationId,
  policyKind,
  label,
  value,
  onChange,
  disabled,
  error,
}: Props) {
  const query = useQuery({
    queryKey: writeKeys.policies(organizationId, policyKind),
    queryFn: () => fetchPolicyVersions(organizationId, policyKind),
    staleTime: 60_000,
    refetchOnWindowFocus: false,
    retry: false,
  });

  const versions = query.data ?? [];

  if (query.isSuccess && versions.length > 0) {
    return (
      <TextField
        select
        required
        label={label}
        value={value}
        disabled={disabled}
        onChange={(e) => {
          const id = e.target.value;
          onChange(id, versions.find((v) => v.id === id) ?? null);
        }}
        error={Boolean(error)}
        helperText={error ?? 'Only published versions are listed.'}
      >
        {versions.map((v) => (
          <MenuItem key={v.id} value={v.id}>
            Version {v.version_no} ({v.id.slice(0, 8)})
          </MenuItem>
        ))}
      </TextField>
    );
  }

  const helper = query.isPending
    ? 'Loading published versions…'
    : query.isSuccess
      ? 'No published version is available to you. Enter the exact version id from the approved policy.'
      : 'Enter the exact approved version id. The backend refuses a missing or superseded version.';

  return (
    <TextField
      required
      label={`${label} id`}
      value={value}
      disabled={disabled}
      onChange={(e) => onChange(e.target.value.trim(), null)}
      error={Boolean(error)}
      helperText={error ?? helper}
      inputProps={{ maxLength: 36, spellCheck: false, autoComplete: 'off' }}
    />
  );
}
