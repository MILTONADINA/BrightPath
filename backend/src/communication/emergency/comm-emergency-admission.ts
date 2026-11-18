import {
  Logger,
  NotFoundException,
  ServiceUnavailableException,
} from '@nestjs/common';

/**
 * features/feature-09 FR-003 (BP-COMMS-EMERGENCY-AC-001) and decision O-53-4 / O-09-1.
 * Emergency communication stays unavailable until a release profile proves authorized
 * initiation and cancellation, false/duplicate alert containment, provider/channel
 * degradation, unreachable recipients, acknowledgement/escalation, consent/override
 * policy, localization and a rehearsed manual recovery path. No profile admits it, so
 * the default source refuses every emergency operation with the registered
 * disabled-operation response before any domain read.
 *
 * OPEN (LB-07-SCHOOL-FACTS, LB-08): emergency authority holders, alternates, templates
 * and legal basis. Installing SMS or push credentials never changes this answer.
 */
export const COMM_EMERGENCY_ADMISSION = Symbol('COMM_EMERGENCY_ADMISSION');

/** Registered code and status per O-53-4 (404, retryable=false). */
export const RELEASE_OPERATION_DISABLED = 'RELEASE.OPERATION.DISABLED';
/** Registered code and status per O-53-4 (503, retryable=true). */
export const RELEASE_AUTHORITY_UNAVAILABLE = 'RELEASE.AUTHORITY.UNAVAILABLE';

export const COMM_EMERGENCY_OPERATIONS = [
  'communication.emergency.initiate',
  'communication.emergency.confirm',
  'communication.emergency.exception',
  'communication.emergency.escalate',
  'communication.emergency.acknowledge',
  'communication.emergency.cancel',
  'communication.emergency.close',
] as const;
export type CommEmergencyOperation = (typeof COMM_EMERGENCY_OPERATIONS)[number];

export interface CommEmergencyAdmissionRequest {
  tenantId: string;
  organizationId: string;
  operation: CommEmergencyOperation;
}

export interface CommEmergencyAdmissionSource {
  isAdmitted(request: CommEmergencyAdmissionRequest): Promise<boolean>;
}

/** The default: no release profile admits the emergency workflow. */
export class EmergencyWorkflowNotAdmitted implements CommEmergencyAdmissionSource {
  isAdmitted(): Promise<boolean> {
    return Promise.resolve(false);
  }
}

const logger = new Logger('CommEmergencyAdmission');

/** The byte-identical disabled-operation body; it names no incident or school. */
export function emergencyOperationDisabled(): NotFoundException {
  return new NotFoundException({
    code: RELEASE_OPERATION_DISABLED,
    message: 'This operation is not available',
    retryable: false,
  });
}

export async function requireEmergencyAdmission(
  source: CommEmergencyAdmissionSource,
  request: CommEmergencyAdmissionRequest,
): Promise<void> {
  let admitted: boolean;
  try {
    admitted = await source.isAdmitted(request);
  } catch {
    logger.warn('Emergency admission source unavailable');
    throw new ServiceUnavailableException({
      code: RELEASE_AUTHORITY_UNAVAILABLE,
      message: 'Release authority is unavailable',
      retryable: true,
    });
  }
  if (admitted !== true) {
    logger.warn(`Denied disabled operation ${request.operation}`);
    throw emergencyOperationDisabled();
  }
}
