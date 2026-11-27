/**
 * Feature 76 [View: Webhooks (tenant administrator)], FR-002/FR-003/FR-013.
 *
 * Backend-only (no settings JSON, no client secret). The server is the first
 * gate: a disabled-operation or not-admitted code renders the denied page,
 * discriminated by envelope code, never by HTTP status. Online-only: the
 * offline banner disables every control and nothing is queued.
 */
import { useState } from 'react';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Card from '@mui/material/Card';
import CardContent from '@mui/material/CardContent';
import CardHeader from '@mui/material/CardHeader';
import Typography from '@mui/material/Typography';
import AddIcon from '@mui/icons-material/Add';
import { useOnlineStatus } from '@/hooks/useOnlineStatus';
import { useWebhookSubscriptions } from '@/hooks/useWebhookSubscriptions';
import type {
  WebhookSecretReveal,
  WebhookSubscriptionView,
} from '@/lib/api/integrations/webhook-subscriptions';
import { describeWebhookError, type WebhookErrorInfo } from './webhook-view-helpers';
import { WebhookCreateSubscriptionDialog } from './WebhookCreateSubscriptionDialog';
import { WebhookDeliveriesDialog } from './WebhookDeliveriesDialog';
import { WebhookSecretRevealDialog } from './WebhookSecretRevealDialog';
import { WebhooksList, type WebhookRowAction } from './WebhooksList';
import {
  WebhookConfirmDialog,
  WebhooksDenied,
  WebhooksEmpty,
  WebhooksError,
  WebhooksLoading,
  WebhooksOfflineBanner,
} from './WebhookViewStates';

type Confirm = { kind: 'rotate' | 'revoke'; webhook: WebhookSubscriptionView } | null;
type Reveal = { title: string; secret: string | null } | null;

export function WebhooksView() {
  const online = useOnlineStatus();
  const offline = !online;
  const hooks = useWebhookSubscriptions();
  const [createOpen, setCreateOpen] = useState(false);
  const [confirm, setConfirm] = useState<Confirm>(null);
  const [reveal, setReveal] = useState<Reveal>(null);
  const [deliveriesFor, setDeliveriesFor] = useState<WebhookSubscriptionView | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [actionError, setActionError] = useState<WebhookErrorInfo | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [deniedByAction, setDeniedByAction] = useState(false);

  const listError = hooks.error ? describeWebhookError(hooks.error) : null;
  const denied = hooks.organizationId === null || deniedByAction || listError?.denied === true;

  const fail = (error: unknown) => {
    const info = describeWebhookError(error);
    if (info.denied) setDeniedByAction(true);
    else setActionError(info);
  };

  const run = async (webhook: WebhookSubscriptionView, task: () => Promise<unknown>, done: string) => {
    setBusyId(webhook.id);
    setActionError(null);
    setNotice(null);
    try {
      await task();
      setNotice(done);
    } catch (error) {
      fail(error);
    } finally {
      setBusyId(null);
    }
  };

  const showReveal = (result: WebhookSecretReveal, title: string) =>
    setReveal({ title, secret: result.secret });

  const onAction = (action: WebhookRowAction, webhook: WebhookSubscriptionView) => {
    if (offline) return;
    switch (action) {
      case 'verify':
        void run(webhook, () => hooks.verify.mutateAsync(webhook.id), 'Destination verified.');
        return;
      case 'enable':
      case 'disable':
        void run(
          webhook,
          () => hooks.setEnabled.mutateAsync({ webhook, enabled: action === 'enable' }),
          action === 'enable' ? 'Webhook enabled.' : 'Webhook disabled.',
        );
        return;
      case 'rotate':
      case 'revoke':
        setConfirm({ kind: action, webhook });
        return;
      case 'deliveries':
        setDeliveriesFor(webhook);
    }
  };

  const onConfirm = () => {
    if (!confirm) return;
    const { kind, webhook } = confirm;
    setConfirm(null);
    if (kind === 'revoke') {
      void run(webhook, () => hooks.revoke.mutateAsync(webhook.id), 'Webhook revoked. Pending deliveries stop.');
      return;
    }
    void run(
      webhook,
      async () => showReveal(await hooks.rotate(webhook.id), 'New signing secret'),
      'Secret rotated. The previous key stays valid during the overlap window.',
    );
  };

  if (denied) return <WebhooksDenied />;

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
      {offline && <WebhooksOfflineBanner />}
      <Card>
        <CardHeader
          title="Webhooks"
          subheader="Send signed event notifications to a verified HTTPS address."
          action={
            <Button
              variant="contained"
              startIcon={<AddIcon />}
              onClick={() => setCreateOpen(true)}
              disabled={offline}
            >
              Add webhook
            </Button>
          }
        />
        <CardContent>
          <Typography role="status" aria-live="polite" variant="body2" sx={{ mb: notice ? 1 : 0 }}>
            {notice}
          </Typography>
          {actionError && (
            <Box sx={{ mb: 2 }}>
              <WebhooksError info={actionError} />
            </Box>
          )}
          {hooks.isLoading ? (
            <WebhooksLoading />
          ) : listError ? (
            <WebhooksError info={listError} onRetry={offline ? undefined : () => void hooks.refetch()} />
          ) : hooks.webhooks.length === 0 ? (
            <WebhooksEmpty />
          ) : (
            <>
              <WebhooksList webhooks={hooks.webhooks} offline={offline} busyId={busyId} onAction={onAction} />
              {hooks.hasNextPage && (
                <Button
                  sx={{ mt: 1 }}
                  onClick={() => void hooks.fetchNextPage()}
                  disabled={offline || hooks.isFetchingNextPage}
                >
                  Load more
                </Button>
              )}
            </>
          )}
          {hooks.webhooks.some((w) => w.status === 'PENDING_VERIFICATION') && (
            <Alert severity="info" sx={{ mt: 2 }}>
              A new webhook receives no events until its destination is verified.
            </Alert>
          )}
        </CardContent>
      </Card>

      <WebhookCreateSubscriptionDialog
        open={createOpen}
        disabled={offline}
        onClose={() => setCreateOpen(false)}
        onCreate={hooks.create}
        onCreated={(result) => {
          setCreateOpen(false);
          showReveal(result, 'Webhook created');
        }}
      />
      <WebhookConfirmDialog
        open={confirm !== null}
        title={confirm?.kind === 'revoke' ? 'Revoke webhook?' : 'Rotate signing secret?'}
        body={
          confirm?.kind === 'revoke'
            ? `Deliveries to ${confirm.webhook.destination_host} stop before the next attempt. This cannot be undone.`
            : 'A new secret is shown once. The previous key stays valid for the overlap window so your receiver can switch.'
        }
        confirmLabel={confirm?.kind === 'revoke' ? 'Revoke' : 'Rotate'}
        danger={confirm?.kind === 'revoke'}
        pending={busyId !== null || hooks.secretActionPending}
        onCancel={() => setConfirm(null)}
        onConfirm={onConfirm}
      />
      <WebhookSecretRevealDialog
        open={reveal !== null}
        secret={reveal?.secret ?? null}
        title={reveal?.title ?? ''}
        onClose={() => setReveal(null)}
      />
      <WebhookDeliveriesDialog
        webhookId={deliveriesFor?.id ?? null}
        destinationHost={deliveriesFor?.destination_host ?? ''}
        offline={offline}
        onClose={() => setDeliveriesFor(null)}
      />
    </Box>
  );
}
