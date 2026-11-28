import { applyDecorators } from '@nestjs/common';
import { ApiResponse } from '@nestjs/swagger';
import {
  UniversityResearchDraftCapabilityView,
  UniversityResearchDraftView,
} from './dto/university-research-data-response.dto';

/**
 * OpenAPI success responses of the research draft routes
 * (INV-CONTRACT-023), kept here so the controller stays under its line cap.
 */
export function ApiResearchDraftCreated() {
  return applyDecorators(
    ApiResponse({
      status: 201,
      type: UniversityResearchDraftView,
      description: 'Draft revision registered',
    }),
  );
}

export function ApiResearchDraftScanCreated() {
  return applyDecorators(
    ApiResponse({
      status: 201,
      type: UniversityResearchDraftView,
      description: 'Scan outcome recorded',
    }),
  );
}

export function ApiResearchDraftCapabilityOk() {
  return applyDecorators(
    ApiResponse({
      status: 200,
      type: UniversityResearchDraftCapabilityView,
      description: 'Capability issued',
    }),
  );
}
