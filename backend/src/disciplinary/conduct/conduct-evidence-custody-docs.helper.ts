import { applyDecorators } from '@nestjs/common';
import { ApiResponse } from '@nestjs/swagger';
import {
  ConductCustodyAppendView,
  ConductEvidenceDisclosureView,
} from '../dto/conduct-response.dto';

/**
 * OpenAPI responses of the custody append and protected disclosure routes
 * (conduct-evidence-custody.controller.ts), kept here so the controller stays
 * within its line cap. Each publishes the exact body its service returns.
 */
export function ApiConductCustodyAppendCreated() {
  return applyDecorators(
    ApiResponse({
      status: 201,
      type: ConductCustodyAppendView,
      description: 'Custody event appended or replayed',
    }),
    ApiResponse({ status: 404, description: 'Evidence not found' }),
    ApiResponse({
      status: 409,
      description: 'intent reused for another request or concurrent append',
    }),
    ApiResponse({ status: 422, description: 'Custody chain is broken' }),
  );
}

export function ApiConductEvidenceDisclosureOk() {
  return applyDecorators(
    ApiResponse({
      status: 200,
      type: ConductEvidenceDisclosureView,
      description: 'Disclosed at the digest',
    }),
    ApiResponse({
      status: 403,
      description: 'PURPOSE_NOT_GRANTED: no current protected_evidence grant',
    }),
    ApiResponse({
      status: 422,
      description:
        'DISCLOSURE_DENIED, CUSTODY_BROKEN, RETENTION_SEALED: quarantined, broken, mismatched or sealed',
    }),
  );
}
