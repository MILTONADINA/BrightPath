import { ForbiddenException, Injectable } from '@nestjs/common';
import { CommunicationSettingsService } from './communication-settings.service';
import {
  CommPolicyFlags,
  evaluateBroadcastPolicy,
  evaluateParentMessagePolicy,
} from './communication-policy';

/**
 * Enforcement layer for the tenant Communications-Policy toggles. Reads the
 * aggregated settings and applies the pure decisions in communication-policy.ts,
 * throwing ForbiddenException on a denied action. Injected by the extended-
 * messaging handlers so the flags the admin sets are actually honored.
 */
@Injectable()
export class CommunicationPolicyService {
  constructor(private readonly settings: CommunicationSettingsService) {}

  private async flags(tenantId: string): Promise<CommPolicyFlags> {
    const s = await this.settings.getSettings(tenantId);
    return {
      parents_can_message_teachers: !!s.parents_can_message_teachers,
      parents_can_message_principal: !!s.parents_can_message_principal,
      teachers_can_message_parents: !!s.teachers_can_message_parents,
      require_mass_message_approval: !!s.require_mass_message_approval,
      allow_cross_department: !!s.allow_cross_department,
      principal_can_broadcast: !!s.principal_can_broadcast,
      hod_can_broadcast_department: !!s.hod_can_broadcast_department,
    };
  }

  /** Throw Forbidden when the sender's role/audience is disallowed by policy. */
  async assertCanBroadcast(
    tenantId: string,
    senderRoles: string[],
    recipientType: string,
  ): Promise<void> {
    const decision = evaluateBroadcastPolicy(
      await this.flags(tenantId),
      senderRoles,
      recipientType,
    );
    if (decision.decision === 'deny') {
      throw new ForbiddenException(decision.reason);
    }
  }

  /** Throw Forbidden when parent→school messaging is disabled by policy. */
  async assertParentCanMessage(tenantId: string): Promise<void> {
    const result = evaluateParentMessagePolicy(await this.flags(tenantId));
    if (!result.allowed) {
      throw new ForbiddenException(result.reason);
    }
  }
}
