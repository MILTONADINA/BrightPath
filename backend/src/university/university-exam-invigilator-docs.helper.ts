import { applyDecorators } from '@nestjs/common';
import { ApiResponse } from '@nestjs/swagger';
import {
  UniversityExamInvigilatorAcknowledgmentView,
  UniversityExamInvigilatorPolicyView,
  UniversityExamInvigilatorTransitionView,
} from './dto/university-exam-integrity-response.dto';

/**
 * OpenAPI responses of the invigilator lifecycle routes (FR-011), kept out of
 * the controller so it stays within its size cap. Each 2xx names the row its
 * service returns (INV-CONTRACT-023).
 */
export function ApiInvigilatorPolicyCreated() {
  return ApiResponse({
    status: 201,
    type: UniversityExamInvigilatorPolicyView,
    description: 'Policy version recorded',
  });
}

export function ApiInvigilatorAcknowledgmentCreated() {
  return applyDecorators(
    ApiResponse({
      status: 201,
      type: UniversityExamInvigilatorAcknowledgmentView,
      description: 'Acknowledgment recorded',
    }),
    ApiResponse({ status: 409, description: 'Authority lapsed or conflict' }),
  );
}

export function ApiInvigilatorTransitionCreated() {
  return applyDecorators(
    ApiResponse({
      status: 201,
      type: UniversityExamInvigilatorTransitionView,
      description: 'Transition recorded',
    }),
    ApiResponse({
      status: 409,
      description: 'Stale base version or refused transition',
    }),
  );
}

export function ApiInvigilatorCorrectionCreated() {
  return ApiResponse({
    status: 201,
    type: UniversityExamInvigilatorTransitionView,
    description: 'Correction recorded',
  });
}
