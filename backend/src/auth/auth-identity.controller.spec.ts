import { Test, TestingModule } from '@nestjs/testing';
import {
  ForbiddenException,
  InternalServerErrorException,
  UnauthorizedException,
} from '@nestjs/common';
import { AuthIdentityController } from './auth-identity.controller';
import { PrismaService } from '../prisma/prisma.service';
import { SupabaseGuard } from './supabase.guard';
import { RolesGuard } from './roles.guard';

/**
 * Regression coverage for R4-15 (tenant-scoped identity lookups) and R4-25
 * (server-side re-auth persistence). The helpers use Prisma TAGGED-TEMPLATE raw
 * SQL, so a mocked $queryRaw/$executeRaw receives args as
 * (TemplateStringsArray, ...boundValues). We read the static SQL from call[0]
 * and the bound params from call.slice(1) to prove the caller's tenant_id (and
 * userId) are interpolated into every query.
 */
type RawCall = [TemplateStringsArray, ...unknown[]];
const sqlText = (call: RawCall | [unknown]): string => {
  const query = call[0] as {
    sql?: string | string[];
    strings?: readonly string[];
  };
  if (typeof query?.sql === 'string') return query.sql;
  if (Array.isArray(query?.sql)) return query.sql.join(' ');
  if (query?.strings) return Array.from(query.strings).join(' ');
  return Array.from(call[0] as TemplateStringsArray).join(' ');
};
const boundValues = (call: RawCall): unknown[] => call.slice(1);

/**
 * PENDING-MIGRATION-COVERAGE: session_reauth_proofs @ 20260817012200_session_bound_reauth_proofs.sql
 * INV-CONTRACT-008 / INV-VERIFY-023: the raw-SQL double models the desired
 * post-migration contract; it does not prove step-up works in production.
 */
