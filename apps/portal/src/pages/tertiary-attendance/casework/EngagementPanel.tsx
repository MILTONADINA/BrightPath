/**
 * US-86.5 engagement "support suggestions" (staff). Shown only when the
 * backend returns an approved model and at least one published,
 * minimum-cohort output; otherwise the whole view reads "not available".
 * Suppressed outputs are never rendered, only counted as sent for human
 * review. Nothing here names an academic consequence. Contesting has no
 * backend operation yet, so the action stays disabled unless a host passes
 * an explicit handler.
 */
import { useState, type FormEvent } from 'react';
import { Box, Button, List, ListItem, Stack, TextField, Typography } from '@mui/material';
import {
  caseworkApi,
  type CaseworkEngagementItem,
  type CaseworkEngagementPage,
} from '@/lib/api/tertiary-attendance-casework-api';
import {
  CaseworkEmpty,
  CaseworkError,
  CaseworkSkeleton,
  LiveRegion,
  PanelSection,
  StatusLabel,
} from './CaseworkStates';
import { isUuid, useCaseworkAction } from './CaseworkStates.helpers';
import { t } from './casework-messages';

export interface EngagementPanelProps {
  /** Approved ENGAGEMENT_MODEL rule version to read under, if known. */
  modelRuleId?: string;
  /** Contest handler; absent means the contest action is disabled (deny by default). */
  onContest?: (item: CaseworkEngagementItem) => void;
}

function indicatorEntries(indicator: Record<string, unknown> | null): [string, string][] {
  if (indicator?.measured !== true) return [];
  const counts: [string, string][] = [];
  function add(label: string, value: unknown) {
    if (typeof value === 'number' && Number.isSafeInteger(value) && value >= 0) {
      counts.push([label, String(value)]);
    }
  }
  add('sessions', indicator.sessions);
  if (indicator.states_withheld === false) add('recorded marks', indicator.recorded_marks);
  return counts;
}

export function EngagementItem({ item, onContest }: { item: CaseworkEngagementItem; onContest?: (i: CaseworkEngagementItem) => void }) {
  return (
    <Box data-testid={`engagement-item-${item.id}`} sx={{ border: 1, borderColor: 'divider', borderRadius: 1, p: 1.5 }}>
      <Stack spacing={1}>
        <Typography variant="subtitle2">{t('engagement.cohort', { key: item.cohort_key, size: item.cohort_size })}</Typography>
        <StatusLabel tone={item.source_complete ? 'ok' : 'pending'}
          label={item.source_complete ? t('engagement.source_complete') : t('engagement.source_incomplete')} />
        {item.interpretation && <Typography variant="body2">{item.interpretation}</Typography>}
        {indicatorEntries(item.indicator).length > 0 && (
          <List dense disablePadding aria-label="Suggestion details">
            {indicatorEntries(item.indicator).map(([k, v]) => (
              <ListItem key={k} disableGutters><Typography variant="body2">{k}: {v}</Typography></ListItem>
            ))}
          </List>
        )}
        <Typography variant="body2" color="text.secondary">{t('engagement.contestation', { state: item.contestation_state })}</Typography>
        <Box>
          <Button variant="outlined" disabled={!onContest} onClick={() => onContest?.(item)} sx={{ minHeight: 48 }}>
            {t('engagement.contest')}
          </Button>
          {!onContest && (
            <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5 }}>{t('engagement.contest.unavailable')}</Typography>
          )}
        </Box>
      </Stack>
    </Box>
  );
}

export function EngagementPanel({ modelRuleId, onContest }: EngagementPanelProps = {}) {
  return <EngagementQuery key={modelRuleId} modelRuleId={modelRuleId} onContest={onContest} />;
}

function EngagementQuery({ modelRuleId, onContest }: EngagementPanelProps) {
  const [model, setModel] = useState(modelRuleId ?? '');
  const [cohortKey, setCohortKey] = useState('');
  const action = useCaseworkAction<CaseworkEngagementPage>();
  const [items, setItems] = useState<CaseworkEngagementItem[]>([]);
  const [cursor, setCursor] = useState<string | null>(null);
  const [withheld, setWithheld] = useState(0);

  function clearResults() {
    action.reset();
    setItems([]);
    setCursor(null);
    setWithheld(0);
  }

  async function load(next?: string) {
    if (action.pending) return;
    if (!next) clearResults();
    const page = await action.run(() =>
      caseworkApi.engagement({
        model_rule_id: model.trim(),
        ...(cohortKey.trim() ? { cohort_key: cohortKey.trim() } : {}),
        limit: 25,
        ...(next ? { cursor: next } : {}),
      }),
    );
    if (!page) {
      setItems([]);
      setCursor(null);
      setWithheld(0);
      action.setResult(null);
      return;
    }
    const approved = page.model !== null;
    const published = approved ? page.data.filter((i) => i.published && i.indicator !== null) : [];
    const suppressed = approved ? page.data.filter((i) => !i.published && i.human_review).length : 0;
    setItems((prev) => (next && approved ? [...prev, ...published] : published));
    setWithheld((prev) => (next ? prev + suppressed : suppressed));
    setCursor(approved && page.meta.hasMore ? page.meta.nextCursor : null);
  }

  function submit(e: FormEvent) {
    e.preventDefault();
    if (isUuid(model)) void load();
  }

  const page = action.result;
  const visible = page !== null && page.model !== null && items.length > 0;

  return (
    <Stack spacing={2} data-testid="engagement-panel">
      <Typography variant="h2" sx={{ fontSize: '1.4rem', fontWeight: 600 }}>{t('engagement.title')}</Typography>
      <Box component="form" onSubmit={submit} aria-label={t('engagement.load')}>
        <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1}>
          <TextField label="Approved model version" disabled={action.pending} value={model}
            onChange={(e) => { clearResults(); setModel(e.target.value); }} sx={{ flex: 1 }} />
          <TextField label="Group (optional)" disabled={action.pending} value={cohortKey} inputProps={{ maxLength: 200 }}
            onChange={(e) => { clearResults(); setCohortKey(e.target.value); }} />
          <Button type="submit" variant="outlined" disabled={!isUuid(model) || action.pending} sx={{ minHeight: 48, alignSelf: 'flex-start' }}>
            {t('engagement.load')}
          </Button>
        </Stack>
      </Box>

      {!page && !action.pending && !action.error && <CaseworkEmpty message={t('engagement.empty')} />}
      {action.pending && items.length === 0 && <CaseworkSkeleton />}
      {action.error && <CaseworkError error={action.error} />}
      <LiveRegion>
        {page && !action.error && !visible && (
          <Typography data-testid="engagement-not-available">
            {page.model && !page.data.length && !withheld && !cursor ? t('engagement.not_measured') : t('engagement.not_available')}
          </Typography>
        )}
        {visible && page?.model && (
          <PanelSection title={t('engagement.model', { version: page.model.model_version, purpose: page.model.purpose })}>
            <Typography variant="body2" data-testid="engagement-note">{t('engagement.note')}</Typography>
            {items.map((i) => <EngagementItem key={i.id} item={i} onContest={onContest} />)}
          </PanelSection>
        )}
        {page?.model && withheld > 0 && (
          <Typography variant="body2" color="text.secondary" data-testid="engagement-withheld">
            {t('engagement.withheld', { count: withheld })}
          </Typography>
        )}
      </LiveRegion>
      {cursor && (
        <Box>
          <Button variant="text" onClick={() => void load(cursor)} disabled={action.pending} sx={{ minHeight: 48 }}>Show more</Button>
        </Box>
      )}
    </Stack>
  );
}
