/**
 * Feature 36 FR-003 (BP-REVOCATION-001, BP-BLUEPRINT-0096-R01-AC-001): removing
 * or narrowing authority bumps a durable generation in the same transaction,
 * and every protected boundary re-reads it, so a warm instance holding a
 * positive cache denies new work.
 */
import { ErrorCode } from '../common/errors/error-codes';
import { AuthorityGenerationGuard } from './authority-generation.guard';
import {
  decodeGenerationStamp,
  encodeGenerationStamp,
  validateCachedHint,
} from './authority-generation.helper';
import {
  LEAF_A1,
  LEAF_B1,
  makeTwoTenantDb,
  PRINCIPAL_A1,
  PRINCIPAL_A2,
  principal,
  leaf,
  TENANT_A,
  TENANT_B,
  ADMIN_A,
} from './testing/two-tenant.fixture';

const code = (p: Promise<unknown>) =>
  p.then(
    () => 'resolved',
    (e: any) => e?.code ?? e?.response?.code ?? e?.constructor?.name,
  );

function guardContext(request: any) {
  return {
    getHandler: () => undefined,
    getClass: () => undefined,
    switchToHttp: () => ({ getRequest: () => request }),
  } as any;
}

describe('FR-003 durable authority generation', () => {
  it('bumps monotonically inside the revocation transaction and audits without payload', async () => {
    const db = makeTwoTenantDb();
    const service = db.generations();
    const first = await db.prisma.$transaction((tx: any) =>
      service.bump(tx, {
        tenantId: TENANT_A,
        principalId: PRINCIPAL_A1,
        reason: 'ROLE',
        actorUserId: ADMIN_A,
      }),
    );
    const second = await db.prisma.$transaction((tx: any) =>
      service.bump(tx, {
        tenantId: TENANT_A,
        principalId: PRINCIPAL_A1,
        reason: 'SCHOOL_SCOPE',
        actorUserId: ADMIN_A,
      }),
    );
    expect(first).toBe(BigInt(1));
    expect(second).toBe(BigInt(2));
    expect(db.audits).toHaveLength(2);
    expect(db.audits[1]).toMatchObject({
      tenant_id: TENANT_A,
      action: 'AUTHORITY_GENERATION_BUMP',
      changes: {
        subject_kind: 'principal',
        reason: 'SCHOOL_SCOPE',
        generation: '2',
      },
    });
  });

  it('a revocation that fails after the bump commits neither (same transaction)', async () => {
    const db = makeTwoTenantDb();
    const service = db.generations();
    await expect(
      db.prisma.$transaction(async (tx: any) => {
        await service.bump(tx, {
          tenantId: TENANT_A,
          principalId: PRINCIPAL_A1,
          reason: 'ROLE',
          actorUserId: ADMIN_A,
        });
        throw new Error('role delete failed');
      }),
    ).rejects.toThrow('role delete failed');
    const committed = await service.readCommitted(TENANT_A, PRINCIPAL_A1);
    expect(committed.principalGeneration).toBe(BigInt(0));
    expect(db.audits).toHaveLength(0);
  });

  it('tenant-wide reasons must bump the tenant row, not one principal', async () => {
    const db = makeTwoTenantDb();
    const service = db.generations();
    await expect(
      code(
        db.prisma.$transaction((tx: any) =>
          service.bump(tx, {
            tenantId: TENANT_A,
            principalId: PRINCIPAL_A1,
            reason: 'SUBSCRIPTION',
            actorUserId: ADMIN_A,
          }),
        ),
      ),
    ).resolves.toBe(ErrorCode.VALIDATION_FIELD_INVALID);
  });

  it('BP-BLUEPRINT-0096-R01: revoke on instance A, instance B with a positive cache denies new work', async () => {
    const db = makeTwoTenantDb();
    const instanceA = db.generations();
    const instanceB = db.generations();
    const scope = leaf(TENANT_A, LEAF_A1);
    const p = principal(PRINCIPAL_A1, TENANT_A);
    const warm = await instanceB.assertCurrentAuthority(p, scope);
    const hint = { value: { canMark: true }, snapshot: warm };

    await db.prisma.$transaction((tx: any) =>
      instanceA.bump(tx, {
        tenantId: TENANT_A,
        principalId: PRINCIPAL_A1,
        reason: 'ASSIGNMENT',
        actorUserId: ADMIN_A,
      }),
    );

    await expect(
      code(instanceB.assertCurrentAuthority(p, scope, hint.snapshot)),
    ).resolves.toBe(ErrorCode.AUTHORITY_GENERATION_STALE);
    const committed = await instanceB.readCommitted(TENANT_A, PRINCIPAL_A1);
    expect(validateCachedHint(hint, committed)).toBeNull();
  });

  it('a principal narrowing leaves the sibling-leaf principal current; a tenant-wide one does not', async () => {
    const db = makeTwoTenantDb();
    const service = db.generations();
    const a2 = await service.readCommitted(TENANT_A, PRINCIPAL_A2);
    await db.prisma.$transaction((tx: any) =>
      service.bump(tx, {
        tenantId: TENANT_A,
        principalId: PRINCIPAL_A1,
        reason: 'ROLE',
        actorUserId: ADMIN_A,
      }),
    );
    await expect(
      service.assertCurrentAuthority(
        principal(PRINCIPAL_A2, TENANT_A),
        { kind: 'tenant', tenantId: TENANT_A },
        a2,
      ),
    ).resolves.toBeDefined();
    await db.prisma.$transaction((tx: any) =>
      service.bump(tx, {
        tenantId: TENANT_A,
        principalId: null,
        reason: 'SUBSCRIPTION',
        actorUserId: ADMIN_A,
      }),
    );
    await expect(
      code(
        service.assertCurrentAuthority(
          principal(PRINCIPAL_A2, TENANT_A),
          { kind: 'tenant', tenantId: TENANT_A },
          a2,
        ),
      ),
    ).resolves.toBe(ErrorCode.AUTHORITY_GENERATION_STALE);
  });

  it('a foreign leaf is 404 and a tenantless principal is refused', async () => {
    const service = makeTwoTenantDb().generations();
    await expect(
      code(
        service.assertCurrentAuthority(
          principal(PRINCIPAL_A1, TENANT_A),
          leaf(TENANT_A, LEAF_B1),
        ),
      ),
    ).resolves.toBe(ErrorCode.RESOURCE_NOT_FOUND);
    await expect(
      code(
        service.assertCurrentAuthority(
          principal(PRINCIPAL_A1, TENANT_A),
          leaf(TENANT_B, LEAF_B1),
        ),
      ),
    ).resolves.toBe(ErrorCode.RESOURCE_NOT_FOUND);
    await expect(
      code(
        service.assertCurrentAuthority(
          { userId: PRINCIPAL_A1, tenantId: null },
          { kind: 'tenant', tenantId: TENANT_A },
        ),
      ),
    ).resolves.toBe(ErrorCode.AUTHORITY_GENERATION_STALE);
  });

  it('an unreadable generation fails closed with 503, never as generation 0', async () => {
    const db = makeTwoTenantDb();
    db.prisma.authority_generations.findMany.mockRejectedValueOnce(
      new Error('db down'),
    );
    await expect(
      code(db.generations().readCommitted(TENANT_A, PRINCIPAL_A1)),
    ).resolves.toBe(ErrorCode.AUTHORITY_GENERATION_UNAVAILABLE);
  });

  it('stamps round-trip and malformed stamps decode to null', () => {
    const snap = {
      tenantId: TENANT_A,
      principalId: PRINCIPAL_A1,
      tenantGeneration: BigInt(3),
      principalGeneration: BigInt(7),
    };
    expect(
      decodeGenerationStamp(
        encodeGenerationStamp(snap),
        TENANT_A,
        PRINCIPAL_A1,
      ),
    ).toEqual(snap);
    for (const bad of [null, '', '3', '3.x', '-1.2', '1.2.3']) {
      expect(
        decodeGenerationStamp(bad as any, TENANT_A, PRINCIPAL_A1),
      ).toBeNull();
    }
  });

  describe('AuthorityGenerationGuard', () => {
    const reflectorWith = (options: unknown) =>
      ({ getAllAndOverride: jest.fn(() => options) }) as any;

    it('passes unmarked routes untouched', async () => {
      const guard = new AuthorityGenerationGuard(
        reflectorWith(undefined),
        makeTwoTenantDb().generations(),
      );
      await expect(guard.canActivate(guardContext({}))).resolves.toBe(true);
    });

    it('re-reads the committed generation and attaches it to the request', async () => {
      const db = makeTwoTenantDb();
      const guard = new AuthorityGenerationGuard(
        reflectorWith({ leafParam: 'schoolId' }),
        db.generations(),
      );
      const request: any = {
        user: { sub: PRINCIPAL_A1, tenant_id: TENANT_A },
        params: { schoolId: LEAF_A1 },
      };
      await expect(guard.canActivate(guardContext(request))).resolves.toBe(
        true,
      );
      expect(request.authoritySnapshot).toMatchObject({
        tenantId: TENANT_A,
        principalGeneration: BigInt(0),
      });
      expect(db.prisma.authority_generations.findMany).toHaveBeenCalledTimes(1);
    });

    it('denies a request whose server-attached hint is older than the committed generation', async () => {
      const db = makeTwoTenantDb();
      const service = db.generations();
      const stale = await service.readCommitted(TENANT_A, PRINCIPAL_A1);
      await db.prisma.$transaction((tx: any) =>
        service.bump(tx, {
          tenantId: TENANT_A,
          principalId: PRINCIPAL_A1,
          reason: 'MFA_ELEVATION',
          actorUserId: ADMIN_A,
        }),
      );
      const guard = new AuthorityGenerationGuard(reflectorWith({}), service);
      const request: any = {
        user: { sub: PRINCIPAL_A1, tenant_id: TENANT_A },
        authorityHint: { value: true, snapshot: stale },
      };
      await expect(
        code(guard.canActivate(guardContext(request))),
      ).resolves.toBe(ErrorCode.AUTHORITY_GENERATION_STALE);
    });

    it('a leaf route without its leaf id is never widened to the tenant', async () => {
      const guard = new AuthorityGenerationGuard(
        reflectorWith({ leafParam: 'schoolId' }),
        makeTwoTenantDb().generations(),
      );
      const request: any = {
        user: { sub: PRINCIPAL_A1, tenant_id: TENANT_A },
        params: {},
      };
      await expect(
        code(guard.canActivate(guardContext(request))),
      ).resolves.toBe(ErrorCode.RESOURCE_NOT_FOUND);
    });
  });
});

