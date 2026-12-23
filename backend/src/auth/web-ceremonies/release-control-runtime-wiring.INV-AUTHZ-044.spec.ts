/**
 * ADR-007 Amendment 4 OD-RUNTIME-1 (INV-AUTHZ-044): the production ceremony
 * runtime wires the release-owner lookup into BOTH the elevation ceremony and
 * the use-time verifier, and that lookup answers from the live
 * platform_release_owner grant read, never from the operator grant.
 */
import { createWebCeremoniesRuntime } from './web-ceremonies.runtime';
import { createBffWebSessionRuntime } from '../bff-web-session.runtime';
import { loadBffConfig } from '../bff-config.helper';
import {
  NOW,
  OPERATOR,
  grantStoreFake,
  grantPrisma,
  seedGrant,
  seedOperator,
  table,
} from '../role-grants/role-grants.spec-helper';
import type { ReleaseControlBinding } from '../web-credentials/session-elevation.policy';
import {
  TENANT_PROVISION_OPERATION,
  type BeyondBaselineAdmission,
} from '../../release-authority/signed-profile-opens.helper';

const key = (byte: number) => Buffer.alloc(32, byte).toString('base64url');
const ENV = {
  BFF_WEB_SESSION_ENABLED: 'true',
  BFF_CEREMONIES_ENABLED: 'true',
  BFF_PORTAL_ORIGIN: 'https://portal.example.test',
  BFF_LOGIN_ATTEMPT_SECONDS: '30',
  BFF_REFRESH_ATTEMPT_SECONDS: '30',
  BFF_PROVIDER_TIMEOUT_MS: '10000',
  SUPABASE_INTERNAL_URL: 'https://provider.example.test',
  BFF_SESSION_ACTIVE_KEY_ID: 'v1',
  BFF_SESSION_KEYS: 'v1',
  BFF_HANDLE_KEY_V1: key(1),
  BFF_ENCRYPTION_KEY_V1: key(2),
  BFF_IDLE_TIMEOUT_SECONDS: '1800',
  BFF_ABSOLUTE_TIMEOUT_SECONDS: '43200',
  SUPABASE_URL: 'https://provider.example.test',
  SUPABASE_ANON_KEY: 'unit-test-placeholder',
};

type Lookup = (userId: string, nowMs: number) => Promise<boolean>;

function wired(
  db: ReturnType<typeof grantStoreFake>,
  beyondBaseline?: BeyondBaselineAdmission,
) {
  const prisma = grantPrisma(db);
  const bff = createBffWebSessionRuntime(loadBffConfig(ENV), ENV, prisma, {
    validateProviderAccessToken: jest.fn(),
  });
  const runtime = createWebCeremoniesRuntime(
    ENV,
    bff,
    prisma,
    undefined,
    undefined,
    undefined,
    beyondBaseline,
  );
  if (!runtime) throw new Error('runtime not built');
  const deps = (o: unknown) =>
    (
      o as {
        deps: {
          releaseOwner?: Lookup;
          platformOperator?: Lookup;
          firstSchoolProvisioning?: (
            userId: string,
            now: number,
            binding: ReleaseControlBinding,
          ) => Promise<boolean>;
        };
      }
    ).deps;
  return {
    prisma,
    ceremony: deps(runtime.elevation),
    verifier: deps(runtime.purposeElevation),
  };
}

