import { applyDecorators } from '@nestjs/common';
import { ApiResponse } from '@nestjs/swagger';
import {
  AdmissionsLeadConversionView,
  AdmissionsLeadFollowUpView,
  AdmissionsLeadInboxPageView,
} from './dto/admissions-command-response.dto';

/**
 * Success responses of the staff lead routes (INV-CONTRACT-023), kept here so
 * admissions-lead.controller.ts stays within the controller size cap.
 */
export function ApiLeadInboxOk() {
  return applyDecorators(
    ApiResponse({
      status: 200,
      type: AdmissionsLeadInboxPageView,
      description: 'One page of leads',
    }),
  );
}

export function ApiLeadFollowUpCreated() {
  return applyDecorators(
    ApiResponse({
      status: 201,
      type: AdmissionsLeadFollowUpView,
      description: 'Follow-up recorded',
    }),
  );
}

export function ApiLeadConversionCreated() {
  return applyDecorators(
    ApiResponse({
      status: 201,
      type: AdmissionsLeadConversionView,
      description: 'Conversion (or the same lineage)',
    }),
  );
}
