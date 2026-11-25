import type { Provider } from '@nestjs/common';
import { ReleaseAuthorityAdmissionStore } from './release-authority-admission.service';
import { ReleaseAuthorityControlStore } from './release-authority-control-store.service';
import type { AdmissionContext } from './manifest-admission.helper';
import {
  ReleaseAuthorityControlService,
  type ControlAuthority,
} from './release-authority-control.service';
import { ReleaseAuthorityStore } from './release-authority-store.service';

/**
 * D-CP-2/D-CP-6: where a live, server-owned operator session and the verified
 * boot context come from. Replacing the default is a boot-path change owned by
 * the release authority itself, never a request field or an environment
 * switch. No adapter is installed today: the operator-session elevation
 * purposes are a closed catalogue that has no release-authority purpose yet,
 * so the default answers "no session" and nothing widens.
 */
export const RELEASE_AUTHORITY_CONTROL_AUTHORITY = Symbol(
  'RELEASE_AUTHORITY_CONTROL_AUTHORITY',
);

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
      provide: RELEASE_AUTHORITY_CONTROL_AUTHORITY,
      useValue: uninstalledControlAuthority(),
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
