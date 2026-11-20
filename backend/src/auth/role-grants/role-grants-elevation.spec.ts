import type { ExecutionContext } from '@nestjs/common';
import { GUARDS_METADATA } from '@nestjs/common/constants';
import { RecentReauthGuard } from '../recent-reauth.guard';
import { RoleGrantsController } from './role-grants.controller';
import { PurposeElevationVerifier } from '../web-credentials/purpose-elevation.helper';
import { SessionElevationStore } from '../web-credentials/session-elevation.store';

jest.mock('../bff-request-intake.guard', () => ({
  hasValidatedBffPrincipal: () => true,
}));
const now = Date.UTC(2026, 10, 19, 12);
const handlers = [
  'issue',
  'revoke',
  'issuePlatform',
  'revokePlatform',
] as const;

describe('canonical grants use the existing session ROLE_GRANT elevation', () => {
  function fixture(row: Record<string, unknown> | null) {
    const store = new SessionElevationStore({
      session_elevations: {
        findFirst: async ({ where }) =>
          row && Object.entries(where).every(([k, v]) => row[k] === v)
            ? row
            : null,
      },
    } as never);
    const runtime = {
      context: {
        policy: { sessionHandle: () => 'opaque' },
        store: {
          load: async () => ({
            binding: {
              userId: 'u',
              tenantId: 't',
              sessionId: 's',
              generation: 1,
            },
          }),
        },
        crypto: { digestHandle: () => 'digest' },
      },
      purposeElevation: new PurposeElevationVerifier({
        bindings: {
          active: async () => [{ providerFactorId: 'f', factorVersion: 1 }],
        } as never,
        elevations: store,
        now: () => now,
      }),
    };
    const writes = jest.fn();
    const guard = new RecentReauthGuard({} as never, runtime as never);
    const invoke = async (name: (typeof handlers)[number]) => {
      const request = {
        user: { userId: 'u', sub: 'u', tenant_id: 't', role: 'admin' },
      };
      const ctx = {
        getClass: () => RoleGrantsController,
        getHandler: () => RoleGrantsController.prototype[name],
        switchToHttp: () => ({ getRequest: () => request }),
      } as unknown as ExecutionContext;
      await guard.canActivate(ctx);
      writes();
    };
    return { invoke, writes };
  }
  const valid = {
    tenant_id: 't',
    user_id: 'u',
    session_id: 's',
    session_generation: 1,
    purpose: 'ROLE_GRANT',
    factor_id: 'f',
    factor_version: 1,
    granted_at: new Date(now - 1000),
    expires_at: new Date(now + 60000),
    revoked_at: null,
  };
  it.each(handlers)(
    '%s refuses missing, wrong-purpose, expired and other-session elevation before writes',
    async (handler) => {
      for (const row of [
        null,
        { ...valid, purpose: 'FACTOR_CHANGE' },
        { ...valid, expires_at: new Date(now - 1) },
        { ...valid, session_id: 'other' },
        { ...valid, session_generation: 2 },
      ]) {
        const f = fixture(row);
        await expect(f.invoke(handler)).rejects.toMatchObject({
          code: 'AUTH.ELEVATION.REQUIRED',
        });
        expect(f.writes).not.toHaveBeenCalled();
      }
    },
  );
  it.each(handlers)('%s admits live ROLE_GRANT elevation', async (handler) => {
    const f = fixture(valid);
    await expect(f.invoke(handler)).resolves.toBeUndefined();
    expect(f.writes).toHaveBeenCalledTimes(1);
  });
  it('does not step up read-only inventory', () => {
    expect(
      Reflect.getMetadata(
        GUARDS_METADATA,
        RoleGrantsController.prototype.list,
      ) ?? [],
    ).not.toContain(RecentReauthGuard);
    expect(
      Reflect.getMetadata(GUARDS_METADATA, RoleGrantsController) ?? [],
    ).not.toContain(RecentReauthGuard);
  });
});
