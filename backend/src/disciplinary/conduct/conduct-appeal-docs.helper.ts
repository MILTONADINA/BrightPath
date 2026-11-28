import { applyDecorators } from '@nestjs/common';
import { ApiResponse } from '@nestjs/swagger';
import {
  ConductAppealDecisionView,
  ConductCommandReceiptView,
} from '../dto/conduct-response.dto';

/**
 * OpenAPI responses of the appeal filing and decision routes
 * (conduct-appeal.controller.ts), kept here so the controller stays within its
 * line cap. Each publishes the exact body its service returns.
 */
export function ApiConductAppealFiledCreated() {
  return applyDecorators(
    ApiResponse({
      status: 201,
      type: ConductCommandReceiptView,
      description: 'Appeal filed or replayed',
    }),
    ApiResponse({ status: 404, description: 'Hearing not found' }),
    ApiResponse({
      status: 409,
      description: 'intent reused for another request',
    }),
    ApiResponse({
      status: 422,
      description:
        'Out of window, policy missing, channel unavailable or finding not valid',
    }),
  );
}

export function ApiConductAppealDecisionCreated() {
  return applyDecorators(
    ApiResponse({
      status: 201,
      type: ConductAppealDecisionView,
      description: 'Decision recorded',
    }),
    ApiResponse({ status: 404, description: 'Appeal not found' }),
    ApiResponse({ status: 409, description: 'Appeal already decided' }),
    ApiResponse({
      status: 422,
      description: 'Reviewer conflicted, stale, or reasons missing',
    }),
  );
}
