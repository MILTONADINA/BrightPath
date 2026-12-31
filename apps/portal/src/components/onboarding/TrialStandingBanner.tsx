import { useRef, useState } from 'react';
import { Alert, Button, CircularProgress, Stack, Typography } from '@mui/material';
import { newIntentId } from '@/lib/api/auth/web-session-helpers';
import { signupRefusalMessage } from '@/lib/api/self-signup/refusal';
import { standingLifetime, type SelfSignupPort } from '@/lib/api/self-signup/contract';
import { useSignupResource } from '@/lib/api/self-signup/use-signup-resource';
import { CustomPlanPriceSummary } from './CustomPlanPriceSummary';

export function TrialStandingBanner({ client }: { client: SelfSignupPort }) {
  const [owner, setOwner] = useState(client);
  const [revision, setRevision] = useState(0);
  if (owner !== client) { setOwner(client); setRevision(revision + 1); }
  return <Standing key={revision} client={client} />;
}
function Standing({ client }: { client: SelfSignupPort }) {
  const resource = useSignupResource(client.standing, standingLifetime);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');
  const lock = useRef(false);
  const paymentIntents = useRef(new Map<string, string>());
  const exportIntent = useRef<string>();
  const value = resource.value;
  async function pay() {
    if (!value?.canPay || !value.quote || lock.current || value.state === 'restricted') return;
    lock.current = true; setBusy(true); setNotice('');
    const quoteIdentity = `${value.quote.quoteId}:${value.quote.priceVersion}`;
    let intent = paymentIntents.current.get(quoteIdentity);
    if (!intent) { intent = newIntentId(); paymentIntents.current.set(quoteIdentity, intent); }
    try {
      const result = await client.pay({ quoteId: value.quote.quoteId, priceVersion: value.quote.priceVersion }, intent);
      setNotice(result.status === 'verified' ? 'Payment verified by the server. Checking current access.' :
        'Payment is being confirmed. Do not pay again; refresh to check the server result.');
      await resource.refresh();
    } catch (error) { setNotice(signupRefusalMessage(error, 'Payment result is unknown. Refresh to check before trying again.')); await resource.refresh(); }
    finally { lock.current = false; setBusy(false); }
  }
  async function requestExport() {
    if (!value?.canExport || lock.current) return;
    lock.current = true; setBusy(true);
    exportIntent.current ??= newIntentId();
    try { await client.requestExport(exportIntent.current); setNotice('Export requested. The server will prepare your authorized data.'); }
    catch (error) { setNotice(signupRefusalMessage(error, 'Export could not be confirmed. Try again with the same request.')); }
    finally { lock.current = false; setBusy(false); }
  }
  return <Stack component="section" aria-label="School subscription standing" spacing={2}>
    <Typography component="h2" variant="h6">School access and billing</Typography>
    {resource.busy && <CircularProgress aria-label="Checking subscription standing" />}
    {resource.error && <Alert severity="warning">Current access and price are unavailable. Connect and refresh; no payment or write access is inferred.</Alert>}
    {notice && <Alert severity="info">{notice}</Alert>}
    {value && <>
      {value.state === 'trial' && <Alert severity="info">
        Free trial: {value.daysLeft} days left. Ends {value.trialEndsAt} (server time).
        {value.reminderDays !== null && ` Reminder: ${value.reminderDays} days remaining.`}
      </Alert>}
      {value.state === 'read_only' && <Alert severity="warning">
        Read-only: you can view and export authorized data. Nothing is deleted for non-payment. A server-verified payment can reopen access.
      </Alert>}
      {value.state === 'restricted' && <Alert severity="warning">School access is restricted. Payment alone does not lift a restriction.</Alert>}
      {value.state === 'paid' && <Alert severity="success">Paid access confirmed by the server.</Alert>}
      {value.state === 'grace' && <Alert severity="warning">Renewal overdue: full access is in the server-approved grace period.</Alert>}
      {value.quote ? <CustomPlanPriceSummary quote={value.quote} /> :
        <Alert severity="info">An exact price is not available. No fallback price is used.</Alert>}
      {value.paidPeriodStartsAt && <Typography>Your paid period starts {value.paidPeriodStartsAt} (server time).</Typography>}
      {value.state === 'trial' && <Typography>Paying early does not shorten the trial; the paid period starts when the trial ends.</Typography>}
      {value.canPay && value.state !== 'restricted' && value.quote && <Button disabled={busy} onClick={() => void pay()}>
        {value.state === 'read_only' ? 'Pay to reopen' : value.state === 'trial' ? 'Pay early' : 'Pay renewal'}
      </Button>}
      {value.canExport && <Button disabled={busy} onClick={() => void requestExport()}>Export data</Button>}
    </>}
    <Button disabled={busy || resource.busy} onClick={() => void resource.refresh()}>Refresh standing</Button>
  </Stack>;
}
