import { useCallback, useEffect, useState, type FormEvent } from 'react';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Stack from '@mui/material/Stack';
import TextField from '@mui/material/TextField';
import {
  searchAuditFacts,
  type AuditSearchFilters,
  type AuditSearchPage,
} from '@/lib/api/auditEvidence';
import { AUDIT_EVIDENCE_COPY } from './audit-evidence-copy';
import { AuditFactsTable } from './AuditFactsTable';
import { AuditEmptyState, AuditErrorView, AuditLoadingSkeleton } from './AuditStateViews';
import { useAuditRequest } from './useAuditRequest';

const C = AUDIT_EVIDENCE_COPY.search;
const PAGE_SIZE = 50;

interface FilterForm {
  actor_id: string;
  entity_type: string;
  entity_id: string;
  action: string;
  created_from: string;
  created_to: string;
}

const EMPTY_FILTERS: FilterForm = {
  actor_id: '',
  entity_type: '',
  entity_id: '',
  action: '',
  created_from: '',
  created_to: '',
};

/** Local date-time input value to an ISO instant, or undefined when empty. */
function toIso(value: string): string | undefined {
  if (!value) return undefined;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? undefined : date.toISOString();
}

function toQuery(form: FilterForm, after?: string): AuditSearchFilters {
  return {
    actor_id: form.actor_id || undefined,
    entity_type: form.entity_type || undefined,
    entity_id: form.entity_id || undefined,
    action: form.action || undefined,
    created_from: toIso(form.created_from),
    created_to: toIso(form.created_to),
    after,
    limit: PAGE_SIZE,
  };
}

/**
 * Paged, redacted audit search (BP-AUDIT-SEARCH-001, owned by audit-core):
 * keyset pages of at most 100 metadata rows. No outcome filter is offered
 * because the search contract has none (open question).
 */
export function AuditSearchTab() {
  const [draft, setDraft] = useState<FilterForm>(EMPTY_FILTERS);
  const [applied, setApplied] = useState<FilterForm>(EMPTY_FILTERS);
  const [cursor, setCursor] = useState<string | undefined>(undefined);
  const page = useAuditRequest<AuditSearchPage>();
  const { run } = page;

  const load = useCallback(
    () => run(() => searchAuditFacts(toQuery(applied, cursor))),
    [run, applied, cursor],
  );

  useEffect(() => {
    void load();
  }, [load]);

  const submit = (event: FormEvent) => {
    event.preventDefault();
    setCursor(undefined);
    setApplied(draft);
  };

  const clear = () => {
    setDraft(EMPTY_FILTERS);
    setCursor(undefined);
    setApplied(EMPTY_FILTERS);
  };

  const field = (key: keyof FilterForm, label: string, type = 'text') => (
    <TextField
      label={label}
      type={type}
      size="small"
      value={draft[key]}
      onChange={(e) => setDraft({ ...draft, [key]: e.target.value })}
      slotProps={type === 'datetime-local' ? { inputLabel: { shrink: true } } : undefined}
      sx={{ minWidth: 180, flex: '1 1 180px' }}
    />
  );

  const rows = page.data?.data ?? [];
  const nextCursor = page.data?.meta?.nextCursor ?? null;

  return (
    <Stack spacing={2}>
      <Box component="form" onSubmit={submit} sx={{ display: 'flex', flexWrap: 'wrap', gap: 2 }}>
        {field('actor_id', C.actor)}
        {field('entity_type', C.resourceType)}
        {field('entity_id', C.resourceId)}
        {field('action', C.action)}
        {field('created_from', C.from, 'datetime-local')}
        {field('created_to', C.to, 'datetime-local')}
        <Box sx={{ display: 'flex', gap: 1, alignItems: 'center' }}>
          <Button type="submit" variant="contained">
            {C.apply}
          </Button>
          <Button type="button" onClick={clear}>
            {C.clear}
          </Button>
        </Box>
      </Box>

      {page.pending || (!page.data && !page.error) ? (
        <AuditLoadingSkeleton />
      ) : page.error ? (
        <AuditErrorView error={page.error} onRetry={() => void load()} />
      ) : rows.length === 0 ? (
        <AuditEmptyState />
      ) : (
        <AuditFactsTable rows={rows} />
      )}

      <Box sx={{ display: 'flex', gap: 1 }}>
        <Button disabled={!cursor || page.pending} onClick={() => setCursor(undefined)}>
          {C.first}
        </Button>
        <Button
          disabled={!nextCursor || page.pending || !!page.error}
          onClick={() => nextCursor && setCursor(nextCursor)}
        >
          {C.next}
        </Button>
      </Box>
    </Stack>
  );
}
