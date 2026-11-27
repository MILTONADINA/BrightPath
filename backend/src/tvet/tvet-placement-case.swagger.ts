import type { ApiResponseNoStatusOptions } from '@nestjs/swagger';
import {
  PlacementCaseCatalogueEntryDto,
  PlacementCaseListResponseDto,
  PlacementCaseOpenDto,
  PlacementCaseResponseDto,
  PlacementCaseRouteDto,
  PlacementCaseRouteResponseDto,
} from './dto/placement-case.dto';

/** Swagger decorator arguments of TvetPlacementCaseController. */
export const CATALOGUE_OP = {
  summary:
    'The closed catalogue of placement cases: result or denial, signal, containment, recovery routes',
};
export const CATALOGUE_OK: ApiResponseNoStatusOptions = {
  type: [PlacementCaseCatalogueEntryDto],
};
export const OPEN_OP = {
  summary:
    'Record an explicit case state against a placement (capability placement.case.open; idempotent by intent_id; checks base_version). An unsafe_placement case suspends a running placement.',
};
export const OPEN_PARAM = { name: 'id', format: 'uuid' };
export const OPEN_BODY = { type: PlacementCaseOpenDto };
export const OPEN_CREATED = { type: PlacementCaseResponseDto };
export const OPEN_NOT_FOUND = { description: 'Attachment not found' };
export const OPEN_CONFLICT = {
  description:
    'WORKFLOW.VERSION.STALE, PLACEMENT.CASE.STATE_INVALID, PLACEMENT.CASE.ALREADY_OPEN or an intent reused with a different body',
};
export const LIST_OP = {
  summary:
    'Keyset page (max 100) of a placement cases (capability placement.case.read)',
};
export const LIST_PARAM = { name: 'id', format: 'uuid' };
export const LIST_OK = { type: PlacementCaseListResponseDto };
export const LIST_NOT_FOUND = { description: 'Attachment not found' };
export const READ_OP = {
  summary:
    'One placement case with its route history (capability placement.case.read)',
};
export const READ_PARAM = { name: 'caseId', format: 'uuid' };
export const READ_OK = { type: PlacementCaseResponseDto };
export const READ_NOT_FOUND = { description: 'Placement case not found' };
export const ROUTE_OP = {
  summary:
    'Append the human-chosen recovery route of a case (capability placement.case.route; idempotent by intent_id; checks base_case_version). No route completes a placement.',
};
export const ROUTE_PARAM = { name: 'caseId', format: 'uuid' };
export const ROUTE_BODY = { type: PlacementCaseRouteDto };
export const ROUTE_CREATED = { type: PlacementCaseRouteResponseDto };
export const ROUTE_NOT_FOUND = { description: 'Placement case not found' };
export const ROUTE_CONFLICT = {
  description:
    'WORKFLOW.VERSION.STALE, PLACEMENT.CASE.NOT_OPEN or an intent reused with a different body',
};
