import type { PrismaService } from '../prisma/prisma.service';
import { ErrorCode } from '../common/errors/error-codes';
import { AuthorizationSnapshotService } from './authorization-snapshot.service';

// US-05.1 independent test: authenticate a valid provider subject with no live
// capability and call a protected operation: denied; add a role label to the
// token: still denied; grant the exact capability: allowed.

const TENANT = '10000000-0000-4000-8000-000000000002';
const SUBJECT = '30000000-0000-4000-8000-000000000002';

function service(grants: string[]) {
  const prisma = {
    public_users: {
      findFirst: async () => ({
        status: 'active',
        deleted_at: null,
        tenant_id: TENANT,
      }),
    },
    tenants: {
      findFirst: async () => ({
        status: 'active',
        subscription_status: 'active',
      }),
    },
  } as unknown as PrismaService;
  const svc = new AuthorizationSnapshotService(prisma);
  svc.grants = () => Promise.resolve(grants);
  return svc;
}

const need = {
  capability: 'identity.unlink',
  tenantId: TENANT,
  leafSchoolId: null,
};

describe('US-05.1 authentication, principal and capability are three checks', () => {
  it('denies, still denies with a role label, then allows with the exact grant', async () => {
    const bare = service([]);
    const req1 = { user: { sub: SUBJECT } };
    const s1 = await bare.forRequest(req1, {
      subjectId: SUBJECT,
      assurance: 'aal1',
      leafSchoolId: null,
    });
    expect(() => bare.require(s1, need)).toThrow(
      expect.objectContaining({ code: ErrorCode.AUTH_CAPABILITY_DENIED }),
    );

    const req2 = {
      user: { sub: SUBJECT, role: 'owner', app_metadata: { roles: ['admin'] } },
    };
    const s2 = await bare.forRequest(req2, {
      subjectId: SUBJECT,
      assurance: 'aal1',
      leafSchoolId: null,
    });
    expect(() => bare.require(s2, need)).toThrow(
      expect.objectContaining({ code: ErrorCode.AUTH_CAPABILITY_DENIED }),
    );

    const granted = service(['identity.unlink']);
    const req3 = { user: { sub: SUBJECT } };
    const s3 = await granted.forRequest(req3, {
      subjectId: SUBJECT,
      assurance: 'aal1',
      leafSchoolId: null,
    });
    expect(() => granted.require(s3, need)).not.toThrow();
  });

  it('production grant source is deny-by-default (OWNER-GRANT-001 undecided)', async () => {
    const prisma = {} as PrismaService;
    await expect(
      new AuthorizationSnapshotService(prisma).grants(),
    ).resolves.toEqual([]);
  });
});
