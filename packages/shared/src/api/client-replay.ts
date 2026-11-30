import type { InternalAxiosRequestConfig } from 'axios';
import type { AuthenticatedApiClientOptions } from './client-types';
import {
  captureReplayBinding,
  decideClientReplay,
  type ClientReplayTrigger,
  type ReplayBinding,
  type ReplayDecision,
} from './replay-policy-guard';

function idempotencyKeyOf(
  config: InternalAxiosRequestConfig,
): string | undefined {
  const headers = config.headers as
    | (Record<string, unknown> & { get?: (name: string) => unknown })
    | undefined;
  const read = (name: string): unknown =>
    typeof headers?.get === 'function' ? headers.get(name) : headers?.[name];
  const value = read('Idempotency-Key') ?? read('X-Idempotency-Key');
  return typeof value === 'string' && value !== '' ? value : undefined;
}

export async function currentReplayBinding(
  options: AuthenticatedApiClientOptions,
  config: InternalAxiosRequestConfig,
): Promise<ReplayBinding | null> {
  try {
    const session = await options.getReplaySessionContext?.();
    return captureReplayBinding(
      config.replayPolicy,
      session,
      idempotencyKeyOf(config),
      config.data,
    );
  } catch {
    return null;
  }
}

/** FR-011: may this request be resent for the trigger? */
export async function replayDecision(
  options: AuthenticatedApiClientOptions,
  trigger: ClientReplayTrigger,
  config: InternalAxiosRequestConfig,
  cause: unknown,
): Promise<ReplayDecision> {
  const decision = decideClientReplay({
    trigger,
    method: config.method,
    policy: config.replayPolicy,
    original: config.__replayBinding,
    current: config.__replayBinding
      ? await currentReplayBinding(options, config)
      : null,
    cause,
  });
  if (decision.action === 'RECONCILE') {
    options.events?.replayRefused?.(decision.error);
  }
  return decision;
}
