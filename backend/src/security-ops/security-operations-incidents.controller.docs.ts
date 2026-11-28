import { applyDecorators } from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiConflictResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
  ApiUnprocessableEntityResponse,
} from '@nestjs/swagger';
import {
  PrivacyIncidentGrantIssuedDto as GrantIssued,
  PrivacyIncidentPageDto,
  PrivacyIncidentReportReceiptDto as ReportReceipt,
  PrivacyIncidentViewDto as IncidentView,
} from './dto/security-operations-incidents-response.dto';
import { ApiIncidentMutationCreated } from './security-operations-incidents-api.helper';

/**
 * Swagger-only decorators of `SecurityOperationsIncidentsController`, composed
 * per route. `applyDecorators` applies its list first to last, while stacked
 * decorators apply bottom-up, so each list is the former stack reversed: the
 * Swagger metadata (and so the OpenAPI document) is built in the same order.
 * Routes, guards, roles and incident operations stay on the controller.
 */
export const IncidentsControllerDocs = () =>
  applyDecorators(
    ApiConflictResponse({
      description: 'Stale baseVersion or reused Idempotency-Key',
    }),
    ApiNotFoundResponse({
      description: 'Disabled operation or incident not visible',
    }),
    ApiBearerAuth('supabase-jwt'),
    ApiTags('Platform Privacy Incidents'),
  );

export const ApiListOk = () =>
  applyDecorators(
    ApiOkResponse({ type: PrivacyIncidentPageDto }),
    ApiOperation({
      summary: 'Incidents with a live view grant (keyset, max 100)',
    }),
  );

export const ApiGetOk = () =>
  applyDecorators(
    ApiOkResponse({ type: IncidentView }),
    ApiOperation({ summary: 'Lifecycle view without school content' }),
  );

export const ApiReportCreated = () =>
  applyDecorators(
    ApiOperation({ summary: 'Report a suspected incident (REPORTED)' }),
    ApiIncidentMutationCreated(ReportReceipt),
  );

export const ApiTransitionCreated = () =>
  applyDecorators(
    ApiUnprocessableEntityResponse({ description: 'Transition not allowed' }),
    ApiOperation({ summary: 'Advance one lifecycle state; skips are refused' }),
    ApiIncidentMutationCreated(IncidentView),
  );

export const ApiSetItemCreated = () =>
  applyDecorators(
    ApiOperation({ summary: 'Set one independently tracked item' }),
    ApiIncidentMutationCreated(IncidentView),
  );

export const ApiDecideCreated = () =>
  applyDecorators(
    ApiOperation({ summary: "Record the competent authority's decision" }),
    ApiIncidentMutationCreated(IncidentView),
  );

export const ApiGrantCreated = () =>
  applyDecorators(
    ApiOperation({
      summary: 'Issue a time-bounded, purpose-bound handler grant',
    }),
    ApiIncidentMutationCreated(GrantIssued),
  );
