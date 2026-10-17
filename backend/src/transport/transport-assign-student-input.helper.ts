import { BadRequestException } from '@nestjs/common';
import { AssignStudentDto } from './dto/transport.dto';
import type { AssignLearnerInput } from './transport.helper';

/**
 * Narrows the optional AssignStudentDto fields explicitly. The DTO already
 * requires them (ValidateIf) for each branch; this re-checks so a caller that
 * bypasses the pipe gets a 400, never an undefined forwarded as a string.
 */
export type AssignStudentInput =
  | { kind: 'trip'; input: AssignLearnerInput }
  | {
      kind: 'route';
      input: {
        studentId: string;
        routeId: string;
        stopId?: string;
        tenantId: string;
      };
    };

export function narrowAssignStudent(
  data: AssignStudentDto,
  tenantId: string,
): AssignStudentInput {
  const { tripId, consentRef, intentId, routeId } = data;
  if (tripId !== undefined) {
    if (consentRef === undefined || intentId === undefined) {
      throw new BadRequestException('consentRef and intentId are required');
    }
    return {
      kind: 'trip',
      input: {
        tenantId,
        tripId,
        studentId: data.studentId,
        consentRef,
        intentId,
      },
    };
  }
  if (routeId === undefined) {
    throw new BadRequestException('routeId is required');
  }
  return {
    kind: 'route',
    input: { ...data, routeId, tenantId },
  };
}
