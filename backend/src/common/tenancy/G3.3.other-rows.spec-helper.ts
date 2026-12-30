/**
 * INV-TENANCY-099: offline recovery, asset, security-read and unauthenticated
 * rows. The last two have no principal: what gates them is a provider
 * signature, or the invitation / ceremony link capability.
 */
import type { Type } from '@nestjs/common';
import * as quarantine from '../../assets/asset-stock-quarantine.helper';
import { AssetStockLedgerController } from '../../assets/asset-stock-ledger.controller';
import { AssetStockLedgerService } from '../../assets/asset-stock-ledger.service';
import { AssetJourneyAdmissionGuard } from '../../assets/journeys/asj-admission.guard';
import { AssetJourneyAlertsController } from '../../assets/journeys/asj-alerts.controller';
import { AssetJourneyAlertsService } from '../../assets/journeys/asj-alerts.service';
import { CeremonyReleaseGuard } from '../../auth-ceremonies/ceremony-release.guard';
import { OAuthCeremonyController } from '../../auth-ceremonies/oauth-ceremony.controller';
import { BffHttpPolicy } from '../../auth/bff-http-policy.helper';
import { BffIntakeGate } from '../../auth/bff-intake.gate';
import { BffSessionCrypto } from '../../auth/bff-session-crypto.helper';
import { table } from '../../auth/role-grants/role-grants.spec-helper';
import { RolesGuard } from '../../auth/roles.guard';
import { CeremonyLinkStore } from '../../auth/web-ceremonies/ceremony-link.store';
import { InvitationSetupCeremony } from '../../auth/web-ceremonies/invitation-setup.helper';
import { RecoveryCeremonyController } from '../../auth/web-ceremonies/recovery-ceremony.controller';
import { RecoveryCeremony } from '../../auth/web-ceremonies/recovery-ceremony.helper';
import { BFF_WEB_SESSION_RUNTIME } from '../../auth/bff-web-session.token';
import { WEB_CEREMONIES_RUNTIME } from '../../auth/web-ceremonies/web-ceremonies.runtime';
import { FinanceCollectionOperationContractGuard } from '../../finance-collection/contracts/finance-collection-operation-contract.guard';
import { PaymentProviderCallbackController } from '../../finance-collection/provider/provider-callback.controller';
import { ProviderCallbackService } from '../../finance-collection/provider/provider-callback.service';
import {
  admission,
  harness,
  intentDto,
  OPERATION,
  SCHOOL,
  SIBLING,
  signedCallback,
  successEvent,
  TENANT,
} from '../../finance-collection/provider/provider.spec-harness';
import {
  digestInvitationContact,
  hashInvitationToken,
} from '../../identity/identity-invitation-token.helper';
import { admitOfflineRecoverySupportClaims } from '../../offline/offline-recovery-claims.helper';
import {
  OFFLINE_RECOVERY_OPERATION_KEY,
  OfflineRecoveryAdmissionGuard,
} from '../../offline/offline-recovery.helper';
import { SecurityLockoutsGuard } from '../../security/security-lockouts.guard';
import {
  LEAF_A1,
  LEAF_A2,
  PRINCIPAL_A1,
  TENANT_A,
  TENANT_B,
} from '../../tenancy-lifecycle/testing/two-tenant.fixture';
import { ErrorCode } from '../errors/error-codes';
import type {
  OfflineRecoveryOperation,
  OfflineRecoveryPolicyInput,
} from '../graph-offline-recovery-policy-helper';
import { routeContext } from '../testing/app-module-routes.spec-helper';
import {
  fromModule,
  IMPERSONATED,
  liveSnapshotPrisma,
  NAMES_SIBLING,
  outcome,
  reflector,
  requireGuard,
  requireHandler,
  same,
  sessionRequest,
  type Extra,
  type Prover,
} from './G3.3.row-kit.spec-helper';

