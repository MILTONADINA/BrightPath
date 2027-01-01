import { Inject, Injectable } from '@nestjs/common';
import { DomainException } from '../../common/errors/domain.exception';
import { ErrorCode } from '../../common/errors/error-codes';
import { PrismaService } from '../../prisma/prisma.service';
import {
  COMM_CAPABILITY_GRANTS,
  type CommCapabilityGrantSource,
} from '../outbox/comm-capability-grants';
import {
  COMM_EMERGENCY_ADMISSION,
  type CommEmergencyAdmissionSource,
} from '../emergency/comm-emergency-admission';
import {
  answerCommGrant,
  answerCommSchools,
  answerEmergencyAdmission,
  type AuthorityAnswer,
} from './comm-safety-capability-answer.helper';
import {
  COMM_SAFETY_CAPABILITIES,
  EMERGENCY_SAFETY_CAPABILITIES,
  PARTICIPANT_SAFETY_CAPABILITIES,
  type CommSafetyCapabilitiesResponseDto,
  type CommSafetyCapability,
} from './comm-safety-capabilities.dto';
import { COMM_PARTICIPANT_CAPABILITY } from '../comm-participant.helper';

const PARTICIPANT: ReadonlySet<CommSafetyCapability> = new Set(
  PARTICIPANT_SAFETY_CAPABILITIES,
);

/** What the moderation and participant questions need from the session. */
export interface SafetyCapabilitySession {
  support: boolean;
  secondFactorVerified: boolean;
  /** FR-024.e: the school the session acts in; never the query's. */
  actingSchoolId?: string | null;
}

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
    session: SafetyCapabilitySession = {
      support: false,
      secondFactorVerified: false,
    },
  ): Promise<CommSafetyCapabilitiesResponseDto> {
    const school = await this.checkedSchool(tenantId, organizationId);
    const answers = await Promise.all(
      COMM_SAFETY_CAPABILITIES.map(async (capability) => ({
        capability,
        answer: capability.startsWith('communication.moderation.')
          ? await this.moderationAnswer(tenantId, actorId, capability, session)
          : PARTICIPANT.has(capability)
            ? await this.participantAnswer(tenantId, actorId, session)
            : await this.answer(tenantId, actorId, school, capability),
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

  /**
   * The school the school-scoped questions may be asked at, or null when none
   * was named or the lookup failed. A school that is not the tenant's is refused,
   * unknown and other-tenant alike.
   */
  private async checkedSchool(
    tenantId: string,
    organizationId: string | undefined,
  ): Promise<string | null> {
    if (!organizationId) return null;
    let found: { id: string } | null;
    try {
      found = await this.prisma.organizations.findFirst({
        where: { id: organizationId, tenant_id: tenantId },
        select: { id: true },
      });
    } catch {
      return null;
    }
    if (!found) {
      throw new DomainException(
        ErrorCode.RESOURCE_NOT_FOUND,
        'School unavailable',
      );
    }
    return found.id;
  }

  private moderationAnswer(
    tenantId: string,
    actorId: string,
    capability: CommSafetyCapability,
    session: SafetyCapabilitySession,
  ): Promise<AuthorityAnswer> {
    if (session.support) return Promise.resolve('not_held');
    return answerCommSchools(
      this.grants,
      {
        tenantId,
        actorId,
        capability,
        ...(session.secondFactorVerified ? { secondFactorVerified: true } : {}),
      },
      this.prisma,
    );
  }

  /** FR-024.e: the question block, report and preference ask. */
  private participantAnswer(
    tenantId: string,
    actorId: string,
    session: SafetyCapabilitySession,
  ): Promise<AuthorityAnswer> {
    if (session.support) return Promise.resolve('not_held');
    if (!session.actingSchoolId) return Promise.resolve('undetermined');
    return answerCommGrant(this.grants, {
      tenantId,
      organizationId: session.actingSchoolId,
      actorId,
      capability: COMM_PARTICIPANT_CAPABILITY,
    });
  }

  private async answer(
    tenantId: string,
    actorId: string,
    school: string | null,
    capability: CommSafetyCapability,
  ): Promise<AuthorityAnswer> {
    const request = { tenantId, actorId, capability };
    // A school-scoped question with no school to ask at has no answer.
    if (school === null) return 'undetermined';
    // The operation's own order: release admission, then the grant.
    const operation = EMERGENCY_SAFETY_CAPABILITIES.find(
      (emergency) => emergency === capability,
    );
    if (operation) {
      const admitted = await answerEmergencyAdmission(this.admission, {
        tenantId,
        organizationId: school,
        operation,
      });
      if (admitted !== 'held') return admitted;
    }
    return answerCommGrant(this.grants, {
      ...request,
      organizationId: school,
    });
  }
}
