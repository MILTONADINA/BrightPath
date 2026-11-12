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

/** Read a string-list field from a standing rule body (outcomes per kind). */
export function ruleOutcomes(policy: PolicyVersion | null, kind: string): string[] | null {
  const outcomes = policy?.body.outcomes;
  if (typeof outcomes !== 'object' || outcomes === null) return null;
  const list = (outcomes as Record<string, unknown>)[kind];
  return Array.isArray(list) ? list.filter((o): o is string => typeof o === 'string') : null;
}

export function bodyString(policy: PolicyVersion | null, key: string): string | null {
  const value = policy?.body[key];
  return typeof value === 'string' ? value : null;
}

export function bodyNumber(policy: PolicyVersion | null, key: string): number | null {
  const value = policy?.body[key];
  return typeof value === 'number' && Number.isInteger(value) ? value : null;
}

/** The policy's academic, fee, access and return consequences, as approved. */
export function bodyConsequences(policy: PolicyVersion | null): Record<string, string> | null {
  const value = policy?.body.consequences;
  if (typeof value !== 'object' || value === null) return null;
  return Object.fromEntries(
    Object.entries(value as Record<string, unknown>).filter(
      (entry): entry is [string, string] => typeof entry[1] === 'string',
    ),
  );
}