const DISABLED = `404 ${ErrorCode.RELEASE_OPERATION_DISABLED}`;
/** RolesGuard's refusal is a plain 403 body, not a DomainException. */
const NOT_PERMITTED = '403';
/** SecurityLockoutsGuard's refusal is the registered code. */
const LOCKOUT_REFUSED = `403 ${ErrorCode.OPERATION_NOT_PERMITTED}`;
type Rec = Record<string, unknown>;

function recoveryInput(
  operation: OfflineRecoveryOperation,
): OfflineRecoveryPolicyInput {
  const now = new Date();
  const from = new Date(now.getTime() - 86_400_000);
  const profileId = 'FIXTURE_KE_PRIMARY_DAY_V1';
  const cohort = {
    cohortId: 'cohort-fixture',
    countryCode: 'KE',
    institutionType: 'primary_day',
    recruitment: 'synthetic fixture school',
    setting: 'primary day school',
    device: 'low-end Android fixture',
    language: 'English',
    limitations: 'synthetic; not a production cohort',
  };
  return admitOfflineRecoverySupportClaims(
    {
      version: 1,
      profileId,
      activating: true,
      profileGeneration: 1,
      tuples: [],
      cohorts: [cohort],
    },
    [
      {
        profileId,
        countryCode: 'KE',
        institutionType: 'primary_day',
        operations: [operation],
        evidenceCohortId: cohort.cohortId,
      },
    ],
    from,
    now,
  ).input;
}

/**
 * The real OfflineRecoveryAdmissionGuard. The compiled policy has no tuple, so
 * it refuses; only its protected policy seam is replaced for the other cases.
 */
export const proveOfflineRecovery: Prover = async (route) => {
  requireGuard(route, OfflineRecoveryAdmissionGuard);
  const operation = reflector.get<OfflineRecoveryOperation>(
    OFFLINE_RECOVERY_OPERATION_KEY,
    route.handler,
  );
  const input = recoveryInput(operation);
  class Admitting extends OfflineRecoveryAdmissionGuard {
    protected policyInput(): OfflineRecoveryPolicyInput {
      return input;
    }
  }
  const rows: Rec[] = [];
  const prisma = {
    tenants: table(
      [TENANT_A, TENANT_B].map((id) => ({ id, country_code: 'KE' })),
      [],
    ),
    schools: table(
      [LEAF_A1, LEAF_A2].map((organization_id) => ({
        tenant_id: TENANT_A,
        organization_id,
        type: 'primary_day',
      })),
      [],
    ),
    user_roles: table(rows, []),
  };
  const row = (tenant_id: string) => ({
    user_id: PRINCIPAL_A1,
    tenant_id,
    role: 'teacher',
    organization_id: LEAF_A1,
  });
  const decide = async (
    extra: Extra = {},
    type: Type<OfflineRecoveryAdmissionGuard> = Admitting,
  ) => {
    const guard = await fromModule(type, prisma);
    return outcome(() =>
      guard.canActivate(routeContext(route, sessionRequest(route, extra))),
    );
  };
  rows.push(row(TENANT_B));
  const foreignTenant = await decide();
  rows.splice(0, rows.length, row(TENANT_A));
  const actual: Record<string, string> = {
    compiledPolicy: await decide({}, OfflineRecoveryAdmissionGuard),
    positive: await decide(),
    foreignTenant,
  };
  for (const [name, extra] of Object.entries(NAMES_SIBLING))
    actual[name] = await decide(extra);
  actual.impersonated = await decide(IMPERSONATED);
  actual.beforeRevocation = await decide();
  rows.splice(0, rows.length);
  actual.afterRevocation = await decide();
  return {
    actual,
    expected: {
      compiledPolicy: DISABLED,
      positive: 'ADMIT',
      foreignTenant: DISABLED,
      // The guard decides over the actor's own schools and reads no named one.
      ...same(Object.keys(NAMES_SIBLING), 'ADMIT'),
      impersonated: 'ADMIT',
      beforeRevocation: 'ADMIT',
      afterRevocation: DISABLED,
    },
  };
};

