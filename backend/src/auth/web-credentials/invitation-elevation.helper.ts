import type { Request } from 'express';
import { createHash } from 'node:crypto';
import { isPlainObject } from '../../release-authority/release-authority-canonical.helper';
import { resolveCeremonyContext } from '../web-ceremonies/ceremony-context.helper';
import { elevationRequired } from '../web-ceremonies/ceremony-errors.helper';
import type { PurposeElevationRuntime } from './purpose-elevation.helper';

export function invitationElevationRoute(
  controller: string | undefined,
  handler: string | undefined,
): boolean {
  return (
    controller === 'PlatformAdministratorInvitationsController' &&
    handler === 'issue'
  );
}

/** INV-SEC-268: operation, intent, target and exact request bytes define the authority.
 * Spend is a compare-and-set before the issuing service can run. A later refusal
 * does not restore the proof: recovery requires another fresh ceremony.
 */
export async function consumeInvitationElevation(
  runtime: PurposeElevationRuntime | null,
  request: Request,
): Promise<void> {
  if (!runtime) throw elevationRequired();
  const body: unknown = request.body;
  const tenantId = request.params.tenantId;
  if (
    !isPlainObject(body) ||
    typeof tenantId !== 'string' ||
    typeof body.intent_id !== 'string' ||
    typeof body.leaf_school_id !== 'string' ||
    typeof body.contact_email !== 'string' ||
    Object.keys(body).some(
      (key) => !['intent_id', 'leaf_school_id', 'contact_email'].includes(key),
    )
  )
    throw elevationRequired();
  const operation = 'identity.platform_administrator.invitation_issue';
  // Match the installed practice driver's wire binding, including field order.
  const digest = (value: unknown) =>
    `sha256:${createHash('sha256').update(JSON.stringify(value)).digest('hex')}`;
  const binding = {
    idempotencyKey: digest([operation, body.intent_id]),
    evidenceDigest: digest({
      operation,
      tenant_id: tenantId,
      intent_id: body.intent_id,
      leaf_school_id: body.leaf_school_id,
      contact_email: body.contact_email,
    }),
  };
  const ctx = await resolveCeremonyContext(runtime.context, request);
  if (!(await runtime.purposeElevation.consumeInvitation(ctx, binding)))
    throw elevationRequired();
}
