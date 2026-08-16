import { PrismaService } from '../prisma/prisma.service';
import { findRecentSessionReauthProof } from '../auth/session-reauth-proof.helper';

export interface SensitiveActionInput {
  action_type: 'view' | 'modify';
  entity_type: string;
  entity_id?: string | null;
}

/** Persist client-described action context with server-derived re-auth state. */
export async function writeSensitiveActionAudit(
  prisma: PrismaService,
  actor: { tenantId: string; userId: string; sessionId?: string | null },
  input: SensitiveActionInput,
) {
  const proof = actor.sessionId
    ? await findRecentSessionReauthProof(prisma, {
        tenantId: actor.tenantId,
        userId: actor.userId,
        sessionId: actor.sessionId,
      })
    : null;

  return prisma.security_audit_events.create({
    data: {
      tenant_id: actor.tenantId,
      user_id: actor.userId,
      event_type: `sensitive_action_${input.action_type}`,
      severity: 'low',
      description: `Sensitive ${input.action_type} on ${input.entity_type}`,
      metadata: {
        entity_type: input.entity_type,
        entity_id: input.entity_id ?? null,
        reauth_method: proof?.method ?? null,
        reauth_completed: proof !== null,
      },
    },
  });
}
