import type { Request } from 'express';
import { createHash } from 'node:crypto';
import { isPlainObject } from '../../release-authority/release-authority-canonical.helper';
import { resolveCeremonyContext } from '../web-ceremonies/ceremony-context.helper';
import { elevationRequired } from '../web-ceremonies/ceremony-errors.helper';
import type { PurposeElevationRuntime } from './purpose-elevation.helper';

/** What one route's proof covers: the operation and the exact request. */
interface BoundRoute {
  readonly operation: string;
  /** The path names an invitation row, digested after the tenant. */
  readonly target: boolean;
  /** Exactly these body fields, digested in this order. */
  readonly fields: ReadonlyArray<readonly [string, 'string' | 'number']>;
}

const lifecycle = (verb: 'revoke' | 'reissue'): BoundRoute => ({
  operation: `identity.platform_administrator.invitation_${verb}`,
  target: true,
  fields: [
    ['intent_id', 'string'],
    ['expected_version', 'number'],
  ],
});

const BOUND_ROUTES: ReadonlyMap<string, BoundRoute> = new Map([
  [
    'PlatformAdministratorInvitationsController.issue',
    {
      operation: 'identity.platform_administrator.invitation_issue',
      target: false,
      fields: [
        ['intent_id', 'string'],
        ['leaf_school_id', 'string'],
        ['contact_email', 'string'],
      ],
    },
  ],
  // INV-AUTHZ-352: a re-issue shows a new administrator link, so one step-up
  // must never cover a second one.
  [
    'PlatformAdministratorInvitationLifecycleController.revoke',
    lifecycle('revoke'),
  ],
  [
    'PlatformAdministratorInvitationLifecycleController.reissue',
    lifecycle('reissue'),
  ],
]);

export function invitationElevationRoute(
  controller: string | undefined,
  handler: string | undefined,
): boolean {
  return BOUND_ROUTES.has(`${controller}.${handler}`);
}

/** INV-SEC-268: operation, intent, target and exact request bytes define the authority.
 * Spend is a compare-and-set before the issuing service can run. A later refusal
 * does not restore the proof: recovery requires another fresh ceremony.
 */
export async function consumeInvitationElevation(
  runtime: PurposeElevationRuntime | null,
  request: Request,
  controller: string | undefined,
  handler: string | undefined,
): Promise<void> {
  const route = BOUND_ROUTES.get(`${controller}.${handler}`);
  if (!runtime || !route) throw elevationRequired();
  const body: unknown = request.body;
  const tenantId = request.params.tenantId;
  const invitationId = request.params.id;
  if (
    !isPlainObject(body) ||
    typeof tenantId !== 'string' ||
    (route.target && typeof invitationId !== 'string') ||
    route.fields.some(([name, type]) => typeof body[name] !== type) ||
    Object.keys(body).some(
      (key) => !route.fields.some(([name]) => name === key),
    )
  )
    throw elevationRequired();
  const { operation } = route;
  // Match the installed practice driver's wire binding, including field order.
  const digest = (value: unknown) =>
    `sha256:${createHash('sha256').update(JSON.stringify(value)).digest('hex')}`;
  const binding = {
    idempotencyKey: digest([operation, body.intent_id]),
    evidenceDigest: digest({
      operation,
      tenant_id: tenantId,
      ...(route.target ? { invitation_id: invitationId } : {}),
      ...Object.fromEntries(route.fields.map(([name]) => [name, body[name]])),
    }),
  };
  const ctx = await resolveCeremonyContext(runtime.context, request);
  if (!(await runtime.purposeElevation.consumeInvitation(ctx, binding)))
    throw elevationRequired();
}
