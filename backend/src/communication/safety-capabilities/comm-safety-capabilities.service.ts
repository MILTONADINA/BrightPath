import { Inject, Injectable } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import {
  COMM_CAPABILITY_GRANTS,
  type CommCapabilityGrantSource,
} from '../outbox/comm-capability-grants';
import {
  COMM_EMERGENCY_ADMISSION,
  type CommEmergencyAdmissionSource,
} from '../emergency/comm-emergency-admission';
import { answerCommGrant } from './comm-safety-capability-answer.helper';
import {
  COMM_SAFETY_CAPABILITIES,
  TENANT_WIDE_SAFETY_CAPABILITIES,
  type CommSafetyCapabilitiesResponseDto,
  type CommSafetyCapability,
} from './comm-safety-capabilities.dto';

const TENANT_WIDE: ReadonlySet<CommSafetyCapability> = new Set(
  TENANT_WIDE_SAFETY_CAPABILITIES,
);

/**
 * features/feature-09 FR-027. What the server would currently grant the caller,
 * asked of the same grant source the operations ask, at the same scope. It reads
 * authority only and confers none: each operation still decides for itself.
 */
@Injectable()
export class CommSafetyCapabilitiesService {
  constructor(
    private readonly prisma: PrismaService,
    @Inject(COMM_CAPABILITY_GRANTS)
    private readonly grants: CommCapabilityGrantSource,
    @Inject(COMM_EMERGENCY_ADMISSION)
    private readonly admission: CommEmergencyAdmissionSource,
  ) {}

  async read(
    tenantId: string,
    actorId: string,
    organizationId?: string,
  ): Promise<CommSafetyCapabilitiesResponseDto> {
    const answers = await Promise.all(
      COMM_SAFETY_CAPABILITIES.map(async (capability) => ({
        capability,
        answer: await answerCommGrant(this.grants, {
          tenantId,
          organizationId: TENANT_WIDE.has(capability)
            ? null
            : (organizationId ?? null),
          actorId,
          capability,
        }),
      })),
    );
    return {
      capabilities: answers
        .filter(({ answer }) => answer === 'held')
        .map(({ capability }) => capability),
      undetermined: answers
        .filter(({ answer }) => answer === 'undetermined')
        .map(({ capability }) => capability),
    };
  }
}