/** A live user_roles world for the real RolesGuard in tenant A. */
function staffWorld(rows: Rec[]) {
  return liveSnapshotPrisma(TENANT_A, {
    user_roles: table(rows, []),
    organizations: table(
      [LEAF_A1, LEAF_A2].map((id) => ({
        id,
        tenant_id: TENANT_A,
        type: 'school',
        is_active: true,
        archived_at: null,
      })),
      [],
    ),
    schools: table([], []),
  });
}

const staffRow = (
  tenant_id: string,
  role: string,
  organization_id: string | null,
) => ({ user_id: PRINCIPAL_A1, tenant_id, role, organization_id });

/** The compiled asset-journey denial, then the service's own school scope. */
export const proveAssetAlerts: Prover = async (route) => {
  requireGuard(route, AssetJourneyAdmissionGuard);
  requireHandler(route, AssetJourneyAlertsController, 'list');
  const rows: Rec[] = [];
  let bound: unknown[] = [];
  const prisma = {
    profiles: table([{ id: PRINCIPAL_A1, tenant_id: TENANT_A }], []),
    user_roles: table(rows, []),
    tenants: table([{ id: TENANT_A, timezone: 'UTC' }], []),
    $queryRaw: (sql: { values: unknown[] }) => {
      bound.push(...sql.values);
      return Promise.resolve([]);
    },
  };
  const controller = await fromModule(AssetJourneyAlertsController, prisma, [
    AssetJourneyAlertsService,
  ]);
  const admissionGuard = await fromModule(AssetJourneyAdmissionGuard, {});
  const read = (organizationId: string, extra: Extra = {}) => {
    bound = [];
    const req = sessionRequest(route, extra) as never;
    return outcome(
      () => controller.list({ organizationId }, req),
      () =>
        `ADMIT:${[TENANT_A, TENANT_B, LEAF_A1, LEAF_A2]
          .filter((id) => bound.includes(id))
          .join(',')}`,
    );
  };
  rows.push(staffRow(TENANT_B, 'admin', LEAF_A1));
  const foreignTenant = await read(LEAF_A1);
  rows.splice(0, rows.length, staffRow(TENANT_A, 'admin', LEAF_A1));
  const admit = `ADMIT:${TENANT_A},${LEAF_A1}`;
  const actual: Record<string, string> = {
    compiledAdmission: await outcome(() =>
      admissionGuard.canActivate(routeContext(route, sessionRequest(route))),
    ),
    positive: await read(LEAF_A1),
    siblingSchool: await read(LEAF_A2),
    foreignTenant,
    impersonated: await read(LEAF_A1, IMPERSONATED),
    beforeRevocation: await read(LEAF_A1),
  };
  rows.splice(0, rows.length);
  actual.afterRevocation = await read(LEAF_A1);
  return {
    actual,
    expected: {
      compiledAdmission: '404',
      positive: admit,
      siblingSchool: '404',
      foreignTenant: '403',
      impersonated: admit,
      beforeRevocation: admit,
      afterRevocation: '403',
    },
  };
};

