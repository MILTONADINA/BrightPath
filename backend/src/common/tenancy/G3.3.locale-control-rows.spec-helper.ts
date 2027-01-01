/**
 * INV-TENANCY-099, feature 24 LH-2 and JP-2: the real deciding guards of the
 * legal hold and jurisdiction profile routes over doubles of the stored
 * nomination, the signed roster and the stored operator grant.
 * no accepted review on file; ledger BM-402.
 */
import { randomUUID } from 'node:crypto';
import {
  ADMIN,
  FOREIGN,
  PERSON,
  SCHOOL,
  SIBLING,
  TENANT,
  world,
} from '../../approver-grants/approver-grants.spec-helper';
import { verifyOperatorRoster } from '../../auth/role-grants/authority-operator-roster.helper';
import { operatorGrantTables } from '../../auth/role-grants/authority-source.operator-grant.spec-helper';
import { AuthoritySourceResolver } from '../../auth/role-grants/authority-source.resolver';
import {
  memoryRosterMark,
  rosterFixture,
} from '../../auth/role-grants/authority-source.spec-helper';
import {
  JURISDICTION_DRAFT_DUTY,
  JURISDICTION_PUBLISH_DUTY,
  PlatformOperatorVariantAuthority,
} from '../../locale-policy/locale-policy-control-authority.service';
import { LocalePolicyJurisdictionDutyGuard } from '../../locale-policy/locale-policy-jurisdiction-duty.guard';
import { LocalePolicyHoldAuthorityGuard } from '../../locale-policy/locale-policy-legal-hold-authority.guard';
import { PlatformOperatorGrantGuard } from '../../platform/platform-operator-grant.guard';
import type { PrismaService } from '../../prisma/prisma.service';
import { routeContext } from '../testing/app-module-routes.spec-helper';
import {
  outcome,
  requireGuard,
  SESSION_ID,
  sessionRequest,
  type Prover,
} from './G3.3.row-kit.spec-helper';

const OPERATOR = randomUUID();

export const proveLegalHoldNamed: Prover = async (route) => {
  requireGuard(route, LocalePolicyHoldAuthorityGuard);
  const approvers = world();
  approvers.nominated({
    principal_id: PERSON,
    operations: ['school.named_approver.privacy.legal_hold'],
  });
  let proven = true;
  const prisma = {
    ...approvers.db,
    $queryRaw: (query: unknown, ...values: unknown[]) =>
      JSON.stringify(query).includes('auth_mfa_elevations')
        ? Promise.resolve(
            proven
              ? [
                  {
                    factor_id: 'f',
                    elevated_at: new Date(),
                    principal_epoch: 1,
                  },
                ]
              : [],
          )
        : (
            approvers.db.$queryRaw as unknown as (
              ...a: unknown[]
            ) => Promise<unknown>
          )(query, ...values),
  } as object as PrismaService;
  const guard = new LocalePolicyHoldAuthorityGuard(prisma);
  const decide = (
    over: {
      actor?: string;
      tenant?: string;
      school?: string;
      extra?: Record<string, unknown>;
    } = {},
  ) => {
    const named = { organization_id: over.school ?? SCHOOL };
    const req = sessionRequest(route, {
      user: {
        sub: over.actor ?? PERSON,
        tenant_id: over.tenant ?? TENANT,
        sessionId: SESSION_ID,
        ...over.extra,
      },
      query: named,
      body: named,
    });
    return outcome(() => guard.canActivate(routeContext(route, req)));
  };
  const writes = route.binding.startsWith('POST ');
  const actual: Record<string, string> = {
    positive: await decide(),
    unnamed: await decide({ actor: ADMIN }),
    siblingSchool: await decide({ school: SIBLING }),
    foreignTenant: await decide({ tenant: FOREIGN }),
    impersonated: await decide({
      extra: { actorSub: ADMIN, impersonationSessionId: 'imp-1' },
    }),
  };
  proven = false;
  actual.withoutStepUp = await decide();
  return {
    actual,
    expected: {
      positive: 'ADMIT',
      unnamed: '403',
      siblingSchool: '403',
      foreignTenant: '403',
      impersonated: '403',
      withoutStepUp: writes ? '403 SECURITY.STEP_UP.REQUIRED' : 'ADMIT',
    },
  };
};

export const proveJurisdictionDuty: Prover = async (route) => {
  requireGuard(route, PlatformOperatorGrantGuard);
  requireGuard(route, LocalePolicyJurisdictionDutyGuard);
  const hour = 3_600_000;
  const at = (ms: number) => new Date(Date.now() + ms);
  const holders = new Set<string>([OPERATOR]);
  const stored = operatorGrantTables(() => [...holders]);
  const prisma = {
    ...stored,
    profiles: {
      ...stored.profiles,
      findFirst: ({ where }: { where: { id: string } }) =>
        Promise.resolve(
          where.id === OPERATOR
            ? { status: 'active', archived_at: null }
            : null,
        ),
    },
  } as object as PrismaService;
  const build = async (duties: string[]) => {
    const roster = rosterFixture({
      issuedAt: at(-hour),
      expiresAt: at(hour),
      rawEntries: [
        {
          person_id: OPERATOR,
          capabilities: duties,
          effective_from: at(-hour).toISOString(),
          expires_at: at(hour).toISOString(),
          revoked: false,
        },
      ],
    });
    const marks = memoryRosterMark();
    const record = roster.current();
    const verified = verifyOperatorRoster(record, new Date());
    await marks.raise(verified!, {} as never);
    const sources = new AuthoritySourceResolver(
      prisma,
      undefined,
      undefined,
      undefined,
      { current: () => Promise.resolve(record) },
      marks,
    );
    const grant = new PlatformOperatorGrantGuard(prisma);
    const duty = new LocalePolicyJurisdictionDutyGuard(
      new PlatformOperatorVariantAuthority(prisma, sources),
    );
    return (user: Record<string, unknown> = {}) => {
      const req = sessionRequest(route, {
        user: {
          sub: OPERATOR,
          tenant_id: null,
          sessionId: SESSION_ID,
          ...user,
        },
      });
      const context = routeContext(route, req);
      return outcome(async () => {
        await grant.canActivate(context);
        return duty.canActivate(context);
      });
    };
  };
  const name = route.handler.name;
  const draft = [JURISDICTION_DRAFT_DUTY];
  const publish = [JURISDICTION_PUBLISH_DUTY];
  const own = name === 'publish' ? publish : draft;
  const other = name === 'publish' ? draft : publish;
  const decide = await build(own);
  const refused = '403';
  const actual: Record<string, string> = {
    positive: await decide(),
    otherDuty: await (await build(other))(),
    noDuty: await (await build(['release.manifest.admit']))(),
    schoolSession: await decide({ tenant_id: TENANT }),
    impersonated: await decide({
      actorSub: ADMIN,
      impersonationSessionId: 'imp-1',
    }),
  };
  holders.clear();
  actual.grantRevoked = await decide();
  return {
    actual,
    expected: {
      positive: 'ADMIT',
      // A read is admitted by either duty; a write only by its own.
      otherDuty: name === 'draft' || name === 'publish' ? refused : 'ADMIT',
      noDuty: refused,
      schoolSession: refused,
      impersonated: '403',
      grantRevoked: '403',
    },
  };
};
