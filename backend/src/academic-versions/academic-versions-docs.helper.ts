import { applyDecorators } from '@nestjs/common';
import { ApiOkResponse } from '@nestjs/swagger';
import {
  RecordBoundaryCalendarPageDto,
  RecordBoundaryCalendarValidationDto,
  RecordBoundaryCohortPageDto,
  RecordBoundaryResourcePageDto,
} from './dto/academic-version-page-response.dto';

/**
 * Typed 200 responses of the calendar, cohort and resource reads
 * (INV-CONTRACT-023), kept here so those controllers stay under their
 * 150-line cap. Descriptions are unchanged.
 */
export function ApiCalendarPageOk() {
  return applyDecorators(
    ApiOkResponse({
      type: RecordBoundaryCalendarPageDto,
      description: 'Page of calendar versions with their terms',
    }),
  );
}

export function ApiCalendarValidationOk() {
  return applyDecorators(
    ApiOkResponse({
      type: RecordBoundaryCalendarValidationDto,
      description: 'Every current validation error; empty when publishable',
    }),
  );
}

export function ApiCohortPageOk() {
  return applyDecorators(
    ApiOkResponse({
      type: RecordBoundaryCohortPageDto,
      description: 'Cursor page of published cohort versions',
    }),
  );
}

export function ApiResourcePageOk() {
  return applyDecorators(
    ApiOkResponse({
      type: RecordBoundaryResourcePageDto,
      description: 'Cursor page of published resource versions',
    }),
  );
}
