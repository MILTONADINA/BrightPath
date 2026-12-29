import { ErrorCode } from '../../common/errors/error-codes';
import { deny, scopeOf } from './governed-policy-helper';
import type { PolicyActor, PolicyDeps } from './governed-policy.ports';

/** Exact graduate binding, not staff approval, attendance or registration alone. */
export async function requireParticipant(
  deps: PolicyDeps,
  actor: PolicyActor,
  eventId: string,
  participantId: string,
) {
  const binding = await deps.prisma.alumni_identity_bindings.findFirst({
    where: { ...scopeOf(actor), principal_id: actor.userId },
    select: { student_id: true },
  });
  const school = {
    tenant_id: actor.tenantId,
    organization_id: actor.organizationId,
  };
  const registration =
    binding &&
    (await deps.prisma.alumni_event_registrations.findFirst({
      where: {
        id: participantId,
        event_id: eventId,
        tenant_id: actor.tenantId,
        alumni_events: { is: school },
        alumni: {
          is: {
            ...school,
            student_id: binding.student_id,
            students: { is: school },
          },
        },
      },
      select: { id: true },
    }));
  if (!registration) await deny(deps, actor, ErrorCode.RESOURCE_NOT_FOUND);
}
