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
import type { SystemEmailReleaseAdmission } from './system-email-release-admission.helper';
import { isReleaseRestrictedRuntime } from '../../../common/guards/release-admission.guard';
import { unregisteredRouteRefusal } from '../../../release-catalogue/adr007-unregistered-route.helper';

/** What the module's store must offer: initiation plus the redacted denial fact. */
export type SystemEmailWiringStore = SystemEmailBoundaryStore &
  Pick<SystemEmailIssuanceStore, 'auditDenied'>;

export interface SystemEmailWiringOptions {
  readonly store: SystemEmailWiringStore;
  readonly registry: SystemEmailResolverRegistry;
  readonly env?: () => Readonly<Record<string, string | undefined>>;
  readonly provider?: SystemEmailProvider;
  readonly admission?: SystemEmailReleaseAdmission;
  readonly productionAdmittedAtBoot?: boolean;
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
  const provider =
    options.provider ??
    new SystemEmailSinkProvider(
      env,
      undefined,
      undefined,
      (context) => options.admission?.transportAdmitted(context) ?? Promise.resolve(false),
      () => options.admission?.practiceTransport() ?? false,
    );
  const auditDenied = (denial: SystemEmailDenial) =>
    options.store.auditDenied(denial);
  const load = (productionAdmitted = false) =>
    loadSystemEmailPolicy(env(), {
      provider,
      auditDenied,
      productionAdmitted,
    });
  const boundary = new SystemEmailBoundaryService(
    options.store,
    options.registry,
    async (context) =>
      load(
        isReleaseRestrictedRuntime(env())
          ? ((await options.admission?.purposeAdmitted(context)) ?? false)
          : false,
      ).policy,
    async (context, effectId) => {
      if (!isReleaseRestrictedRuntime(env())) return;
      if (!options.admission) throw unregisteredRouteRefusal();
      await options.admission.assertPurpose(context, effectId);
    },
  );
  return { boundary, startup: load(options.productionAdmittedAtBoot) };
}
