import { applyDecorators } from '@nestjs/common';
import { ApiResponse } from '@nestjs/swagger';
import {
  TvetCompetencyAccommodationView,
  TvetCompetencyAttemptView,
  TvetCompetencyComponentOutcomeView,
} from './dto/tvet-competency-response.dto';

/**
 * Success responses of the attempt, outcome and accommodation routes
 * (INV-CONTRACT-023), kept here so tvet-competency-attempts.controller.ts
 * stays within the controller size cap.
 */
export function ApiTvetAttemptCreated() {
  return applyDecorators(
    ApiResponse({
      status: 201,
      type: TvetCompetencyAttemptView,
      description:
        'The attempt (replay returns the same attempt with its outcomes)',
    }),
  );
}

export function ApiTvetOutcomeCreated() {
  return applyDecorators(
    ApiResponse({
      status: 201,
      type: TvetCompetencyComponentOutcomeView,
      description: 'The immutable component outcome',
    }),
  );
}

export function ApiTvetAccommodationCreated() {
  return applyDecorators(
    ApiResponse({
      status: 201,
      type: TvetCompetencyAccommodationView,
      description: 'The approval record (append-only)',
    }),
  );
}
