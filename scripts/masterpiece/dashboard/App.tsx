import { useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { Alert, Box, Chip, Container, CssBaseline, Divider, LinearProgress, Paper,
  Stack, Table, TableBody, TableCell, TableContainer, TableHead, TableRow,
  ThemeProvider, Typography, createTheme } from '@mui/material';
import { GraphView } from './GraphView';
import { decodeGraph, duration, label, loadedRendererInput, observationState, pretty, time } from './model';
import type { Activity, Authority, Graph, History, Item, Observation, Overview, State } from './model';

const theme = createTheme({ palette: { primary: { main: '#4338ca' },
  background: { default: '#f1f5f9', paper: '#fff' }, text: { primary: '#0f172a' } },
  typography: { fontFamily: 'Inter, ui-sans-serif, system-ui, sans-serif',
    h4: { fontWeight: 750 }, h6: { fontWeight: 700 } }, shape: { borderRadius: 12 } });

function Panel({ title, children }: { title: string; children: React.ReactNode }) {
  return <Paper component="section" variant="outlined" sx={{ p: { xs: 2, md: 3 }, minWidth: 0 }}>
    <Typography component="h2" variant="h6" sx={{ mb: 2 }}>{title}</Typography>{children}
  </Paper>;
}

function Status({ value }: { value: unknown }) {
  const state = label(value);
  const color = ['VERIFIED', 'EVIDENCED', 'observed'].includes(state) ? 'success'
    : /FAIL|REJECT|STALE|CORRUPT|unavailable|stale|INDETERMINATE/.test(state) ? 'warning' : 'default';
  return <Chip size="small" color={color} variant="outlined" label={pretty(state)} />;
}

function Freshness({ view, binding }: { view?: Observation<unknown>; binding?: string }) {
  return <Stack direction="row" flexWrap="wrap" gap={1} alignItems="center" sx={{ mb: 2 }}>
    <Status value={observationState(view, binding)} />
    <Typography variant="caption" color="text.secondary">
      Observed {time(view?.value?.observed_at)}{view?.refreshing ? ' · refreshing' : ''}
    </Typography>
    {view?.schedule && <Typography variant="caption" color="text.secondary">
      Collection: {pretty(view.schedule)}{view.schedule === 'cooling'
        ? ' · eligible no earlier than ' + time(view.next_eligible_at) : ''}
    </Typography>}
    {view?.error && <Alert severity="warning" sx={{ width: '100%' }}>{view.error}</Alert>}
  </Stack>;
}

function HistoryList({ history, children, empty }: { history?: History;
  children: (item: Item) => React.ReactNode; empty: string }) {
  if (!history) return <Typography color="text.secondary">Observation not available yet.</Typography>;
  return <Stack spacing={2}>
    <Typography variant="caption" color="text.secondary">{history.total} retained records
      {history.omitted > 0 ? ` · showing newest ${history.items.length}; ${history.omitted} older records omitted` : ''}</Typography>
    {!history.items.length && <Typography color="text.secondary">{empty}</Typography>}
    <Box sx={{ maxHeight: 380, overflow: 'auto', overflowWrap: 'anywhere' }}>
      {history.items.map((item, index) => <Box key={`${label(item.id)}:${index}`} sx={{ py: 1.5, borderTop: '1px solid', borderColor: 'divider' }}>
        {children(item)}
      </Box>)}
    </Box>
  </Stack>;
}

function EvidenceId({ name, value }: { name: string; value: unknown }) {
  return typeof value === 'string' ? <Typography component="div" variant="caption" color="text.secondary"
    sx={{ fontFamily: 'monospace', overflowWrap: 'anywhere', mt: .5 }}>{name}: {value}</Typography> : null;
}

function strings(value: unknown): string[] { return Array.isArray(value) ? value.filter((item): item is string => typeof item === 'string') : []; }

function RecordedActivity({ view }: { view?: Observation<Activity> }) {
  const data = view?.value?.data;
  return <Panel title="Recorded activity — not revalidated">
    <Freshness view={view} />
    <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
      Fast samples of local records and process-group presence. Source, history and approvals are not checked here.
      A present group may be reused; a recorded RUNNING or PASSED state is not proof of current execution or approval.
    </Typography>
    {data?.ownership && <Typography sx={{ mb: 2 }}>
      Recorded task: {label(data.ownership.node)} · owner {label(data.ownership.owner)} · checkpoint {label(data.ownership.seq)} · not revalidated
    </Typography>}
    {!data && <Typography>Activity sampling is not available yet.</Typography>}
    {data?.attempts.map(item => <Box key={label(item.id)} sx={{ mb: 2 }}>
      <Typography fontWeight={600}>{label(item.task)} · recorded {pretty(item.recorded_state)} · not revalidated</Typography>
      <EvidenceId name="Recorded attempt" value={item.id} />
      <Typography variant="body2">Process group: {item.group_observed_present === true ? 'observed present (identity unverified)' : 'not observed present'}</Typography>
      {item.group_observed_present === true && typeof item.viewer_observed_live_since === 'string'
        && typeof item.viewer_last_observed_live_at === 'string' && <Typography variant="body2">
          First-to-latest group-presence sample: {duration((Date.parse(item.viewer_last_observed_live_at)
            - Date.parse(item.viewer_observed_live_since)) / 1000)}; actual execution start unknown.
        </Typography>}
    </Box>)}
  </Panel>;
}

function ArchitecturePanel() {
  const rows = [
    ['Public marketing website', 'Next.js 16, React 19, MUI 7', 'TypeScript'],
    ['Administration portal', 'React 18, Vite 7, MUI 7', 'TypeScript'],
    ['Mobile apps — Android and iOS', 'Flutter, Riverpod', 'Dart'],
    ['PWA fallback', 'Same React portal, service worker support', 'TypeScript'],
    ['Backend business API', 'NestJS 11 on Node.js', 'TypeScript'],
    ['Database', 'Supabase-hosted PostgreSQL through Prisma', 'SQL / TypeScript'],
    ['Mobile offline storage', 'Drift over SQLite', 'Dart / SQL'],
    ['Engineering graph', 'Python controller, SQLite evidence store, React/MUI dashboard', 'Python / TypeScript'],
  ];
  return <Panel title="Declared architecture">
    <Alert severity="info" sx={{ mb: 2 }}>
      One shared backend serves separate web and native mobile apps, kept in one repository.
      Versions below are manifest-declared observations from 2026-09-08, not proof of installed or deployed versions.
    </Alert>
    <TableContainer sx={{ overflowX: 'auto' }}>
      <Table size="small" aria-label="Declared BrightPath architecture">
        <TableHead><TableRow><TableCell>Part</TableCell><TableCell>Declared framework / technology</TableCell><TableCell>Language</TableCell></TableRow></TableHead>
        <TableBody>{rows.map(row => <TableRow key={row[0]}>{row.map((cell, index) => <TableCell key={index}>{cell}</TableCell>)}</TableRow>)}</TableBody>
      </Table>
    </TableContainer>
    <Typography variant="body2" sx={{ mt: 2 }}>
      Hosting is Vercel for marketing, portal, and backend — not Render. Supabase provides database, authentication, and file-storage infrastructure.
      Business data must go through NestJS; clients MUST NOT access the database directly. Backend-owned OpenAPI contracts generate TypeScript and Dart clients;
      byte transfers may use narrowly scoped backend-issued URLs.
    </Typography>
    <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 1 }}>
      Readiness for browser authentication, offline/native/PWA boundaries, and end-to-end orchestration must be assessed separately.
      This declaration does not establish readiness, deployment, or production evidence; PWA, native, and offline boundaries remain scope-specific.
    </Typography>
  </Panel>;
}

