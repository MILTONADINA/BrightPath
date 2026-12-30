/** SEC-127: installing BFF HTTP is not profile activation or bearer admission. */
import { deriveCredentialChannel } from '../auth/web-credentials/credential-channel';
import type { ExecutionIdentity } from './release-authority-execution-boundary.helper';

/** Reuse the business boundary's durable relationship resolver, never request scope. */
export function resolveBffSessionExecution(
  input: object,
  resolveAttested: () => ExecutionIdentity | null,
): ExecutionIdentity | null {
  if (deriveCredentialChannel(input) !== 'BFF_SESSION') return null;
  return resolveAttested();
}
