import { apiErrorCode, isReleaseDisabledError } from '@/lib/api/step-up-signal';

type Refusal = { response?: { data?: { error?: {
  message?: string; details?: { unsupported?: { term: string; dimension: string }[]; missing?: string[]; keys?: string[] };
} } } };

/** The server's reason and each claim it names; the generic sentence without them. */
function unsupportedClaims(error: unknown) {
  const refusal = (error as Refusal).response?.data?.error;
  const claims = refusal?.details?.unsupported ?? [];
  if (!refusal?.message || claims.length === 0)
    return 'This text includes unsupported claims. Review the profile evidence before publishing.';
  return `${refusal.message} Unsupported: ${claims.map(claim => `${claim.term} (${claim.dimension})`).join(', ')}.`;
}

/** A refusal's own sentence, with the missing fields or keys it names. */
function serverReason(error: unknown) {
  const refusal = (error as Refusal).response?.data?.error;
  if (!refusal?.message) return null;
  const named = [...(refusal.details?.missing ?? []), ...(refusal.details?.keys ?? [])];
  return named.length ? `${refusal.message} Missing: ${named.join(', ')}.` : refusal.message;
}

export function evidenceFailure(error: unknown) {
  if (isReleaseDisabledError(error)) return 'This operation is not available in this release.';
  switch (apiErrorCode(error)) {
    case 'OPERATOR_ROSTER_UNVERIFIED': return 'No verified operator roster is installed. Ask the deployment owner to install one.';
    case 'PROFILE.CAPABILITY.NOT_GRANTED':
      return 'Access refused. Check that a verified operator roster is installed and grants this action. Approval needs another operator’s exact submission.';
    case 'PROFILE.CLAIM.UNSUPPORTED': return unsupportedClaims(error);
    case 'LIFECYCLE.STEP_UP.REQUIRED': return 'Confirmation expired. Confirm your identity again.';
    case 'PROFILE.INTENT.CONFLICT': return 'This request conflicts with a previous submission. Check its status before continuing.';
    case 'OPS.SIGNAL.INVENTORY_EXISTS': return 'This inventory already exists.';
    default: return serverReason(error) ?? 'Could not complete this action. Check the evidence and your access.';
  }
}

export function measuredBody(form: FormData, profile_key: string) {
  const text = (field: string) => String(form.get(field) ?? '').trim();
  const number = (field: string) => Number(text(field));
  const start = new Date(text('window_start'));
  const end = new Date(text('window_end'));
  if (!(start < end)) return null;
  return {
    profile_key, metric: text('metric'), unit: text('unit'), value: text('value'),
    device: { model: text('model'), os: text('os'), browser: text('browser'), ram_mb: number('ram_mb'), storage_gb: number('storage_gb') },
    network: { name: text('name'), downlink_kbps: number('downlink_kbps'), rtt_ms: number('rtt_ms') },
    power_condition: text('power_condition'), storage_condition: text('storage_condition'),
    owner: text('owner'), evidence_ref: text('evidence_ref'), percentile: number('percentile'), sample_size: number('sample_size'),
    window_start: start.toISOString(), window_end: end.toISOString(),
  };
}