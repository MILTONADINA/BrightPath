import {
  SystemEmailBoundaryService,
  type SystemEmailBoundaryStore,
} from './system-email-boundary.service';
import { SystemEmailResolverRegistry } from './system-email-resolver.registry';
import {
  SYSTEM_EMAIL_CLASS,
  type SystemEmailEffect,
  type SystemEmailPurpose,
} from './system-email-issuance.types';
import type {
  SystemEmailContext,
  SystemEmailPolicy,
  SystemEmailResolution,
} from './system-email-boundary.types';

export const issuanceId = '11111111-1111-4111-8111-111111111111';
export function boundaryFixture(
  purpose: SystemEmailPurpose = 'PASSWORD_RECOVERY_LINK',
) {
  const context: SystemEmailContext = { kind: 'system', purpose, issuanceId };
  let resolution: SystemEmailResolution | null = {
    purpose,
    issuanceId,
    sourceId: issuanceId,
    generation: 1,
    admitted: true,
    expiresAt: new Date(Date.now() + 60000),
    recipient: 'identity@example.test',
    subject: 'Identity ceremony',
    html: '<a href="https://portal.example.test/recover">Continue</a>',
    text: 'https://portal.example.test/recover',
    origin: 'https://portal.example.test',
    templateVersion: 'identity-v1',
  };
  let effect: SystemEmailEffect | undefined;
  let reservedFingerprint: string | undefined;
  const events: string[] = [];
  const reserve = jest.fn(
    (
      p: SystemEmailPurpose,
      _source: string,
      _generation: number,
      fingerprint: string,
    ) => {
      events.push('reserve');
      if (reservedFingerprint && reservedFingerprint !== fingerprint)
        throw new Error('FINGERPRINT_MISMATCH');
      reservedFingerprint = fingerprint;
      effect ??= {
        id: '22222222-2222-4222-8222-222222222222',
        issuance_id: issuanceId,
        scope_class: SYSTEM_EMAIL_CLASS,
        purpose: p,
        state: 'RESERVED',
        provider_reference: null,
        created_at: new Date(),
        updated_at: new Date(),
        initiated_at: null,
        reconciled_at: null,
      };
      return Promise.resolve({ ...effect });
    },
  );
  const cas = jest.fn(() => {
    events.push('cas');
    if (!effect || effect.state !== 'RESERVED') return Promise.resolve(false);
    effect.state = 'INDETERMINATE';
    return Promise.resolve(true);
  });
  const reference = jest.fn((_id: string, ref: string) => {
    events.push('reference');
    if (effect) effect.provider_reference = ref;
    return Promise.resolve();
  });
  const store: SystemEmailBoundaryStore = {
    reserve,
    casToIndeterminate: cas,
    recordProviderReference: reference,
  };
  const initiate = jest.fn((): Promise<unknown> => {
    events.push('provider');
    return Promise.resolve({ reference: 'provider-ref' });
  });
  const auditDenied = jest.fn(() => {
    events.push('denied');
    return Promise.resolve();
  });
  let policy: SystemEmailPolicy | undefined = {
    enabled: true,
    namespace: 'test-deployment',
    providerAccount: 'test-account',
    sender: 'identity@brightpath.test',
    maxPayloadBytes: 4096,
    approvedOrigins: ['https://portal.example.test'],
    templateVersions: ['identity-v1'],
    issuanceLimits: {
      windowSeconds: 3600,
      perPurpose: {
        PASSWORD_RECOVERY_LINK: 5,
        ACCOUNT_SETUP_LINK: 5,
        SIGNUP_RESUME_LINK: 5,
        SIGNUP_VERIFICATION_CODE: 5,
        ONBOARDING_VERIFICATION_CODE: 5,
      },
    },
    fingerprintKey: Buffer.alloc(32, 1),
    provider: { initiate },
    auditDenied,
  };
  const resolve = jest.fn(() => {
    events.push('resolve');
    return Promise.resolve(resolution && { ...resolution });
  });
  const registry = new SystemEmailResolverRegistry();
  registry.register(purpose, { resolve });
  const boundary = new SystemEmailBoundaryService(
    store,
    registry,
    () => policy,
  );
  return {
    boundary,
    context,
    registry,
    resolve,
    reserve,
    cas,
    reference,
    initiate,
    auditDenied,
    events,
    resolution: () => resolution,
    change: (change: Partial<SystemEmailResolution>) => {
      if (resolution) resolution = { ...resolution, ...change };
    },
    missing: () => {
      resolution = null;
    },
    policy: () => policy,
    configure: (change: Partial<SystemEmailPolicy>) => {
      if (policy) policy = { ...policy, ...change };
    },
    unconfigure: () => {
      policy = undefined;
    },
    current: () => effect,
  };
}
