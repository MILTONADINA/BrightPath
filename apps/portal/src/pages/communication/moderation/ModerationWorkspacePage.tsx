/**
 * features/feature-09 US-09.2. Moderation workspace at /communication/moderation.
 * Case list with the minimum projection, one tab per capability the caller
 * holds (tabs and buttons not permitted are absent), and the case detail with
 * its step forms. Online only: nothing is cached or queued here.
 *
 * FR-024.a: the list is opened by moderation.triage, the operation the backend
 * asks for it. A holder of moderation.view without triage has no list: the page
 * opens only the case named by the link he was sent (`?case=<report id>`).
 */

import { useMemo, useState } from 'react';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import List from '@mui/material/List';
import ListItemButton from '@mui/material/ListItemButton';
import ListItemText from '@mui/material/ListItemText';
import Paper from '@mui/material/Paper';
import Tab from '@mui/material/Tab';
import Tabs from '@mui/material/Tabs';
import Typography from '@mui/material/Typography';
import { useInfiniteQuery } from '@tanstack/react-query';
import { useSearchParams } from 'react-router-dom';
import { isDenied } from '@/lib/api/comm-safety';
import { fetchModerationCases } from '@/lib/api/comm-moderation';
import { useCommCapabilities, useOnline } from '@/components/communication-safety/hooks';
import {
  DeniedState,
  EmptyState,
  ErrorStateBox,
  GrantReadFailure,
  LoadingState,
  OfflineBanner,
} from '@/components/communication-safety/SafetyStates';
import { TOUCH_TARGET } from '@/components/communication-safety/SafetyStates.helpers';
import { ModerationCaseDetail } from './ModerationCaseDetail';
import { MODERATION_TABS, STATE_LABELS, humanize } from './moderationLabels';

/** A case link value is used only when it is a report id (it becomes a path segment). */
const REPORT_ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export default function ModerationWorkspacePage() {
  const caps = useCommCapabilities({ namedOnly: true });
  const online = useOnline();
  const canList = caps.has('communication.moderation.triage');
  const canView = caps.has('communication.moderation.view');
  const [searchParams] = useSearchParams();
  const linkValue = searchParams.get('case') ?? '';
  const sentCase = REPORT_ID.test(linkValue) ? linkValue : null;
  const tabs = useMemo(() => MODERATION_TABS.filter((t) => caps.has(t.capability)), [caps]);
  const [tabKey, setTabKey] = useState<string | null>(null);
  const [selected, setSelected] = useState<string | null>(sentCase);
  const activeTab = tabs.find((t) => t.key === tabKey) ?? tabs[0] ?? null;

  const cases = useInfiniteQuery({
    queryKey: ['moderation-cases', caps.organizationId],
    queryFn: ({ pageParam }) => fetchModerationCases(caps.organizationId, pageParam),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (last) => last.nextCursor ?? undefined,
    enabled: canList && online,
    retry: false,
  });

  if (caps.named === 'loading') return <LoadingState label="Checking your access…" />;
  if (caps.named !== 'ready') {
    return (
      <Box sx={{ p: 3 }}>
        <GrantReadFailure status={caps.named} onRetry={caps.retryNamed} />
      </Box>
    );
  }
  if (!canList && !canView) {
    return (
      <Box sx={{ p: 3 }}>
        <DeniedState />
      </Box>
    );
  }

  if (!canList) {
    return (
      <Box sx={{ p: { xs: 2, md: 3 } }}>
        <Typography component="h1" variant="h5" sx={{ mb: 2 }}>
          Moderation
        </Typography>
        {!online && <OfflineBanner />}
        <Paper component="section" aria-label="Selected case" sx={{ p: 2 }}>
          {sentCase ? (
            <ModerationCaseDetail key={sentCase} reportId={sentCase} caps={caps} online={online} />
          ) : (
            <Typography color="text.secondary">Open a case from the link you were sent.</Typography>
          )}
        </Paper>
      </Box>
    );
  }

  const all = cases.data?.pages.flatMap((p) => p.items) ?? [];
  const withoutSchool = cases.data?.pages[0]?.withoutSchoolCount;
  const visible = activeTab?.states ? all.filter((c) => activeTab.states!.includes(c.state)) : all;

  return (
    <Box sx={{ p: { xs: 2, md: 3 } }}>
      <Typography component="h1" variant="h5" sx={{ mb: 2 }}>
        Moderation
      </Typography>
      {!online && <OfflineBanner />}
      {withoutSchool !== undefined && (
        <Typography variant="body2" sx={{ mb: 2, color: 'text.secondary' }}>
          {`Cases with no school: ${withoutSchool ?? 'not counted'}`}
        </Typography>
      )}
      {tabs.length > 1 && activeTab && (
        <Tabs
          value={activeTab.key}
          onChange={(_, value: string) => {
            setTabKey(value);
            setSelected(null);
          }}
          variant="scrollable"
          allowScrollButtonsMobile
          aria-label="Moderation work"
          sx={{ mb: 2 }}
        >
          {tabs.map((t) => (
            <Tab key={t.key} value={t.key} label={t.label} sx={TOUCH_TARGET} />
          ))}
        </Tabs>
      )}
      <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: { xs: '1fr', md: 'minmax(260px, 1fr) 2fr' } }}>
        <Paper component="section" aria-label="Cases" sx={{ p: 1 }}>
          {!online && !cases.data ? null : cases.isLoading ? (
            <LoadingState label="Loading cases…" />
          ) : cases.error ? (
            isDenied(cases.error) ? (
              <DeniedState />
            ) : (
              <ErrorStateBox error={cases.error} title="Cases unavailable" onRetry={() => void cases.refetch()} />
            )
          ) : visible.length === 0 ? (
            <EmptyState message="No cases here." />
          ) : (
            <List>
              {visible.map((c) => (
                <ListItemButton
                  key={c.report_id}
                  selected={selected === c.report_id}
                  aria-current={selected === c.report_id ? 'true' : undefined}
                  onClick={() => setSelected(c.report_id)}
                  sx={TOUCH_TARGET}
                >
                  <ListItemText
                    primary={`${humanize(c.purpose)} · ${humanize(c.reason_code)}`}
                    secondary={STATE_LABELS[c.state] ?? humanize(c.state)}
                  />
                </ListItemButton>
              ))}
            </List>
          )}
          {cases.hasNextPage && (
            <Button
              onClick={() => void cases.fetchNextPage()}
              disabled={cases.isFetchingNextPage || !online}
              sx={{ ...TOUCH_TARGET, m: 1 }}
            >
              {cases.isFetchingNextPage ? 'Loading…' : 'Load more cases'}
            </Button>
          )}
        </Paper>
        <Paper component="section" aria-label="Selected case" sx={{ p: 2 }}>
          {selected ? (
            <ModerationCaseDetail key={selected} reportId={selected} caps={caps} online={online} />
          ) : (
            <Typography color="text.secondary">Choose a case to see its details.</Typography>
          )}
        </Paper>
      </Box>
    </Box>
  );
}
