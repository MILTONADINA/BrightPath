/**
 * Slice C3 wiring: one place that builds the initiating boundary exactly as
 * email.module.ts provides it, so the module's real behaviour (one provider
 * instance, configuration re-read on every initiation, denial audit through
 * the durable store) is what the tests exercise.
 */
import { SystemEmailBoundaryService } from './system-email-boundary.service';
import type { SystemEmailBoundaryStore } from './system-email-boundary.service';
import type { SystemEmailIssuanceStore } from './system-email-issuance.store';
import type { SystemEmailResolverRegistry } from './system-email-resolver.registry';
import type { SystemEmailProvider } from './system-email-boundary.types';
import type { SystemEmailDenial } from './system-email-issuance.types';
import {
  loadSystemEmailPolicy,
  type SystemEmailConfigOutcome,
} from './system-email-config.helper';
import { SystemEmailSinkProvider } from './system-email-provider.adapter';

/** What the module's store must offer: initiation plus the redacted denial fact. */
export type SystemEmailWiringStore = SystemEmailBoundaryStore &
  Pick<SystemEmailIssuanceStore, 'auditDenied'>;

export interface SystemEmailWiringOptions {
  readonly store: SystemEmailWiringStore;
  readonly registry: SystemEmailResolverRegistry;
  readonly env?: () => Readonly<Record<string, string | undefined>>;
  readonly provider?: SystemEmailProvider;
}

export interface SystemEmailWiring {
  readonly boundary: SystemEmailBoundaryService;
  /** The configuration as read at boot, for the one redacted startup line. */
  readonly startup: SystemEmailConfigOutcome;
}

export function wireSystemEmailBoundary(
  options: SystemEmailWiringOptions,
): SystemEmailWiring {
  const env = options.env ?? (() => process.env);
  // Built once: the boundary refuses initiation when the provider instance
  // changes between the reservation and the pre-initiation recheck.
  const provider = options.provider ?? new SystemEmailSinkProvider(env);
  const auditDenied = (denial: SystemEmailDenial) =>
    options.store.auditDenied(denial);
  const load = () => loadSystemEmailPolicy(env(), { provider, auditDenied });
  const boundary = new SystemEmailBoundaryService(
    options.store,
    options.registry,
    () => load().policy,
  );
  return { boundary, startup: load() };
}
