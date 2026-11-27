/**
 * Attendance policy administration (feature 31: FR-011, FR-012;
 * BP-ATTENDANCE-POLICY-001). A school administrator drafts a configuration
 * (sessions, enabled statuses, correction window) and publishes it
 * deliberately; publishing supersedes the previous version as one version.
 * There is no default policy and no bulk-present setting
 * (BP-ATTENDANCE-BULK-001 stays disabled in FIRST_SCHOOL_PORTAL_V1).
 */
import { useCallback, useEffect, useRef, useState } from 'react';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Card from '@mui/material/Card';
import CardContent from '@mui/material/CardContent';
import CircularProgress from '@mui/material/CircularProgress';
import Typography from '@mui/material/Typography';
import { PageHeader } from '@/components/shared/PageHeader';
import {
  type AttendancePolicyConfiguration,
  type AttendancePolicyVersion,
  createPolicyDraft,
  getCurrentPolicy,
  listPolicies,
  newIntentId,
  publishPolicy,
  readAttendanceRefusal,
} from '@/lib/api/attendance-configured';
import { PolicyDraftForm } from './configured/PolicyDraftForm';
import { PolicyVersionList } from './configured/PolicyVersionList';

const refusalText = (error: unknown) =>
  readAttendanceRefusal(error)?.message ?? 'The request failed. Try again; it will not be applied twice.';

export default function AttendancePolicyAdmin() {
  const [current, setCurrent] = useState<AttendancePolicyVersion | null>(null);
  const [versions, setVersions] = useState<AttendancePolicyVersion[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  // Stable intents: a retry after a failure reuses the same one, so a lost
  // response can never create a second draft or a second publication.
  const draftIntent = useRef<{ key: string; intent: string } | null>(null);
  const publishIntents = useRef(new Map<string, string>());

  const refresh = useCallback(async () => {
    const [currentVersion, page] = await Promise.all([getCurrentPolicy(), listPolicies({ limit: 20 })]);
    setCurrent(currentVersion);
    setVersions(page.data);
  }, []);

  useEffect(() => {
    refresh()
      .catch((e: unknown) => setError(refusalText(e)))
      .finally(() => setLoading(false));
  }, [refresh]);

  const saveDraft = async (configuration: AttendancePolicyConfiguration) => {
    const key = JSON.stringify(configuration);
    if (draftIntent.current?.key !== key) draftIntent.current = { key, intent: newIntentId() };
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const draft = await createPolicyDraft(draftIntent.current.intent, configuration);
      draftIntent.current = null;
      setNotice(`Draft version ${draft.version_no} saved. Publish it when it is reviewed.`);
      await refresh();
    } catch (e: unknown) {
      setError(refusalText(e));
    } finally {
      setBusy(false);
    }
  };

  const publish = async (versionId: string) => {
    const intent = publishIntents.current.get(versionId) ?? newIntentId();
    publishIntents.current.set(versionId, intent);
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const published = await publishPolicy(versionId, intent);
      publishIntents.current.delete(versionId);
      setNotice(`Version ${published.version_no} is now the published attendance policy.`);
      await refresh();
    } catch (e: unknown) {
      setError(refusalText(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      <PageHeader
        title="Attendance policy"
        description="Configure sessions and statuses. Learners always start unmarked; there is no default and no mark-all."
      />
      {loading && <CircularProgress aria-label="Loading" />}
      {error && <Alert severity="error">{error}</Alert>}
      {notice && <Alert severity="success">{notice}</Alert>}
      {!loading && (
        <Card>
          <CardContent>
            <Typography variant="h6" gutterBottom>
              Current version
            </Typography>
            {current ? (
              <Typography data-testid="current-policy">
                Version {current.version_no}: sessions {current.configuration?.sessions.map((s) => s.id).join(', ')};
                statuses {current.configuration?.statuses.join(', ')}
              </Typography>
            ) : (
              <Alert severity="warning" data-testid="no-current-policy">
                No attendance policy is published. Sessions cannot be opened until one is.
              </Alert>
            )}
          </CardContent>
        </Card>
      )}
      <Card>
        <CardContent>
          <Typography variant="h6" gutterBottom>
            New draft
          </Typography>
          <PolicyDraftForm busy={busy} onSubmit={(c) => void saveDraft(c)} />
        </CardContent>
      </Card>
      {versions.length > 0 && (
        <Card>
          <CardContent>
            <Typography variant="h6" gutterBottom>
              Versions
            </Typography>
            <PolicyVersionList versions={versions} busy={busy} onPublish={(id) => void publish(id)} />
          </CardContent>
        </Card>
      )}
    </Box>
  );
}