function OrchestrationPanel({ authority }: { authority?: Authority }) {
  const orchestration = authority?.orchestration;
  const assignment = orchestration?.assignment;
  const lanes = orchestration?.lanes ?? [];
  return <Panel title="Astra orchestration">
    <Typography variant="body2" sx={{ mb: 2 }}>
      Astra is the graph-controlled coordinator: it selects the next evidenced task, asks specialists to challenge it,
      and routes failures to recovery. Luna roles do analysis or bounded work; they do not create their own roadmap.
    </Typography>
    {!orchestration && <Typography color="text.secondary">Worker topology has not been observed on this authority pass.</Typography>}
    {orchestration && <>
      <Alert severity="info" sx={{ mb: 2 }}>{orchestration.truth}</Alert>
      <Stack spacing={1.25} sx={{ mb: 2 }}>
        <Typography fontWeight={600}>{label(orchestration.orchestrator.id)} · {label(orchestration.orchestrator.title)}</Typography>
        <Typography variant="body2">Current routing: {pretty(assignment?.state)}{typeof assignment?.selected_node === 'string' ? ` · ${assignment.selected_node}` : ''}</Typography>
        <Typography variant="body2">Parallel specialist lanes: {strings(assignment?.parallel_read_only_lanes).length} of {label(orchestration.concurrency.read_only_parallel_limit)} declared.</Typography>
        <Typography variant="body2">Shared-workspace writers: {label(orchestration.concurrency.shared_workspace_writer_limit)} at a time; independent review remains separate.</Typography>
      </Stack>
      <Typography variant="subtitle2">Declared Luna roles</Typography>
      <Stack direction="row" useFlexGap flexWrap="wrap" gap={1} sx={{ mt: 1 }}>
        {lanes.map(lane => <Chip key={label(lane.id)} size="small" variant="outlined" label={`${label(lane.id)} · ${pretty(lane.mode)}`} />)}
      </Stack>
    </>}
  </Panel>;
}