describe('release-control runtime wiring (ADR-007 Amendment 4)', () => {
  it('B1 production issuance admits only the previously committed binding after bootstrap', async () => {
    const db = grantStoreFake();
    seedOperator(db);
    const w = wired(db);
    const binding = {
      idempotencyKey: `sha256:${'a'.repeat(64)}`,
      evidenceDigest: `sha256:${'b'.repeat(64)}`,
    };
    const history = table(
      [
        {
          user_id: OPERATOR,
          tenant_id: null,
          purpose: 'PLATFORM_TENANT_LIFECYCLE',
          bound_idempotency_key: binding.idempotencyKey,
          bound_evidence_digest: binding.evidenceDigest,
          consumed_at: NOW,
          revoked_at: NOW,
        },
      ],
      [],
    );
    jest.spyOn(w.prisma.tenants, 'count').mockResolvedValue(1);
    jest
      .spyOn(w.prisma.session_elevations, 'findFirst')
      .mockImplementation(jest.fn().mockImplementation(history.findFirst));
    expect(
      await w.ceremony.firstSchoolProvisioning?.(
        OPERATOR,
        NOW.getTime(),
        binding,
      ),
    ).toBe(true);
    expect(
      await w.ceremony.firstSchoolProvisioning?.(OPERATOR, NOW.getTime(), {
        ...binding,
        evidenceDigest: `sha256:${'c'.repeat(64)}`,
      }),
    ).toBe(false);
    expect(
      await w.ceremony.firstSchoolProvisioning?.(OPERATOR, NOW.getTime(), {
        ...binding,
        idempotencyKey: `sha256:${'d'.repeat(64)}`,
      }),
    ).toBe(false);
    history.rows[0].consumed_at = null;
    expect(
      await w.ceremony.firstSchoolProvisioning?.(
        OPERATOR,
        NOW.getTime(),
        binding,
      ),
    ).toBe(false);
    history.rows[0].consumed_at = NOW;
    history.rows[0].user_id = 'other-operator';
    expect(
      await w.ceremony.firstSchoolProvisioning?.(
        OPERATOR,
        NOW.getTime(),
        binding,
      ),
    ).toBe(false);
  });
  describe('ADR-007 Amendment 4 point 10 (INV-AUTHZ-152): a lifecycle step-up for a further school', () => {
    const binding = {
      idempotencyKey: `sha256:${'a'.repeat(64)}`,
      evidenceDigest: `sha256:${'b'.repeat(64)}`,
    };
    function afterFirstSchool(answer: boolean | Error | undefined) {
      const db = grantStoreFake();
      seedOperator(db);
      const beyondBaseline =
        answer === undefined
          ? undefined
          : jest.fn((_operation: string) =>
              answer instanceof Error
                ? Promise.reject(answer)
                : Promise.resolve(answer),
            );
      const w = wired(db, beyondBaseline);
      jest.spyOn(w.prisma.tenants, 'count').mockResolvedValue(1);
      jest
        .spyOn(w.prisma.session_elevations, 'findFirst')
        .mockImplementation(jest.fn().mockResolvedValue(null));
      const issue = (userId = OPERATOR) =>
        w.ceremony.firstSchoolProvisioning?.(userId, NOW.getTime(), binding);
      return { issue, beyondBaseline };
    }

    it('is issued when the release authority admits provisioning beyond the boot baseline', async () => {
      const w = afterFirstSchool(true);
      expect(await w.issue()).toBe(true);
      expect(w.beyondBaseline).toHaveBeenCalledWith(TENANT_PROVISION_OPERATION);
    });

    it('is refused when the release authority admits only the boot baseline, or is not wired', async () => {
      expect(await afterFirstSchool(false).issue()).toBe(false);
      expect(await afterFirstSchool(undefined).issue()).toBe(false);
    });

    it('is never issued to a principal without a live platform grant, whatever the release authority answers', async () => {
      const w = afterFirstSchool(true);
      expect(await w.issue('00000000-0000-4000-8000-00000000dead')).toBe(false);
      expect(w.beyondBaseline).not.toHaveBeenCalled();
    });
  });

  it('both the ceremony and the verifier get a release-owner lookup', () => {
    const w = wired(grantStoreFake());
    expect(typeof w.ceremony.releaseOwner).toBe('function');
    expect(typeof w.verifier.releaseOwner).toBe('function');
  });

  it('a live operator WITHOUT the release-owner grant is not a release owner', async () => {
    const db = grantStoreFake();
    seedOperator(db);
    const w = wired(db);
    expect(await w.verifier.platformOperator?.(OPERATOR, NOW.getTime())).toBe(
      true,
    );
    expect(await w.ceremony.releaseOwner?.(OPERATOR, NOW.getTime())).toBe(
      false,
    );
    expect(await w.verifier.releaseOwner?.(OPERATOR, NOW.getTime())).toBe(
      false,
    );
  });

  it('a live release-owner grant is honoured; a revoked one is not', async () => {
    const db = grantStoreFake();
    seedOperator(db);
    const owner = seedGrant(db, {
      tenant_id: null,
      organization_id: null,
      scope_kind: 'PLATFORM',
      role: 'platform_release_owner',
      principal_id: OPERATOR,
      granted_by: '00000000-0000-0000-0000-000000000000',
    });
    const w = wired(db);
    expect(await w.verifier.releaseOwner?.(OPERATOR, NOW.getTime())).toBe(true);
    expect(await w.ceremony.releaseOwner?.(OPERATOR, NOW.getTime())).toBe(true);
    owner.status = 'REVOKED';
    expect(await w.verifier.releaseOwner?.(OPERATOR, NOW.getTime())).toBe(
      false,
    );
  });
});