/** RolesGuard, then the service's asset capability over live role rows. */
export const proveAssetLot: Prover = async (route) => {
  requireGuard(route, RolesGuard);
  requireHandler(route, AssetStockLedgerController, 'quarantineExpiredLot');
  const rows: Rec[] = [];
  const prisma = staffWorld(rows);
  Object.assign(prisma, {
    profiles: {
      findUnique: () =>
        Promise.resolve({
          tenant_id: TENANT_A,
          organization_id: null,
          status: 'active',
          updated_at: null,
          must_change_password: false,
        }),
    },
  });
  let effect = '';
  const spy = jest
    .spyOn(quarantine, 'quarantineExpiredLotAtomic')
    .mockImplementation((_prisma, ctx) => {
      effect = `${ctx.tenantId}:${ctx.scope.organizationIds.join(',')}`;
      return Promise.resolve({} as never);
    });
  try {
    const service = await fromModule(AssetStockLedgerService, prisma);
    const controller = await fromModule(AssetStockLedgerController, prisma, [
      { provide: AssetStockLedgerService, useValue: service },
    ]);
    const decide = async (extra: Extra = {}) => {
      effect = '';
      const guard = await fromModule(RolesGuard, prisma);
      const req = sessionRequest(route, extra) as never;
      return outcome(
        async () => {
          await guard.canActivate(routeContext(route, req));
          return controller.quarantineExpiredLot(req, {} as never);
        },
        () => `ADMIT:${effect}`,
      );
    };
    rows.push(staffRow(TENANT_B, 'store_keeper', LEAF_A1));
    const foreignTenant = await decide();
    rows.splice(0, rows.length, staffRow(TENANT_A, 'store_keeper', LEAF_A1));
    const admit = `ADMIT:${TENANT_A}:${LEAF_A1}`;
    const actual: Record<string, string> = {
      positive: await decide(),
      foreignTenant,
    };
    for (const [name, extra] of Object.entries(NAMES_SIBLING))
      actual[name] = await decide(extra);
    actual.impersonated = await decide(IMPERSONATED);
    actual.beforeRevocation = await decide();
    rows.splice(0, rows.length);
    actual.afterRevocation = await decide();
    return {
      actual,
      expected: {
        positive: admit,
        foreignTenant: NOT_PERMITTED,
        ...same(Object.keys(NAMES_SIBLING), '404'),
        impersonated: admit,
        beforeRevocation: admit,
        afterRevocation: NOT_PERMITTED,
      },
    };
  } finally {
    spy.mockRestore();
  }
};

/** RolesGuard, then SecurityLockoutsGuard: a tenant-wide security row only. */
export const proveSecurityLockouts: Prover = async (route) => {
  requireGuard(route, RolesGuard);
  requireGuard(route, SecurityLockoutsGuard);
  const rows: Rec[] = [];
  const prisma = staffWorld(rows);
  const decide = async (extra: Extra = {}) => {
    const roles = await fromModule(RolesGuard, prisma);
    const guard = await fromModule(SecurityLockoutsGuard, {});
    const context = routeContext(route, sessionRequest(route, extra));
    return outcome(
      async () =>
        (await roles.canActivate(context)) && guard.canActivate(context),
    );
  };
  rows.push(staffRow(TENANT_B, 'security', null));
  const foreignTenant = await decide();
  rows.splice(0, rows.length, staffRow(TENANT_A, 'security', LEAF_A1));
  const oneSchoolOnly = await decide();
  rows.splice(0, rows.length, staffRow(TENANT_A, 'security', null));
  const actual: Record<string, string> = {
    positive: await decide(),
    oneSchoolOnly,
    foreignTenant,
    suppliedTenant: await decide({ headers: { 'x-tenant-id': TENANT_B } }),
    impersonated: await decide(IMPERSONATED),
    beforeRevocation: await decide(),
  };
  rows.splice(0, rows.length);
  actual.afterRevocation = await decide();
  return {
    actual,
    expected: {
      positive: 'ADMIT',
      oneSchoolOnly: LOCKOUT_REFUSED,
      foreignTenant: NOT_PERMITTED,
      suppliedTenant: '403',
      impersonated: LOCKOUT_REFUSED,
      beforeRevocation: 'ADMIT',
      afterRevocation: NOT_PERMITTED,
    },
  };
};

/**
 * @Public provider callback: the gate is the admitted adapter's signature over
 * the raw bytes. Refusals answer the same acknowledgement, so the proof is the
 * stored effect; tenant and school come from the admission register only.
 */
