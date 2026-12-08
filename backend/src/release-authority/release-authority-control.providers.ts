import type { Provider } from '@nestjs/common';
import { ReleaseAuthorityAdmissionStore } from './release-authority-admission.service';
import { ReleaseAuthorityControlStore } from './release-authority-control-store.service';
import type { AdmissionContext } from './manifest-admission.helper';
import {
  ReleaseAuthorityControlService,
  type ControlAuthority,
} from './release-authority-control.service';
import {
  OperatorSessionControlAuthority,
  type ControlContextSource,
  type OperatorSessionSource,
} from './release-authority-operator-session.adapter';
import { ReleaseAuthorityStore } from './release-authority-store.service';
import { bootControlContextSource } from './release-authority-control-context.helper';
import {
  RELEASE_AUTHORITY_BOOT,
  type ReleaseAuthorityBootSource,
} from './release-authority-gate.helper';

/**
 * D-CP-2/D-CP-6: where a live, server-owned operator session and the verified
 * boot context come from. Replacing the default is a boot-path change owned by
 * the release authority itself, never a request field or an environment
 * switch. The adapter (`OperatorSessionControlAuthority`) is installed only
 * when BOTH sources below are registered in this module. Only the control
 * context source is registered: it is derived from the verified boot
 * installation (release-authority-control-context.helper.ts). The operator
 * session source is NOT registered: the closed elevation-purpose catalogue has
 * no release-authority purpose and no accepted source maps the owner to a
 * session principal (owner decisions OD-RUNTIME-1/2 in
 * docs/evidence/release-control-runtime-20261208.md), so the default answers
 * "no session" and nothing widens.
 */
export const RELEASE_AUTHORITY_OPERATOR_SESSION_SOURCE = Symbol(
  'RELEASE_AUTHORITY_OPERATOR_SESSION_SOURCE',
);
export const RELEASE_AUTHORITY_CONTROL_CONTEXT_SOURCE = Symbol(
  'RELEASE_AUTHORITY_CONTROL_CONTEXT_SOURCE',
);
export const RELEASE_AUTHORITY_CONTROL_AUTHORITY = Symbol(
  'RELEASE_AUTHORITY_CONTROL_AUTHORITY',
);

/** The installed adapter only when both sources exist; otherwise fail closed. */
export function controlAuthorityFrom(
  sessions: OperatorSessionSource | null | undefined,
  contexts: ControlContextSource | null | undefined,
): ControlAuthority {
  return sessions && contexts
    ? new OperatorSessionControlAuthority(sessions, contexts)
    : uninstalledControlAuthority();
}

/** Fail-closed default: no session and no boot context can be resolved. */
export function uninstalledControlAuthority(): ControlAuthority {
  return {
    session: () => Promise.resolve(null),
    context: () => Promise.resolve<AdmissionContext | null>(null),
  };
}

/**
 * Control-plane wiring, kept in the release-authority lane so the module
 * change is its registration only. The service is constructed from the
 * already-installed durable stores; it holds no state of its own.
 */
export function releaseAuthorityControlProviders(): Provider[] {
  return [
    {
      provide: RELEASE_AUTHORITY_CONTROL_CONTEXT_SOURCE,
      inject: [RELEASE_AUTHORITY_BOOT],
      useFactory: (boot: ReleaseAuthorityBootSource) =>
        bootControlContextSource(boot),
    },
    {
      provide: RELEASE_AUTHORITY_CONTROL_AUTHORITY,
      inject: [
        {
          token: RELEASE_AUTHORITY_OPERATOR_SESSION_SOURCE,
          optional: true,
        },
        { token: RELEASE_AUTHORITY_CONTROL_CONTEXT_SOURCE, optional: true },
      ],
      useFactory: controlAuthorityFrom,
    },
    {
      provide: ReleaseAuthorityControlService,
      inject: [
        ReleaseAuthorityAdmissionStore,
        ReleaseAuthorityStore,
        RELEASE_AUTHORITY_CONTROL_AUTHORITY,
        ReleaseAuthorityControlStore,
      ],
      useFactory: (
        admissions: ReleaseAuthorityAdmissionStore,
        store: ReleaseAuthorityStore,
        authority: ControlAuthority,
        effects: ReleaseAuthorityControlStore,
      ) =>
        new ReleaseAuthorityControlService(
          admissions,
          store,
          authority,
          effects,
        ),
    },
  ];
}