describe('BP-REVOCATION-001 FR-003 revocation blocks new work at the next boundary', () => {
  it('BP-REVOCATION-001 FR-003: a warm positive-cache instance and a queued stale snapshot are denied after the durable bump, and a re-read snapshot is current', async () => {
    const db = makeTwoTenantDb();
    const instanceA = db.generations();
    const instanceB = db.generations();
    const scope = leaf(TENANT_A, LEAF_A1);
    const p = principal(PRINCIPAL_A1, TENANT_A);
    const warm = await instanceB.assertCurrentAuthority(p, scope);

    await db.prisma.$transaction((tx: any) =>
      instanceA.bump(tx, {
        tenantId: TENANT_A,
        principalId: PRINCIPAL_A1,
        reason: 'ROLE',
        actorUserId: ADMIN_A,
      }),
    );

    await expect(
      code(instanceB.assertCurrentAuthority(p, scope, warm)),
    ).resolves.toBe(ErrorCode.AUTHORITY_GENERATION_STALE);
    const committed = await instanceB.readCommitted(TENANT_A, PRINCIPAL_A1);
    expect(committed.principalGeneration).toBe(BigInt(1));
    expect(
      validateCachedHint(
        { value: { canMark: true }, snapshot: warm },
        committed,
      ),
    ).toBeNull();
    await expect(
      instanceB.assertCurrentAuthority(p, scope, committed),
    ).resolves.toBeDefined();
    expect(db.audits).toHaveLength(1);
  });
});