function ExecutiveStatus({ overview, authority, graph }: { overview?: Overview; authority?: Authority; graph?: Graph }) {
  const blockers = authority?.sweeps.blockers ?? [];
  const checks = overview?.checks ?? [];
  const verifiedChecks = checks.filter(check => label(check.state).startsWith('VERIFIED')).length;
  const currentNode = overview?.ownership ? label(overview.ownership.node) : authority
    ? label(authority.primary.node, 'No task observed') : 'No task observed';
  const currentAction = authority ? pretty(authority.primary.action) : 'waiting for a current graph observation';
  const retainedFindings = overview?.findings.total ?? 0;
  const blockerSummary = blockers.length === 1 ? '1 blocker' : blockers.length + ' blockers';
  const findingSummary = retainedFindings === 1 ? '1 retained finding' : retainedFindings + ' retained findings';
  return <Panel title="Project status at a glance">
    <Alert severity={blockers.length ? 'warning' : 'info'} sx={{ mb: 2 }}>
      {blockers.length ? 'Not ready for production: the current canonical replay reports ' + blockerSummary + '.'
        : 'Production readiness is not established by this view. Only a complete current canonical replay can qualify it.'}
    </Alert>
    <Stack spacing={1.25}>
      <Typography variant="body2"><strong>What is happening now:</strong> The graph is asking for {currentAction} for {currentNode}.</Typography>
      <Typography variant="body2"><strong>What is verified:</strong> {checks.length
        ? 'Verified local checks: ' + verifiedChecks + ' of ' + checks.length + ' currently observed.'
        : 'No registered checks have been observed yet.'} Local checks are engineering evidence only, not product completion.</Typography>
      <Typography variant="body2"><strong>What remains:</strong> {blockers.length
        ? 'The canonical replay reports ' + blockerSummary + '; the retained history contains ' + findingSummary + '.'
        : 'No current canonical blocker is displayed; retained findings still require their own review.'}</Typography>
      <Typography variant="body2"><strong>How progress is measured:</strong> {graph
        ? 'The dependency map currently contains ' + graph.total_nodes + ' nodes and ' + graph.total_edges + ' links. '
        : ''}No percentage is shown yet because unapproved requirements and unknown effort must not be turned into false precision.</Typography>
      <Typography variant="caption" color="text.secondary">This is a read-only explanation of current observations. It cannot approve work, hide a blocker, or make BrightPath ready to ship.</Typography>
    </Stack>
  </Panel>;
}

