import { useState } from 'react';
import Alert from '@mui/material/Alert';
import Button from '@mui/material/Button';
import Paper from '@mui/material/Paper';
import Stack from '@mui/material/Stack';
import Tabs from '@mui/material/Tabs';
import Tab from '@mui/material/Tab';
import Typography from '@mui/material/Typography';
import { useQueryClient } from '@tanstack/react-query';
import { useAuth } from '@/contexts/AuthContext';
import { useOnline } from '@/pages/academic/versions/academic-version-helpers';
import { AcademicOfflineBanner } from '@/pages/academic/versions/AcademicVersionStates';
import { callOperation } from '../recordApi';
import { Failure } from '../RecordStates';
import { AccessForm } from './AccessForm';
import { AccessIntents } from './access-intent';
import { useAccessPage, type Row, type Family, type Scope } from './access-page';
import { copy } from './strings';

function FamilyPage({ scope, intents }: { scope: Scope; intents: AccessIntents }) {
  const client = useQueryClient();
  const history = useAccessPage(scope, 'history');
  const [withdrawal, setWithdrawal] = useState<Row>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<unknown>();
  const [saved, setSaved] = useState(0);
  const rows = history.data?.pages.flatMap((page) => page.data) ?? [];
  async function act(action: 'draft' | 'publish', body: object) {
    if (busy) return;
    setBusy(true);
    setError(undefined);
    try {
      const sent = await intents.run(scope.school, `${scope.family}:${action}`, body, (intentId) =>
        callOperation(
          action === 'draft' ? 'LmsAccessController_draft' : 'LmsAccessController_publish',
          {
            path: { family: scope.family },
            data: { ...body, intentId },
            headers: { 'Idempotency-Key': intentId },
          }
        )
      );
      if (!sent) return;
      setWithdrawal(undefined);
      setSaved((count) => count + 1);
      await client.invalidateQueries({ queryKey: ['learning-access', scope.school, scope.family] });
    } catch (cause) {
      setError(cause);
    } finally {
      setBusy(false);
    }
  }
  if (history.isLoading) return <Typography role="status">{copy.loading}</Typography>;
  if (history.isError)
    return (
      <Stack>
        <Failure error={history.error} />
        <Alert severity="info">{copy.unavailable}</Alert>
        <Button onClick={() => void history.refetch()}>{copy.retry}</Button>
      </Stack>
    );
  return (
    <Stack spacing={2}>
      {error ? (
        <Failure error={error} />
      ) : (
        saved > 0 && <Alert severity="success">{copy.saved}</Alert>
      )}
      {rows.length === 0 && <Alert severity="info">{copy.empty}</Alert>}
      <AccessForm
        key={`${saved}:${withdrawal?.id ?? ''}`}
        scope={scope}
        withdrawal={withdrawal}
        cancel={() => setWithdrawal(undefined)}
        busy={busy}
        send={(body) => void act('draft', body)}
      />
      <Typography variant="h6" component="h2">
        {copy.history}
      </Typography>
      <Button disabled={history.isFetching} onClick={() => void history.refetch()}>
        {copy.refresh}
      </Button>
      {rows.map((row) => (
        <Paper
          key={row.id}
          component="article"
          variant="outlined"
          sx={{ p: 2, overflowWrap: 'anywhere' }}
        >
          <Typography variant="subtitle1">
            {copy[row.target]} · {copy.version} {row.version} · {copy[row.state]} ·{' '}
            {row.published ? copy.published : copy.draft}
          </Typography>
          <Typography>{row.label}</Typography>
          {row.projection && (
            <Typography>
              {copy.projection}: {copy[row.projection]}
            </Typography>
          )}
          <Typography>
            {copy.from}: {new Date(row.from).toLocaleString()} –{' '}
            {new Date(row.until).toLocaleString()}
          </Typography>
          <Typography>
            {copy.reason}: {row.reason}
          </Typography>
          <Typography>
            {copy.evidence}: {row.evidence}
          </Typography>
          <Typography>
            {copy.provenance}: {row.provenance}
          </Typography>
          {row.reviewable && !history.isFetching && (
            <Button disabled={busy} onClick={() => void act('publish', { draftId: row.id })}>
              {copy.publish}
            </Button>
          )}
          {row.current && row.published && row.state === 'approved' && (
            <Button disabled={busy} onClick={() => setWithdrawal(row)}>
              {copy.withdraw}
            </Button>
          )}
        </Paper>
      ))}
      {history.hasNextPage && (
        <Button disabled={history.isFetching} onClick={() => void history.fetchNextPage()}>
          {copy.more}
        </Button>
      )}
    </Stack>
  );
}

export default function LearningAccessPage() {
  const { user, getCurrentTenantId, getCurrentOrganizationId } = useAuth();
  const [family, setFamily] = useState<Family>('guardian_access');
  const [intents] = useState(() => new AccessIntents());
  const online = useOnline();
  const schoolId = getCurrentOrganizationId();
  const tenant = getCurrentTenantId();
  if (!user || !schoolId || !tenant) return <Alert severity="info">{copy.school}</Alert>;
  const school = JSON.stringify([tenant, schoolId, user.id]);
  return (
    <Stack spacing={2} sx={{ maxWidth: 800, mx: 'auto', p: 2 }}>
      <Typography variant="h4" component="h1">
        {copy.title}
      </Typography>
      <Tabs
        value={family}
        onChange={(_, next: Family) => setFamily(next)}
        aria-label={copy.title}
        variant="scrollable"
      >
        <Tab value="guardian_access" label={copy.guardian_access} />
        <Tab value="accommodations" label={copy.accommodations} />
      </Tabs>
      {online ? (
        <FamilyPage key={`${school}:${family}`} scope={{ school, family }} intents={intents} />
      ) : (
        <AcademicOfflineBanner online={online} />
      )}
    </Stack>
  );
}