describe('AuthIdentityController', () => {
  let controller: AuthIdentityController;

  // setUsername runs inside $transaction(cb) using tx.$executeRaw; expose a
  // per-tx executeRaw so tests can drive the UPDATE-then-INSERT branches.
  const txExecuteRaw = jest.fn();
  const prisma = {
    $queryRaw: jest.fn(),
    $executeRaw: jest.fn(),
    $transaction: jest.fn((cb: (tx: unknown) => unknown) =>
      cb({ $executeRaw: txExecuteRaw }),
    ),
  };

  // tenant comes from the signed JWT, never the client.
  const proofTimestamp = Math.floor(Date.now() / 1000);
  const req = {
    user: {
      sub: 'u-1',
      tenant_id: 't-1',
      sessionId: 'session-unit-u-1',
      iat: proofTimestamp,
      amr: [{ method: 'password', timestamp: proofTimestamp }],
    },
  } as never;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [AuthIdentityController],
      providers: [{ provide: PrismaService, useValue: prisma }],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .compile();

    controller = module.get(AuthIdentityController);
  });

  afterEach(() => jest.clearAllMocks());

  describe('getIdentityById (R4-15)', () => {
    it('binds BOTH the self userId and caller tenant_id into the lookup', async () => {
      prisma.$queryRaw.mockResolvedValue([
        { id: 'i-1', username: 'jdoe', last_reauth_at: null },
      ]);

      const result = await controller.getIdentityById(req, 'u-1');

      expect(result).toEqual({
        id: 'i-1',
        username: 'jdoe',
        last_reauth_at: null,
      });
      const call = prisma.$queryRaw.mock.calls[0] as RawCall;
      // Without the tenant_id bound, this is a cross-tenant enumeration.
      expect(boundValues(call)).toContain('u-1');
      expect(boundValues(call)).toContain('t-1');
    });

    it('rejects an arbitrary same-tenant user before querying identity data', async () => {
      await expect(
        controller.getIdentityById(req, 'target-user'),
      ).rejects.toBeInstanceOf(ForbiddenException);
      expect(prisma.$queryRaw).not.toHaveBeenCalled();
    });

    it('refuses (returns null, no DB hit) when the caller has no tenant', async () => {
      const noTenant = { user: { sub: 'u-1' } } as never;

      const result = await controller.getIdentityById(noTenant, 'x');

      expect(result).toBeNull();
      expect(prisma.$queryRaw).not.toHaveBeenCalled();
    });

    it('selects last_reauth_at so the portal 15-min window can persist (R4-25)', async () => {
      prisma.$queryRaw.mockResolvedValue([
        { id: 'i-1', username: 'jdoe', last_reauth_at: new Date() },
      ]);

      await controller.getIdentityById(req, 'u-1');

      const call = prisma.$queryRaw.mock.calls[0] as RawCall;
      expect(sqlText(call)).toContain('last_reauth_at');
    });

    it('propagates a failed identity read instead of returning not-found', async () => {
      const databaseFailure = new Error('identity store unavailable');
      prisma.$queryRaw.mockRejectedValue(databaseFailure);

      await expect(controller.getIdentityById(req, 'u-1')).rejects.toBe(
        databaseFailure,
      );
    });
  });

  describe('getIdentityByUsername (R4-15)', () => {
    it('binds the caller tenant_id and returns null for an omitted username', async () => {
      prisma.$queryRaw.mockResolvedValue([
        { id: 'i-1', user_id: 'u-9', username: 'jdoe' },
      ]);

      await controller.getIdentityByUsername(req, 'jdoe');
      const call = prisma.$queryRaw.mock.calls[0] as RawCall;
      expect(boundValues(call)).toContain('u-1');
      expect(boundValues(call)).toContain('jdoe');
      expect(boundValues(call)).toContain('t-1');

      // omitted username no longer 500s nor reaches the DB
      prisma.$queryRaw.mockClear();
      const missing = await controller.getIdentityByUsername(
        req,
        undefined as never,
      );
      expect(missing).toBeNull();
      expect(prisma.$queryRaw).not.toHaveBeenCalled();
    });

    it('propagates a failed username lookup instead of returning not-found', async () => {
      const databaseFailure = new Error('identity store unavailable');
      prisma.$queryRaw.mockRejectedValue(databaseFailure);

      await expect(controller.getIdentityByUsername(req, 'jdoe')).rejects.toBe(
        databaseFailure,
      );
    });
  });

  describe('setUsername', () => {
    it('UPDATEs the caller row (own user_id) without inserting when it exists', async () => {
      txExecuteRaw.mockResolvedValueOnce(1).mockResolvedValueOnce(1);
      const res = await controller.setUsername(req, {
        username: 'Alice',
      } as never);
      expect(res).toEqual({ success: true });
      expect(txExecuteRaw).toHaveBeenCalledTimes(2); // lock + UPDATE, no INSERT
      expect(sqlText(txExecuteRaw.mock.calls[0] as [unknown])).toContain(
        'pg_advisory_xact_lock',
      );
      const upd = txExecuteRaw.mock.calls[1] as RawCall;
      expect(sqlText(upd)).toContain('UPDATE user_identity');
      // keyed on the caller (u-1); canonical is lower-cased
      expect(boundValues(upd)).toContain('u-1');
      expect(boundValues(upd)).toContain('t-1');
      expect(boundValues(upd)).toContain('alice');
      expect(sqlText(upd)).toContain('tenant_id');
    });

    it('INSERTs when no existing row (UPDATE affected 0)', async () => {
      txExecuteRaw
        .mockResolvedValueOnce(1)
        .mockResolvedValueOnce(0)
        .mockResolvedValueOnce(1);
      const res = await controller.setUsername(req, {
        username: 'Bob',
      } as never);
      expect(res).toEqual({ success: true });
      expect(txExecuteRaw).toHaveBeenCalledTimes(3);
      const ins = txExecuteRaw.mock.calls[2] as RawCall;
      expect(sqlText(ins)).toContain('INSERT INTO user_identity');
      expect(boundValues(ins)).toContain('u-1');
      expect(boundValues(ins)).toContain('t-1');
    });

    it('surfaces a DB failure as a 500', async () => {
      prisma.$transaction.mockRejectedValueOnce(new Error('42P10'));
      await expect(
        controller.setUsername(req, { username: 'X' } as never),
      ).rejects.toBeInstanceOf(InternalServerErrorException);
    });

    it('rejects a caller with no tenant before starting the transaction', async () => {
      const noTenant = { user: { sub: 'u-1' } } as never;

      await expect(
        controller.setUsername(noTenant, { username: 'Alice' } as never),
      ).rejects.toBeInstanceOf(ForbiddenException);

      expect(prisma.$transaction).not.toHaveBeenCalled();
    });
  });

  describe('triggerReauth (R4-25)', () => {
    it('rethrows a missing-proof rejection without converting it to a 500', async () => {
      const noProof = {
        user: { sub: 'reauth-unit-bare-user', tenant_id: 't-1' },
      } as never;

      await expect(
        controller.triggerReauth(noProof, 'reauth-unit-bare-user'),
      ).rejects.toBeInstanceOf(UnauthorizedException);
      expect(prisma.$executeRaw).not.toHaveBeenCalled();
    });

    it('persists last_reauth_at for the CALLER (req.user.sub), tenant-scoped [PENDING MIGRATION — NOT DEPLOYED: session_reauth_proofs]', async () => {
      txExecuteRaw.mockResolvedValue(1);

      // path :userId names the caller; a foreign id is refused (see adjudication spec)
      const res = await controller.triggerReauth(req, 'u-1');

      expect(res).toEqual({
        success: true,
        message: 'Re-authentication recorded',
      });
      const claim = txExecuteRaw.mock.calls[0] as RawCall;
      const display = txExecuteRaw.mock.calls[1] as RawCall;
      expect(sqlText(claim)).toContain('session_reauth_proofs');
      expect(sqlText(display)).toContain('last_reauth_at');
      // self (u-1) + tenant (t-1) bound; the spoofed path id is NOT used
      expect(boundValues(claim)).toContain('u-1');
      expect(boundValues(claim)).toContain('t-1');
      expect(boundValues(claim)).toContain('session-unit-u-1');
      expect(boundValues(claim)).not.toContain('someone-else');
      expect(boundValues(claim)).toContainEqual(
        new Date(proofTimestamp * 1000),
      );
    });

    it('does not write and reports failure when tenant context is missing', async () => {
      const noTenant = { user: { sub: 'u-1' } } as never;

      const res = await controller.triggerReauth(noTenant, 'u-1');

      expect(res).toEqual({
        success: false,
        message: 'Re-authentication required',
      });
      expect(prisma.$executeRaw).not.toHaveBeenCalled();
    });

    it('surfaces a DB failure as a 500 [PENDING MIGRATION — NOT DEPLOYED: session_reauth_proofs]', async () => {
      txExecuteRaw.mockRejectedValue(new Error('db down'));

      await expect(controller.triggerReauth(req, 'u-1')).rejects.toBeInstanceOf(
        InternalServerErrorException,
      );
    });
  });
});

describe('adjudication: reauth is recorded for the subject in the path (auth-session)', () => {
  it('posting reauth for another user id is refused, not recorded as success', async () => {
    const ctrl = new AuthIdentityController({} as never);
    const outcome = await ctrl
      .triggerReauth(
        { user: { sub: 'caller', tenant_id: 't1', sessionId: 's1' } } as never,
        'someone-else-id',
      )
      .catch((e: unknown) => e);
    expect(outcome).toBeInstanceOf(ForbiddenException);
  });
});
