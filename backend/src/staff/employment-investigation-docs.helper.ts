import { applyDecorators } from '@nestjs/common';
import { ApiResponse } from '@nestjs/swagger';
import {
  EmploymentEvidenceItemView,
  EmploymentInvestigationView,
} from './dto/employment-case-response.dto';

/**
 * Success responses of the investigation routes (INV-CONTRACT-023), kept here
 * so EmploymentInvestigationController stays under its line cap.
 */
export function ApiInvestigationCreated() {
  return applyDecorators(
    ApiResponse({
      status: 201,
      type: EmploymentInvestigationView,
      description: 'Created',
    }),
  );
}

export function ApiEvidenceItemCreated() {
  return applyDecorators(
    ApiResponse({
      status: 201,
      type: EmploymentEvidenceItemView,
      description: 'Created',
    }),
  );
}
