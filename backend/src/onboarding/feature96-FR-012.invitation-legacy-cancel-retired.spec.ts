import { existsSync } from 'fs';
import { join } from 'path';
import { RequestMethod } from '@nestjs/common';
import { METHOD_METADATA, PATH_METADATA } from '@nestjs/common/constants';
import { InvitationsController } from './invitations.controller';
import { InvitationsManagementService } from './invitations-management.service';
import { InvitationRevokeController } from './invitation-revoke.controller';
import { InvitationReissueController } from './invitation-reissue.controller';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';

/**
 * Feature 96 FR-012 (with FR-007, FR-010, FR-011; BP-INVITATION-REVOKE-001).
 *
 * The legacy POST /invitations/:id/cancel soft-cancelled with a tenant-only
 * predicate and bypassed the class gate, intent_id idempotency, the revoke
 * throttle, the id-only audit and version CAS. It is retired: the only route
 * that moves a pending invitation to a terminal non-accepted state is
 * POST /invitations/:id/revoke (re-issue revokes through the same gates and
 * then creates a NEW invitation).
 */

type ControllerClass = { prototype: object; name: string };

function routesOf(controller: ControllerClass) {
  const base = Reflect.getMetadata(PATH_METADATA, controller) as string;
  const proto = controller.prototype as Record<string, unknown>;
  return Object.getOwnPropertyNames(proto)
    .filter((name) => name !== 'constructor')
    .map((name) => {
      const handler = proto[name] as object;
      return {
        controller: controller.name,
        base,
        handler: name,
        path: Reflect.getMetadata(PATH_METADATA, handler) as string | undefined,
        method: Reflect.getMetadata(METHOD_METADATA, handler) as
          RequestMethod | undefined,
      };
    })
    .filter((route) => route.path !== undefined);
}

describe('feature 96 FR-012: legacy invitation cancel is retired', () => {
  const invitationControllers: ControllerClass[] = [
    InvitationsController,
    InvitationRevokeController,
    InvitationReissueController,
  ];

  // Feature 21 FR-005 / O-21-2 (DECIDED): a legacy route is "absent or
  // denied at the server". The merged tree keeps the legacy cancel and resend
  // as server-denied stubs; either form leaves no reachable success path.
  async function deniedOrAbsent(handlerName: string) {
    const handler = (
      InvitationsController.prototype as unknown as Record<
        string,
        ((...args: unknown[]) => unknown) | undefined
      >
    )[handlerName];
    if (handler === undefined) return 'absent';
    let refusal: unknown;
    try {
      await handler.call(
        Object.create(InvitationsController.prototype),
        'inv-1',
      );
    } catch (error) {
      refusal = error;
    }
    expect(refusal).toBeInstanceOf(DomainException);
    expect((refusal as DomainException).code).toBe(
      ErrorCode.RELEASE_OPERATION_DISABLED,
    );
    return 'denied';
  }

  it('InvitationsController has no working POST :id/cancel (absent or server-denied)', async () => {
    const routes = routesOf(InvitationsController);
    const cancels = routes.filter(
      (r) => r.method === RequestMethod.POST && /cancel/i.test(r.path ?? ''),
    );
    for (const route of cancels) {
      await expect(deniedOrAbsent(route.handler)).resolves.toBe('denied');
    }
    expect(['absent', 'denied']).toContain(await deniedOrAbsent('cancel'));
  });

  it('InvitationsController is read-only: every route but GET /invitations is server-denied', async () => {
    const routes = routesOf(InvitationsController);
    expect(
      routes.filter((r) => r.method === RequestMethod.GET).map((r) => r.path),
    ).toEqual(['/']);
    for (const route of routes.filter((r) => r.method !== RequestMethod.GET)) {
      await expect(deniedOrAbsent(route.handler)).resolves.toBe('denied');
    }
  });

  it('the only working invitation POST routes are :id/revoke and :id/reissue', async () => {
    const posts = invitationControllers
      .flatMap(routesOf)
      .filter((r) => r.base === 'invitations')
      .filter((r) => r.method === RequestMethod.POST);
    const working: string[] = [];
    for (const route of posts) {
      if (route.controller === InvitationsController.name) {
        await expect(deniedOrAbsent(route.handler)).resolves.toBe('denied');
      } else {
        working.push(route.path as string);
      }
    }
    expect(working.sort()).toEqual([':id/reissue', ':id/revoke']);
  });

  it('the management service no longer carries a soft-cancel', () => {
    expect(
      (
        InvitationsManagementService.prototype as unknown as Record<
          string,
          unknown
        >
      ).cancelInvitation,
    ).toBeUndefined();
  });

  it('the tenant-only cancelPendingInvitation guard module is deleted', () => {
    expect(existsSync(join(__dirname, 'invitation-resend.guard.ts'))).toBe(
      false,
    );
  });
});
