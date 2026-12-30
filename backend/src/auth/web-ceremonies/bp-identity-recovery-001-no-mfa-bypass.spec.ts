/**
 * BP-IDENTITY-RECOVERY-001 with BP-IDENTITY-MFA-001 (OWNER-IDENTITY-001
 * Option A): recovery and invitation acceptance (initial password) never
 * remove, replace or bypass the TOTP factor and never yield an elevated
 * session. A completed reset revokes every BFF session (bff_revoke_all bumps
 * the principal epoch, which is what invalidates every live elevation), and
 * the next sign-in of a required-MFA principal is aal1 until it verifies TOTP.
 */
import { ExecutionContext, ForbiddenException, Logger } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { PrismaService } from '../../prisma/prisma.service';
import { MfaPolicyGuard } from '../mfa-policy.guard';
import { requestSnapshotReads } from '../request-snapshot-prisma.spec-helper';
import { loadSessionElevation } from '../mfa-session-proof.helper';
import type { LinkCeremony } from './ceremony-catalogue';
import type { WebCeremonyProviderPort } from './ceremony-provider.port';
import { RecoveryCeremony } from './recovery-ceremony.helper';

const USER = '22222222-2222-4222-8222-222222222222';
const ORIGIN = 'https://portal.example.test';
const TOKEN = 'A'.repeat(43);
const INTENT = '33333333-3333-4333-8333-333333333333';
const PASSWORD = 'Correct-Horse-Battery-9!';

function harness() {
  const provider: jest.Mocked<WebCeremonyProviderPort> = {
    setPassword: jest.fn().mockResolvedValue(undefined),
    verifyPassword: jest.fn(),
    deliverLink: jest.fn(),
    enrollTotp: jest.fn(),
    verifyTotp: jest.fn(),
    removeFactor: jest.fn(),
  };
  const links = {
    issue: jest.fn(),
    claim: jest.fn().mockResolvedValue({
      outcome: 'CLAIMED',
      linkId: 'link-1',
      userId: USER,
    }),
    failClaim: jest.fn(),
    complete: jest.fn().mockResolvedValue(true),
  };
  const sessions = { revokeAll: jest.fn().mockResolvedValue(undefined) };
  const db = { $queryRaw: jest.fn() };
  const ceremony = new RecoveryCeremony({
    db: db as never,
    links: links as never,
    provider,
    sessions: sessions as never,
    revokeBearerSessions: jest.fn().mockResolvedValue({}),
    revokeProviderSessions: jest.fn().mockResolvedValue(0),
    reconcileProviderSessions: jest.fn().mockResolvedValue(0),
    signals: { emit: jest.fn() },
    origin: ORIGIN,
    now: () => 1_800_000_000_000,
  });
  return { ceremony, provider, links, sessions, db };
}

const ceremonies: LinkCeremony[] = ['PASSWORD_RECOVERY', 'ACCOUNT_SETUP'];

describe('BP-IDENTITY-RECOVERY-001 recovery never removes the factor or elevates', () => {
  it.each(ceremonies)(
    'BP-IDENTITY-RECOVERY-001 %s completion sets only the password: no factor removal, enrolment or TOTP step',
    async (kind) => {
      const h = harness();
      await expect(
        h.ceremony.complete(kind, TOKEN, PASSWORD, INTENT, ORIGIN),
      ).resolves.toBeUndefined();
      expect(h.provider.setPassword).toHaveBeenCalledWith(USER, PASSWORD);
      expect(h.provider.removeFactor).not.toHaveBeenCalled();
      expect(h.provider.enrollTotp).not.toHaveBeenCalled();
      expect(h.provider.verifyTotp).not.toHaveBeenCalled();
      // No elevation is written: the ceremony issues no session and touches
      // no elevation table (its only raw-SQL use is the identity lookup).
      expect(h.db.$queryRaw).not.toHaveBeenCalled();
    },
  );

  it.each(ceremonies)(
    'BP-IDENTITY-RECOVERY-001 %s completion revokes every BFF session, ending any prior elevation',
    async (kind) => {
      const h = harness();
      await h.ceremony.complete(kind, TOKEN, PASSWORD, INTENT, ORIGIN);
      // FR-016: once before the password change and once after it.
      expect(h.sessions.revokeAll).toHaveBeenCalledTimes(2);
      expect(h.sessions.revokeAll).toHaveBeenCalledWith(USER);
    },
  );

  it('BP-IDENTITY-RECOVERY-001 a failed session revocation is an outage, never a silent success', async () => {
    const h = harness();
    h.sessions.revokeAll.mockRejectedValue(new Error('db down'));
    await expect(
      h.ceremony.complete('PASSWORD_RECOVERY', TOKEN, PASSWORD, INTENT, ORIGIN),
    ).rejects.toMatchObject({ status: 503 });
  });

  it('BP-SESSION-ELEVATE-001 an elevation counts only for the live principal epoch (revoke-all drops it)', async () => {
    const raw = jest.fn().mockResolvedValue([]);
    await loadSessionElevation(
      { $queryRaw: raw } as never,
      USER,
      'old-session',
    );
    const sql = (
      raw.mock.calls[0][0] as { strings: readonly string[] }
    ).strings.join('?');
    expect(sql).toMatch(/p\.epoch = e\.principal_epoch/);
    expect(sql).toMatch(/revoked_at IS NULL/);
  });

  it('BP-IDENTITY-MFA-001 after recovery a school administrator signs in at aal1 and must still verify TOTP', async () => {
    jest.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined);
    // The new provider session after recovery has no elevation of the live epoch.
    const prisma = requestSnapshotReads({
      requireMfa: false,
      roles: [{ role: 'admin', tenant_id: 'tenant-1', organization_id: null }],
      elevations: [],
    });
    const guard = new MfaPolicyGuard(
      new Reflector(),
      prisma as unknown as PrismaService,
    );
    class PrivilegedController {
      op() {
        return 'ok';
      }
    }
    const context = {
      switchToHttp: () => ({
        getRequest: () => ({
          user: { sub: USER, sessionId: 'post-recovery' },
          headers: {},
        }),
      }),
      getHandler: () => PrivilegedController.prototype.op,
      getClass: () => PrivilegedController,
    } as unknown as ExecutionContext;
    await expect(guard.canActivate(context)).rejects.toBeInstanceOf(
      ForbiddenException,
    );
    jest.restoreAllMocks();
  });
});
