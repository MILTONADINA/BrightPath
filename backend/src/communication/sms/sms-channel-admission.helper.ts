import type { CommunicationProviderAdmissionService } from '../communication-provider-admission.service';
import { africasTalkingIdentity } from '../communication-provider-admission.helper';

/**
 * Feature 75 FR-015 / US-75.5: provider-operation admission for the exact SMS
 * channel, before any quota reservation or provider effect. The per-channel
 * send permission above this layer (and the feature-73 provider decision gate,
 * admitSms) stays in force. A denial leaves every recipient undelivered with
 * the denial status; it never throws. Returns null when admitted (or when no
 * provider is configured, so no provider effect can happen).
 * Extracted from SmsSenderService to keep it under the 200-line cap.
 */
export async function refuseUnadmittedSmsChannel(
  admission: CommunicationProviderAdmissionService,
  hasProvider: boolean,
  recipientCount: number,
  scope: {
    tenantId?: string;
    organizationId?: string | null;
    actorId?: string;
  },
): Promise<{ success: false; error: string }[] | null> {
  if (!hasProvider) return null;
  const admitted = await admission.admit({
    tenantId: scope.tenantId,
    organizationId: scope.organizationId,
    channel: 'SMS',
    actorId: scope.actorId,
    ...africasTalkingIdentity(process.env.AFRICASTALKING_USERNAME),
  });
  if (admitted.admitted) return null;
  return Array.from({ length: recipientCount }, () => ({
    success: false as const,
    error: admitted.status,
  }));
}
