import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import MenuItem from '@mui/material/MenuItem';
import TextField from '@mui/material/TextField';
import { format } from 'date-fns';
import type { FormEvent } from 'react';
import {
  CONTROL_PLANE_AUDIT_RESOURCE_TYPES,
  type AuditSearchFilters as Filters,
} from '@/lib/api/tenant-isolation-audit';

/**
 * Feature 37 US-37.1: keyboard-operable filters for actor, resource and time
 * (a native form: Tab moves between fields, Enter submits). The operator
 * variant adds the tenant filter and limits the resource type to the closed
 * control-plane set; the backend predicate stays the authority.
 */
export interface AuditSearchFiltersProps {
  value: Filters;
  onChange: (next: Filters) => void;
  onApply: () => void;
  onClear: () => void;
  operator?: boolean;
  disabled?: boolean;
}

function toLocalInput(iso: string | undefined): string {
  if (!iso) return '';
  const date = new Date(iso);
  return Number.isNaN(date.getTime()) ? '' : format(date, "yyyy-MM-dd'T'HH:mm");
}

function toIso(local: string): string | undefined {
  if (!local) return undefined;
  const date = new Date(local);
  return Number.isNaN(date.getTime()) ? undefined : date.toISOString();
}

export function AuditSearchFilters({ value, onChange, onApply, onClear, operator = false, disabled = false }: AuditSearchFiltersProps) {
  const set = (key: keyof Filters) => (text: string | undefined) => onChange({ ...value, [key]: text || undefined });
  const submit = (event: FormEvent) => {
    event.preventDefault();
    onApply();
  };
  return (
    <Box
      component="form"
      role="search"
      aria-label="Audit search filters"
      onSubmit={submit}
      sx={{ display: 'grid', gap: 2, gridTemplateColumns: { xs: '1fr', md: 'repeat(3, 1fr)' } }}
    >
      <TextField label="Actor (user ID)" size="small" value={value.actor_id ?? ''} onChange={(e) => set('actor_id')(e.target.value)} />
      {operator ? (
        <TextField select label="Resource type" size="small" value={value.entity_type ?? ''} onChange={(e) => set('entity_type')(e.target.value)}>
          <MenuItem value="">Any control-plane type</MenuItem>
          {CONTROL_PLANE_AUDIT_RESOURCE_TYPES.map((type) => (
            <MenuItem key={type} value={type}>
              {type}
            </MenuItem>
          ))}
        </TextField>
      ) : (
        <TextField label="Resource type" size="small" value={value.entity_type ?? ''} onChange={(e) => set('entity_type')(e.target.value)} />
      )}
      <TextField label="Resource ID" size="small" value={value.entity_id ?? ''} onChange={(e) => set('entity_id')(e.target.value)} />
      <TextField label="Action" size="small" value={value.action ?? ''} onChange={(e) => set('action')(e.target.value)} />
      <TextField
        label="From"
        type="datetime-local"
        size="small"
        value={toLocalInput(value.created_from)}
        onChange={(e) => set('created_from')(toIso(e.target.value))}
        slotProps={{ inputLabel: { shrink: true } }}
      />
      <TextField
        label="To"
        type="datetime-local"
        size="small"
        value={toLocalInput(value.created_to)}
        onChange={(e) => set('created_to')(toIso(e.target.value))}
        slotProps={{ inputLabel: { shrink: true } }}
      />
      {operator && (
        <TextField label="Tenant ID" size="small" value={value.tenant_id ?? ''} onChange={(e) => set('tenant_id')(e.target.value)} />
      )}
      <Box sx={{ display: 'flex', gap: 1, alignItems: 'center' }}>
        <Button type="submit" variant="contained" disabled={disabled}>
          Search
        </Button>
        <Button type="button" variant="text" onClick={onClear} disabled={disabled}>
          Clear
        </Button>
      </Box>
    </Box>
  );
}

export default AuditSearchFilters;
