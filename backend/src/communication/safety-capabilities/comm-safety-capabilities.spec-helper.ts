/**
 * features/feature-09 FR-027 fixtures. The grant and admission fakes answer for
 * the exact tuple asked, so a dropped or wrong tenant, school, actor or
 * capability changes the answer instead of passing unnoticed.
 */
import { DomainException } from '../../common/errors/domain.exception';
import { ErrorCode } from '../../common/errors/error-codes';
import type { CommunicationCapability } from '../../common/capabilities/communication.capabilities';
import type {
  CommEmergencyAdmissionRequest,
  CommEmergencyAdmissionSource,
} from '../emergency/comm-emergency-admission';
import type {
  CommCapabilityGrantSource,
  CommCapabilityRequest,
} from '../outbox/comm-capability-grants';

export const TENANT = '11111111-1111-4111-8111-111111111111';
export const OTHER_TENANT = '99999999-9999-4999-8999-999999999999';
export const SCHOOL = '22222222-2222-4222-8222-222222222222';
export const SECOND_SCHOOL = '33333333-3333-4333-8333-333333333333';
export const FOREIGN_SCHOOL = '44444444-4444-4444-8444-444444444444';
export const UNKNOWN_SCHOOL = '55555555-5555-4555-8555-555555555555';
export const ACTOR = '66666666-6666-4666-8666-666666666666';
export const OTHER_ACTOR = '77777777-7777-4777-8777-777777777777';

export const SCHOOL_ROWS = [
  { id: SCHOOL, tenant_id: TENANT },
  { id: SECOND_SCHOOL, tenant_id: TENANT },
  { id: FOREIGN_SCHOOL, tenant_id: OTHER_TENANT },
];

export function grantKey(request: CommCapabilityRequest): string {
  return [
    request.tenantId,
    request.organizationId ?? 'tenant-wide',
    request.actorId,
    request.capability,
  ].join('|');
}

export class FakeGrants implements CommCapabilityGrantSource {
  readonly held = new Set<string>();
  /** Capability ids whose source call fails. */
  readonly broken = new Set<string>();
  readonly asked: CommCapabilityRequest[] = [];

  /** Capability ids refused until the session has proven its second factor. */
  readonly stepUp = new Set<string>();

  /** The any-school question moderation operations ask (FR-024.b). */
  schoolsGranted(
    request: Omit<CommCapabilityRequest, 'organizationId'> & {
      secondFactorVerified?: boolean;
    },
  ): Promise<string[]> {
    this.asked.push(request as CommCapabilityRequest);
    if (this.broken.has(request.capability)) {
      return Promise.reject(new Error('grant source unavailable'));
    }
    const schools = [SCHOOL, SECOND_SCHOOL].filter((organizationId) =>
      this.held.has(grantKey({ ...request, organizationId })),
    );
    if (
      schools.length > 0 &&
      this.stepUp.has(request.capability) &&
      request.secondFactorVerified !== true
    ) {
      return Promise.reject(
        new DomainException(ErrorCode.SECURITY_STEP_UP_REQUIRED, 'step up'),
      );
    }
    return Promise.resolve(schools);
  }

  grant(
    capability: CommunicationCapability,
    organizationId: string | null,
    over: Partial<CommCapabilityRequest> = {},
  ): void {
    this.held.add(
      grantKey({
        tenantId: TENANT,
        organizationId,
        actorId: ACTOR,
        capability,
        ...over,
      }),
    );
  }

  isGranted(request: CommCapabilityRequest): Promise<boolean> {
    this.asked.push(request);
    if (this.broken.has(request.capability)) {
      return Promise.reject(new Error('grant source unavailable'));
    }
    return Promise.resolve(this.held.has(grantKey(request)));
  }
}

export class FakeAdmission implements CommEmergencyAdmissionSource {
  admitted = true;
  failing = false;
  readonly asked: CommEmergencyAdmissionRequest[] = [];

  isAdmitted(request: CommEmergencyAdmissionRequest): Promise<boolean> {
    this.asked.push(request);
    if (this.failing) {
      return Promise.reject(new Error('release authority unavailable'));
    }
    return Promise.resolve(this.admitted);
  }
}

/** An organizations table that honours exactly the predicates it is given. */
export function schoolTable() {
  return {
    organizations: {
      findFirst: jest.fn((args: { where: Record<string, string> }) =>
        Promise.resolve(
          SCHOOL_ROWS.find((row) => {
            const columns = new Map(Object.entries(row));
            return Object.entries(args.where).every(
              ([key, value]) => columns.get(key) === value,
            );
          }) ?? null,
        ),
      ),
    },
  };
}