export const proveProviderCallback: Prover = async (route) => {
  requireGuard(route, FinanceCollectionOperationContractGuard);
  requireHandler(route, PaymentProviderCallbackController, 'receive');
  const contract = await fromModule(
    FinanceCollectionOperationContractGuard,
    {},
  );
  const admitted = admission();
  const h = harness({ register: [admitted] });
  const intent = await h.intents.initiate(
    TENANT,
    h.scope,
    PRINCIPAL_A1,
    'g33-callback-intent',
    intentDto(),
  );
  const controller = await fromModule(PaymentProviderCallbackController, {}, [
    { provide: ProviderCallbackService, useValue: h.callbacks },
  ]);
  const event = (over: Rec = {}) => successEvent(intent.effect_id, over);
  const deliver = async (
    signed: { raw: Buffer; headers: Record<string, string> },
    operationId: string = OPERATION,
  ) => {
    const before = h.db.provider_evidence.rows.length;
    const req = { body: signed.raw, headers: signed.headers };
    expect(contract.canActivate(routeContext(route, { ...req }))).toBe(true);
    await controller.receive({ operationId }, req as never);
    const added = h.db.provider_evidence.rows.slice(before);
    return added.length === 0
      ? 'NO_EFFECT'
      : added
          .map((r) => `${String(r.tenant_id)}:${String(r.organization_id)}`)
          .join(',');
  };
  const unsigned = signedCallback(event());
  const effect = `${TENANT}:${SCHOOL}`;
  const actual: Record<string, string> = {
    noSignature: await deliver({ raw: unsigned.raw, headers: {} }),
    wrongSignature: await deliver(
      signedCallback(event(), Buffer.from('attacker')),
    ),
    unknownOperation: await deliver(signedCallback(event()), 'unknown.op'),
    positive: await deliver(signedCallback(event())),
    namesSiblingSchool: await deliver(
      signedCallback(event({ organization_id: SIBLING })),
    ),
    namesForeignTenant: await deliver(
      signedCallback(event({ tenant_id: TENANT_B })),
    ),
  };
  Object.assign(admitted, { disabled: true });
  actual.afterRevocation = await deliver(signedCallback(event()));
  return {
    actual,
    expected: {
      noSignature: 'NO_EFFECT',
      wrongSignature: 'NO_EFFECT',
      unknownOperation: 'NO_EFFECT',
      positive: effect,
      namesSiblingSchool: effect,
      namesForeignTenant: effect,
      afterRevocation: 'NO_EFFECT',
    },
  };
};

/**
 * A disabled ceremony: there is no authority to scope. The row proves that the
 * real release guard refuses and that the handler refuses without it.
 */
export const proveDisabledCeremony: Prover = async (route) => {
  requireGuard(route, CeremonyReleaseGuard);
  requireHandler(route, OAuthCeremonyController, 'callback');
  const guard = await fromModule(CeremonyReleaseGuard, {});
  const controller = await fromModule(OAuthCeremonyController, {});
  const context = routeContext(route, sessionRequest(route));
  return {
    actual: {
      releaseGuard: await outcome(() => guard.canActivate(context)),
      handlerWithoutGuard: await outcome(() =>
        controller.callback({} as never),
      ),
    },
    expected: { releaseGuard: DISABLED, handlerWithoutGuard: DISABLED },
  };
};

const ORIGIN = 'https://portal.matrix.example';
const EMAIL = 'invitee@school.example';
const PASSWORD = 'Correct-Horse-9x';

/**
 * @Public setup completion. What gates it: the same-origin proof of the BFF
 * intake, then the invitation token bound to the invited contact, or the
 * stored single-use ceremony link. The request names no tenant.
 */
