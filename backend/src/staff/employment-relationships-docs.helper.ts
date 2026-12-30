import { applyDecorators } from '@nestjs/common';
import {
  ApiForbiddenResponse,
  ApiNotFoundResponse,
  ApiOperation,
  ApiResponse,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import {
  EmploymentCreateResultView,
  EmploymentDetailView,
  EmploymentExitTransitionView,
  EmploymentLinkageRecordView,
  EmploymentPartitionReadView,
  EmploymentProjectionPageView,
  EmploymentVersionView,
} from './dto/employment-relationships-response.dto';

/**
 * OpenAPI operation and responses of each feature-17 employment route
 * (INV-CONTRACT-023), kept here so both employment controllers stay under
 * their line cap. Summaries and descriptions are unchanged; each success
 * response names the DTO its service returns.
 */
/** The refusals every boundary route documents (class level). */
export function ApiEmploymentRefusals() {
  return applyDecorators(
    ApiUnauthorizedResponse({ description: 'Unauthorized' }),
    ApiForbiddenResponse({ description: 'Capability missing' }),
    ApiNotFoundResponse({
      description: 'Unknown, out-of-scope or disabled operation',
    }),
  );
}

export function ApiEmploymentCreated() {
  return applyDecorators(
    ApiOperation({
      summary: 'Create an employment relationship (grants no access)',
    }),
    ApiResponse({
      status: 201,
      type: EmploymentCreateResultView,
      description: 'Created; access_granted is always false',
    }),
    ApiResponse({
      status: 409,
      description: 'Overlapping active employment or intent reuse',
    }),
    ApiResponse({ status: 422, description: 'Missing contract proof' }),
  );
}

export function ApiEmploymentVersionCreated() {
  return applyDecorators(
    ApiOperation({
      summary: 'Append an effective-dated terms version (compare-and-set)',
    }),
    ApiResponse({
      status: 201,
      type: EmploymentVersionView,
      description: 'Version appended',
    }),
    ApiResponse({ status: 409, description: 'Version conflict or overlap' }),
  );
}

export function ApiEmploymentPageOk() {
  return applyDecorators(
    ApiOperation({
      summary: 'List employments (minimized projection, keyset page <= 100)',
    }),
    ApiResponse({
      status: 200,
      type: EmploymentProjectionPageView,
      description: 'One page of employments',
    }),
  );
}

export function ApiEmploymentOk() {
  return applyDecorators(
    ApiOperation({
      summary: 'Read one employment (assignment projection only)',
    }),
    ApiResponse({
      status: 200,
      type: EmploymentDetailView,
      description: 'Minimized employment projection',
    }),
  );
}

export function ApiPartitionReadOk() {
  return applyDecorators(
    ApiOperation({
      summary: 'Read one purpose partition of a staff member (audited)',
    }),
    ApiResponse({
      status: 200,
      type: EmploymentPartitionReadView,
      description: 'Rows of that partition only',
    }),
  );
}

export function ApiExitScheduleCreated() {
  return applyDecorators(
    ApiOperation({
      summary: 'Schedule an exit at an effective instant (fences nothing now)',
    }),
    ApiResponse({
      status: 201,
      type: EmploymentExitTransitionView,
      description: 'Exit scheduled',
    }),
    ApiResponse({
      status: 409,
      description: 'Exit already scheduled or intent reuse',
    }),
  );
}

export function ApiExitCancelOk() {
  return applyDecorators(
    ApiOperation({ summary: 'Cancel a scheduled exit before its boundary' }),
    ApiResponse({
      status: 200,
      type: EmploymentExitTransitionView,
      description: 'Exit cancelled',
    }),
    ApiResponse({ status: 409, description: 'No cancellable exit' }),
  );
}

export function ApiLinkageCreated() {
  return applyDecorators(
    ApiOperation({
      summary: 'Record a verified person/account/employment link with proof',
    }),
    ApiResponse({
      status: 201,
      type: EmploymentLinkageRecordView,
      description: 'Link recorded',
    }),
    ApiResponse({
      status: 422,
      description: 'Proof or distinct verifier missing',
    }),
  );
}
