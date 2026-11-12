import { existsSync } from 'fs';
import { join } from 'path';
import { RequestMethod } from '@nestjs/common';
import { METHOD_METADATA, PATH_METADATA } from '@nestjs/common/constants';
import { InvitationsController } from './invitations.controller';
import { InvitationsManagementService } from './invitations-management.service';
import { InvitationRevokeController } from './invitation-revoke.controller';
import { InvitationReissueController } from './invitation-reissue.controller';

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
          | RequestMethod
          | undefined,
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

  it('InvitationsController exposes no POST :id/cancel route and no cancel handler', () => {
    const routes = routesOf(InvitationsController);
    expect(
      routes.filter(
        (r) => r.method === RequestMethod.POST && /cancel/i.test(r.path ?? ''),
      ),
    ).toEqual([]);
    expect(
      (InvitationsController.prototype as unknown as Record<string, unknown>)
        .cancel,
    ).toBeUndefined();
  });

  it('InvitationsController is read-only: its only route is GET /invitations', () => {
    const routes = routesOf(InvitationsController);
    expect(routes.map((r) => [r.method, r.path])).toEqual([
      [RequestMethod.GET, '/'],
    ]);
  });

  it('the only invitation POST routes are :id/revoke and :id/reissue', () => {
    const posts = invitationControllers
      .flatMap(routesOf)
      .filter((r) => r.base === 'invitations')
      .filter((r) => r.method === RequestMethod.POST)
      .map((r) => r.path)
      .sort();
    expect(posts).toEqual([':id/reissue', ':id/revoke']);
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