export const proveSetupCompletion: Prover = async (route) => {
  requireHandler(route, RecoveryCeremonyController, 'completeSetup');
  const saved = process.env.ENCRYPTION_KEY;
  process.env.ENCRYPTION_KEY = 'test-only-key';
  try {
    const token = 'a'.repeat(64);
    const invitation: Rec = {
      id: 'invitation-1',
      token_hash: hashInvitationToken(token),
      tenant_id: TENANT_A,
      state: 'pending',
      expires_at: new Date(Date.now() + 3600_000),
      intended_contact_digest: digestInvitationContact(EMAIL),
    };
    let effects: string[] = [];
    const invitationSetup = new InvitationSetupCeremony({
      db: {
        identity_invitations: table([invitation], []),
        profiles: {
          upsert: (args: { create: Rec }) => {
            effects.push(`profile:${String(args.create.tenant_id)}`);
            return Promise.resolve({});
          },
        },
        // INV-AUTHZ-355: no operator grant names the new subject.
        access_grants: { findFirst: () => Promise.resolve(null) },
        $queryRaw: () => Promise.resolve([]),
      } as never,
      provider: {
        createEmailPasswordSubject: () => {
          effects.push('subject');
          return Promise.resolve({ subjectId: PRINCIPAL_A1 });
        },
      },
      signals: { emit: () => undefined },
      refusalFloorMs: 0,
      successFloorMs: 0,
    });
    const recovery = new RecoveryCeremony({
      links: new CeremonyLinkStore(
        { bff_ceremony_links: table([], []) } as never,
        { claimAttempts: 3 } as never,
      ),
      provider: {} as never,
      db: {} as never,
      sessions: {} as never,
      revokeBearerSessions: () => Promise.resolve(),
      revokeProviderSessions: () => Promise.resolve(),
      reconcileProviderSessions: () => Promise.resolve(),
      signals: { emit: () => undefined },
      origin: ORIGIN,
      timing: { floorMs: 0, monotonicNow: () => 0 } as never,
    });
    const controller = await fromModule(RecoveryCeremonyController, {}, [
      {
        provide: WEB_CEREMONIES_RUNTIME,
        useValue: {
          invitationSetup,
          recovery,
          // Authority only: the release term is stood down here. It refuses
          // in this production runtime while cell 005 is PENDING (BM-193),
          // proven in recovery-ceremony.controller.spec.ts.
          admitInvitationSetup: () => undefined,
        },
      },
    ]);
    const complete = async (dto: Rec) => {
      effects = [];
      const req = { headers: { origin: ORIGIN } };
      const answer = await outcome(() =>
        controller.completeSetup(
          { new_password: PASSWORD, intent_id: 'intent-1', ...dto } as never,
          req as never,
        ),
      );
      return `${answer} effects=${effects.join(',')}`;
    };
    const invited = { token, contact_email: EMAIL };
    const actual: Record<string, string> = {
      positive: await complete(invited),
      unknownInvitation: await complete({ ...invited, token: 'b'.repeat(64) }),
      anotherContact: await complete({
        ...invited,
        contact_email: 'other@school.example',
      }),
      noContact: await complete({ token }),
      unknownCeremonyLink: await complete({ token: 'c'.repeat(43) }),
    };
    invitation.expires_at = new Date(Date.now() - 1000);
    actual.expired = await complete(invited);
    invitation.expires_at = new Date(Date.now() + 3600_000);
    invitation.state = 'revoked';
    actual.afterRevocation = await complete(invited);
    const crypto = new BffSessionCrypto('v1', [
      {
        id: 'v1',
        handleKey: Buffer.alloc(32, 1),
        encryptionKey: Buffer.alloc(32, 2),
      },
    ]);
    const gate = await fromModule(BffIntakeGate, {}, [
      {
        provide: BFF_WEB_SESSION_RUNTIME,
        useValue: { policy: new BffHttpPolicy(ORIGIN, 3600, crypto) },
      },
    ]);
    const intake = (origin: string) => {
      const headers = {
        origin,
        'content-type': 'application/json',
        'sec-fetch-site': origin === ORIGIN ? 'same-origin' : 'cross-site',
        'sec-fetch-mode': 'cors',
        'sec-fetch-dest': 'empty',
      };
      const req = sessionRequest(route, {
        user: undefined,
        headers,
      });
      Object.assign(req, { rawHeaders: Object.entries(headers).flat() });
      return outcome(() => gate.canActivate(routeContext(route, req)));
    };
    actual.intakeSameOrigin = await intake(ORIGIN);
    actual.intakeCrossOrigin = await intake('https://attacker.example');
    const refused = `400 ${ErrorCode.AUTH_CEREMONY_LINK_INVALID} effects=`;
    return {
      actual,
      expected: {
        positive: 'ADMIT effects=subject,profile:null',
        unknownInvitation: refused,
        anotherContact: refused,
        noContact: refused,
        unknownCeremonyLink: refused,
        expired: refused,
        afterRevocation: refused,
        intakeSameOrigin: 'ADMIT',
        intakeCrossOrigin: '403',
      },
    };
  } finally {
    if (saved === undefined) delete process.env.ENCRYPTION_KEY;
    else process.env.ENCRYPTION_KEY = saved;
  }
};
