import { useCallback, useEffect, useRef, useState } from 'react';
import { Alert, Button, CircularProgress, Stack } from '@mui/material';
import { quoteLifetime, type SelfSignupPort, type SignupQuote } from '@/lib/api/self-signup/contract';
import { useSignupResource } from '@/lib/api/self-signup/use-signup-resource';
import { CustomPlanPriceSummary } from './CustomPlanPriceSummary';

export type CustomPlanConfig = SignupQuote;
interface Props {
  onNext: (quote: SignupQuote) => void | Promise<void>;
  onBack: () => void;
  client?: SelfSignupPort;
  country?: string;
  expectedStudents?: number;
}
const unavailable = async (): Promise<SignupQuote | null> => null;
export function CustomPlanStep({ onNext, onBack, client, country, expectedStudents }: Props) {
  const load = useCallback(async () => {
    const quote = client && country !== undefined && expectedStudents !== undefined ?
      await client.quote({ country, expectedStudents }) : await unavailable();
    if (quote && (quote.country !== country || quote.quantity !== expectedStudents || quote.basis !== 'expected')) {
      throw new Error('Quote scope mismatch');
    }
    return quote;
  }, [client, country, expectedStudents]);
  const resource = useSignupResource(load, quoteLifetime);
  const currentLoad = useRef(load);
  currentLoad.current = load;
  const mounted = useRef(true);
  useEffect(() => { mounted.current = true; return () => { mounted.current = false; }; }, []);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState(false);
  async function continueWithQuote() {
    if (!resource.value || submitting) return;
    setSubmitting(true); setError(false);
    try {
      const current = await load();
      if (!mounted.current || currentLoad.current !== load) return;
      if (!current || !sameQuote(current, resource.value)) {
        await resource.refresh();
        setError(true);
        return;
      }
      await onNext(current);
    } catch { setError(true); }
    finally { setSubmitting(false); }
  }
  return <Stack spacing={2}>
    {resource.busy && <CircularProgress aria-label="Loading price list" />}
    {(resource.error || error) && <Alert severity="warning">The quote could not be confirmed or has changed. Reload and review before continuing.</Alert>}
    {!resource.busy && !resource.value && <Alert severity="info">Pricing is not available until a published price list is supplied for this school.</Alert>}
    {resource.value && <CustomPlanPriceSummary quote={resource.value} />}
    <Stack direction="row" spacing={2}>
      <Button onClick={onBack} disabled={submitting}>Back</Button>
      <Button onClick={() => void resource.refresh()} disabled={submitting || resource.busy}>Reload price list</Button>
      <Button onClick={() => void continueWithQuote()} disabled={!resource.value || submitting || resource.busy}>Continue</Button>
    </Stack>
  </Stack>;
}

function sameQuote(left: SignupQuote, right: SignupQuote): boolean {
  return Object.entries(left).every(([field, value]) => field === 'serverNow' || Reflect.get(right, field) === value);
}