export function App() {
  const [state, setState] = useState<State | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [, tick] = useState(0);
  useEffect(() => {
    let stopped = false;
    let timer: ReturnType<typeof setTimeout>;
    let controller: AbortController;
    const poll = async () => {
      controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 10000);
      try {
        const response = await fetch('/api/state', { cache: 'no-store', signal: controller.signal,
          headers: { 'X-Brightpath-Renderer': loadedRendererInput } });
        if (!response.ok) throw new Error(`Local observer returned HTTP ${response.status}`);
        const data = await response.json();
        if (data.read_only !== true || !data.views?.activity || !data.views?.overview || !data.views?.graph || !data.views?.authority) {
          throw new Error('Invalid local observer response');
        }
        if (data.views.graph.value) data.views.graph.value.data = decodeGraph(data.views.graph.value.data);
        if (!stopped) { setState(data); setError(null); }
      } catch (failure) {
        if (!stopped) setError(failure instanceof Error ? failure.message : 'Local observer is unavailable');
      } finally {
        clearTimeout(timeout);
        if (!stopped) timer = setTimeout(poll, 2000);
      }
    };
    void poll();
    const clock = setInterval(() => tick(value => value + 1), 1000);
    return () => { stopped = true; clearTimeout(timer); clearInterval(clock); controller?.abort(); };
  }, []);
  const overview = state?.views.overview.value?.data;
  const authority = state?.views.authority.value?.data;
  const graph = state?.views.graph.value?.data;
  const binding = state?.views.overview.value?.binding;
  const current = overview?.ownership;
  return <ThemeProvider theme={theme}><CssBaseline /><Container maxWidth="xl" sx={{ py: { xs: 3, md: 5 }, overflowWrap: 'anywhere' }}>
    <Stack spacing={3}>
      <Stack direction={{ xs: 'column', sm: 'row' }} justifyContent="space-between" gap={2}>
        <Box><Typography variant="overline" color="primary">BRIGHTPATH / ENGINEERING OBSERVER</Typography>
          <Typography component="h1" variant="h4">The work, with evidence.</Typography>
          <Typography color="text.secondary" sx={{ mt: 1 }}>Live local observations of the dependency graph and retained engineering history.</Typography>
        </Box><Stack direction="row" gap={1} alignItems="center"><Chip label="Read-only" color="primary" variant="outlined" /><Chip label="Local machine only" variant="outlined" /></Stack>
      </Stack>
      {error && <Alert severity="error">Connection unavailable: {error}. Any information below is the last received snapshot, not a live result.</Alert>}
      {!state && !error && <LinearProgress aria-label="Connecting to local observer" />}
      {state && state.renderer?.server_state !== 'UNAVAILABLE' && (state.renderer?.input_sha256 !== loadedRendererInput
        || !['CURRENT_BUILD', 'STALE_BUILD'].includes(state.renderer?.state ?? '')) && <Alert severity="warning">
        Reload this page to load matching viewer code. This tab's loaded renderer does not match a verified server input identity.
      </Alert>}
      {state && state.renderer?.server_state === 'UNAVAILABLE' && <Alert severity="warning">
        Viewer build status is temporarily unavailable. Graph observations remain read-only and will retry; this is not a completion or approval signal.
      </Alert>}
      {state && state.renderer?.server_state !== 'CURRENT_BUILD' && state.renderer?.server_state !== 'UNAVAILABLE' && <Alert severity="warning">
        Viewer build: {pretty(state.renderer?.server_state)}. Restart the local viewer to rebuild, then reload this page; fresh graph data does not refresh the running UI code.
      </Alert>}
      <EvidenceId name="Loaded renderer input" value={loadedRendererInput} />
      <EvidenceId name="Server renderer artifact" value={state?.renderer?.server_artifact_sha256} />
      <Typography variant="caption" color="text.secondary">Renderer source/toolchain last checked: {time(state?.renderer?.checked_at)} · refreshed at most every 5 seconds.</Typography>
      <Alert severity="info">This viewer cannot start work, approve reviews, alter evidence, deploy, or advance sweeps. A recorded pass is not automatically current approval.</Alert>
      {state?.collection && <Alert severity={state.collection.blocked ? 'warning' : 'info'}>
        {state.collection.blocked ? 'Collection stopped: ' + state.collection.blocked + '. Restart the viewer after resolving the process issue.'
          : 'Canonical observations share one paced collector. After the initial round, active collection is limited to '
            + Math.round(state.collection.expensive_duty_fraction * 100)
            + '% wall-time duty; this is not a CPU guarantee. Delays may be several minutes. Original ages and errors remain visible.'}
      </Alert>}
      <ExecutiveStatus overview={overview} authority={authority} graph={graph} />
      <RecordedActivity view={state?.views.activity} />
      <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', lg: '1.15fr 1fr' }, gap: 3 }}>
        <Panel title="Current task">
          <Freshness view={state?.views.overview} />
          <Typography variant="h6" component="h3">{current ? label(current.node) : overview ? 'No retained active task' : 'Waiting for ownership observation'}</Typography>
          {current && <><Typography color="text.secondary">Owner: {label(current.owner)} · checkpoint {label(current.seq)}</Typography>
            <Typography sx={{ mt: 2 }}>{label(current.summary, 'No checkpoint summary recorded.')}</Typography>
            <Typography variant="body2" sx={{ mt: 1 }}>Checkpoint next step: {label(current.next_action, 'Not recorded')}</Typography>
            <EvidenceId name="Handoff" value={current.id} /></>}
          <Divider sx={{ my: 2 }} /><Freshness view={state?.views.authority} binding={binding} />
          <Typography variant="subtitle2">Primary graph instruction (observed only)</Typography>
          <Typography>{authority ? pretty(authority.primary.action) : 'Not observed yet'}</Typography>
          {typeof authority?.primary.reason === 'string' && <Typography variant="body2" color="text.secondary">{label(authority.primary.reason)}</Typography>}
        </Panel>
        <Panel title="Running checks & results">
          <Freshness view={state?.views.overview} />
          {!overview && <Typography color="text.secondary">Waiting for registered check observation.</Typography>}
          {overview?.checks.map(check => <Box key={label(check.id)} sx={{ mb: 2 }}>
            <Stack direction="row" justifyContent="space-between" gap={1}><Typography fontWeight={600}>{label(check.id)}</Typography><Status value={check.state} /></Stack>
            {typeof check.reason === 'string' && <Typography variant="body2" color="text.secondary">{label(check.reason)}</Typography>}
            {strings(check.waiting_on).length > 0 && <Typography variant="body2">Requires: {strings(check.waiting_on).join(', ')}</Typography>}
          </Box>)}
          <Typography variant="caption" color="text.secondary">Durations below come from retained, hash-matched test logs. Live start time is not retained by the existing executor, so live elapsed time is unknown.</Typography>
        </Panel>
      </Box>
      <Panel title="Dependency graph"><Freshness view={state?.views.graph} binding={binding} />
        {graph ? <GraphView graph={graph} current={typeof current?.node === 'string' ? current.node : undefined} />
          : <Typography color="text.secondary">Waiting for graph observation.</Typography>}
      </Panel>
      <OrchestrationPanel authority={authority} />
      <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', lg: '1fr 1fr' }, gap: 3 }}>
        <Panel title="Blockers & retained findings"><Freshness view={state?.views.overview} />
          <HistoryList history={overview?.findings} empty="No retained findings. This is not a clean-sweep claim.">{item => <>
            <Typography fontWeight={600}>{label(item.id)}</Typography><Typography variant="caption">{label(item.clause)}</Typography>
            <Typography variant="body2">{label(item.detail)}</Typography>
          </>}</HistoryList>
        </Panel>
        <Panel title="Sweep qualification"><Freshness view={state?.views.authority} binding={binding} />
          <Typography variant="body2" sx={{ mb: 2 }}>The target is a fresh zero anchor followed by two complete unchanged qualified repeats. Local workflow checks do not count.</Typography>
          {!authority && <Typography color="text.secondary">Canonical qualification has not been observed. No sweep count can be claimed.</Typography>}
          {authority?.sweeps.authority_evidence.map((item, index) => <Stack key={index} direction="row" justifyContent="space-between" sx={{ my: 1 }}>
            <Typography>{label(item.id)}</Typography><Status value={item.state} /></Stack>)}
          {authority?.sweeps.blockers.map((reason, index) => <Alert key={index} severity="warning" sx={{ my: 1 }}>{reason}</Alert>)}
          {authority && <Typography variant="caption" color="text.secondary">{authority.sweeps.note}</Typography>}
        </Panel>
        <Panel title="Review evidence"><Freshness view={state?.views.overview} />
          <Freshness view={state?.views.authority} binding={binding} />
          {authority && <Box sx={{ mb: 2 }}>
            <Typography variant="subtitle2">Current admission observations</Typography>
            {authority.completion_observation === 'NOT_OBSERVED' && <Alert severity="info" sx={{ my: 1 }}>
              Task completion was not observed on this primary branch. An empty list does not mean all tasks are complete.
            </Alert>}
            {[{ ...authority.bootstrap, id: 'GRAPH-TASKS' }, ...authority.completion].map(item => <Box key={label(item.id)} sx={{ mt: 1 }}>
              <Stack direction="row" justifyContent="space-between" gap={1}><Typography variant="body2">{label(item.id)}</Typography><Status value={item.state} /></Stack>
              {typeof item.reason === 'string' && <Typography variant="caption" color="text.secondary">{item.reason}</Typography>}
            </Box>)}
          </Box>}
          <Typography variant="body2" color="text.secondary" sx={{ mb: 1 }}>Historical responses below do not grant present authority.</Typography>
          {overview?.reviews.ordering && <Typography variant="caption" color="text.secondary">{overview.reviews.ordering}</Typography>}
          <HistoryList history={overview?.reviews} empty="No retained prerequisite or task-completion reviews.">{item => <>
            <Stack direction="row" justifyContent="space-between" gap={1}><Typography fontWeight={600}>{label(item.task)}</Typography><Status value={item.recorded_decision} /></Stack>
            <Typography variant="body2">{label(item.kind)} · {label(item.reviewer)}</Typography>
            {typeof item.reason === 'string' && <Typography variant="body2" color="warning.main">{item.reason}</Typography>}
            <EvidenceId name="Request" value={item.request_sha256} /><EvidenceId name="Review" value={item.review_sha256} />
          </>}</HistoryList>
        </Panel>
        <Panel title="Changes & recovery history"><Freshness view={state?.views.overview} />
          <HistoryList history={overview?.scopes} empty="No retained implementation scopes.">{item => <>
            <Stack direction="row" justifyContent="space-between" gap={1}><Typography fontWeight={600}>{label(item.task)}</Typography><Status value={item.recorded_decision} /></Stack>
            <Typography variant="body2">{item.recovery ? 'Inverse recovery' : item.repair ? 'Failed-change repair' : 'Implementation scope'} · {item.closed ? 'closed nonterminally' : 'not closed'}</Typography>
            <Typography variant="body2">Recorded application: {label(item.application, 'not recorded')}</Typography>
            <Typography variant="caption" color="text.secondary">{strings(item.paths).join(', ')}</Typography>
            <EvidenceId name="Scope" value={item.id} /><EvidenceId name="Review" value={item.review_sha256} />
            <EvidenceId name="Closure" value={item.closure_sha256} />
          </>}</HistoryList>
        </Panel>
      </Box>
      <Panel title="Execution history"><Freshness view={state?.views.overview} />
        <HistoryList history={overview?.attempts} empty="No retained attempts.">{item => <>
          <Stack direction={{ xs: 'column', sm: 'row' }} justifyContent="space-between" gap={1}>
            <Typography fontWeight={600}>{label(item.task)} · {item.live ? 'process observed live' : pretty(item.recorded_state)}</Typography>
            <Stack direction="row" gap={1} alignItems="center"><Typography variant="body2">Test duration: {duration(item.duration_seconds)}</Typography><Status value={item.current_state} /></Stack>
          </Stack><EvidenceId name="Attempt" value={item.id} />
          {item.live === true && typeof item.viewer_observed_live_since === 'string' && typeof item.viewer_last_observed_live_at === 'string' && <Typography variant="body2" color="text.secondary">
            First-to-latest live observation: {duration((Date.parse(item.viewer_last_observed_live_at) - Date.parse(item.viewer_observed_live_since)) / 1000)}; actual start time unknown.
          </Typography>}
          <EvidenceId name="Report" value={item.report_sha256} /><EvidenceId name="Log" value={item.log_sha256} />
        </>}</HistoryList>
      </Panel>
      <ArchitecturePanel />
      <Typography variant="caption" color="text.secondary">Each view is timestamped separately. A stale, unavailable, or source-mismatched observation is never current permission. Stop the local server to close access; the retained graph and evidence remain unchanged.</Typography>
    </Stack>
  </Container></ThemeProvider>;
}

const element = document.getElementById('root');
if (!element) throw new Error('Dashboard root is missing');
createRoot(element).render(<App />);
