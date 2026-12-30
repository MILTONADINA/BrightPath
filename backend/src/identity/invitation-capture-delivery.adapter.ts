import { createHash } from 'node:crypto';
import { constants } from 'node:fs';
import { open } from 'node:fs/promises';
import { isAbsolute } from 'node:path';
import { isReleaseRestrictedRuntime } from '../common/guards/release-admission.guard';

import { InvitationPolicyPorts } from './identity-invitation.ports';
import { inAppInvitationDelivery } from './invitation-in-app-delivery.adapter';

type DeliveryPort = Pick<InvitationPolicyPorts, 'deliver' | 'inApp'>;

/** Local-only credential sink. Never send captured credentials to a logger. */
export class InvitationCaptureDeliveryAdapter implements DeliveryPort {
  constructor(private readonly file: string) {}

  async deliver(
    args: Parameters<InvitationPolicyPorts['deliver']>[0],
  ): Promise<'sent' | 'failed'> {
    try {
      const line = JSON.stringify({
        invitation_id: args.invitationId,
        tenant_id: args.tenantId,
        recipient_hash: createHash('sha256')
          .update(args.contactEmail.trim().toLowerCase())
          .digest('hex'),
        token: args.token,
        expires_at: args.expiresAt.toISOString(),
      });
      const handle = await open(
        this.file,
        constants.O_WRONLY |
          constants.O_CREAT |
          constants.O_APPEND |
          constants.O_NOFOLLOW,
        0o600,
      );
      try {
        if (!(await handle.stat()).isFile()) return 'failed';
        await handle.chmod(0o600);
        await handle.appendFile(`${line}\n`, 'utf8');
      } finally {
        await handle.close();
      }
      return 'sent';
    } catch {
      return 'failed';
    }
  }
}

/**
 * An own-property `deliver`, so the module's object spread over the role-grant
 * ports keeps it (a class method lives on the prototype and would be dropped).
 */
function captureDelivery(
  adapter: InvitationCaptureDeliveryAdapter,
): DeliveryPort {
  return { deliver: (args) => adapter.deliver(args) };
}

/**
 * Evaluated once by the IdentityModule provider factory at startup. An explicit
 * local capture file wins; otherwise the tenant invitation delivery is used.
 */
export function invitationDeliveryBinding(
  env: Readonly<Record<string, string | undefined>> = process.env,
  delivery: DeliveryPort = inAppInvitationDelivery(env),
): DeliveryPort {
  const enabled = env.INVITATION_CAPTURE_ENABLED === 'true';
  if (isReleaseRestrictedRuntime(env)) {
    if (enabled) {
      throw new Error(
        'Invitation capture is forbidden in a release-restricted runtime',
      );
    }
    return inAppInvitationDelivery(env);
  }
  const file = env.INVITATION_CAPTURE_FILE;
  return enabled && file && isAbsolute(file)
    ? captureDelivery(new InvitationCaptureDeliveryAdapter(file))
    : delivery;
}
