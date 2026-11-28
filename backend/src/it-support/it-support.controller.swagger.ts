import type {
  ApiHeaderOptions,
  ApiOperationOptions,
  ApiResponseNoStatusOptions,
} from '@nestjs/swagger';
import {
  IctSupportCapabilitiesDto,
  IctSupportStatsDto,
  IctSupportTicketDto,
  IctSupportTicketMutationDto,
  IctSupportTicketPageDto,
} from './dto/ict-ticket-response.dto';

/** Swagger decorator arguments of ItSupportController. */
export const IDEMPOTENCY_HEADER: ApiHeaderOptions = {
  name: 'Idempotency-Key',
  required: true,
} as const;
export const CLASS_UNAUTHORIZED: ApiResponseNoStatusOptions = {
  description: 'No session',
};
export const CLASS_FORBIDDEN: ApiResponseNoStatusOptions = {
  description: 'ICT.CAPABILITY.DENIED (no resource detail)',
};
export const CLASS_UNAVAILABLE: ApiResponseNoStatusOptions = {
  description:
    'RELEASE_AUTHORITY_UNAVAILABLE: row not admitted by the release profile',
};
export const GET_CAPABILITIES_OPERATION: ApiOperationOptions = {
  summary: 'ICT capabilities of the caller (presentation only)',
};
export const GET_CAPABILITIES_OK: ApiResponseNoStatusOptions = {
  type: IctSupportCapabilitiesDto,
};
export const GET_STATS_OPERATION: ApiOperationOptions = {
  summary: 'ICT dashboard counts over the full scoped set (counts only)',
};
export const GET_STATS_OK: ApiResponseNoStatusOptions = {
  type: IctSupportStatsDto,
};
export const LIST_TICKETS_OPERATION: ApiOperationOptions = {
  summary: 'List requester-own or ICT-scoped tickets (keyset, max 100)',
};
export const LIST_TICKETS_OK: ApiResponseNoStatusOptions = {
  type: IctSupportTicketPageDto,
};
export const LIST_TICKETS_BAD_REQUEST: ApiResponseNoStatusOptions = {
  description: 'Invalid query or cursor',
};
export const LIST_TICKETS_NOT_FOUND: ApiResponseNoStatusOptions = {
  description: 'ICT.RESOURCE.NOT_FOUND: cursor outside scope',
};
export const GET_TICKET_OPERATION: ApiOperationOptions = {
  summary: 'One minimized ticket',
};
export const GET_TICKET_OK: ApiResponseNoStatusOptions = {
  type: IctSupportTicketDto,
};
export const GET_TICKET_NOT_FOUND: ApiResponseNoStatusOptions = {
  description: 'ICT.RESOURCE.NOT_FOUND (uniform for unknown or out-of-scope)',
};
export const CREATE_TICKET_OPERATION: ApiOperationOptions = {
  summary: 'Raise a ticket (requester and school are server-derived)',
};
export const CREATE_TICKET_CREATED: ApiResponseNoStatusOptions = {
  type: IctSupportTicketMutationDto,
  description: 'notices may carry ICT.CONTENT.REDACTED',
};
export const CREATE_TICKET_BAD_REQUEST: ApiResponseNoStatusOptions = {
  description: 'Validation failed (closed vocabularies, bounds)',
};
export const CREATE_TICKET_CONFLICT: ApiResponseNoStatusOptions = {
  description: 'IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST',
};
export const ASSIGN_TICKET_OPERATION: ApiOperationOptions = {
  summary:
    'Assign a ticket to a technician holding an ICT grant for its school',
};
export const MUTATION_CREATED: ApiResponseNoStatusOptions = {
  type: IctSupportTicketMutationDto,
};
export const TICKET_NOT_FOUND: ApiResponseNoStatusOptions = {
  description: 'ICT.RESOURCE.NOT_FOUND (uniform)',
};
export const ASSIGN_TICKET_CONFLICT: ApiResponseNoStatusOptions = {
  description: 'ICT.VERSION.CONFLICT, ICT.ASSIGNMENT.CONFLICT or intent reuse',
};
export const CHANGE_TICKET_STATUS_OPERATION: ApiOperationOptions = {
  summary:
    'Change ticket status (compare-and-set); closure records an evidence class',
};
export const CHANGE_TICKET_STATUS_OK: ApiResponseNoStatusOptions = {
  type: IctSupportTicketMutationDto,
};
export const CHANGE_TICKET_STATUS_CONFLICT: ApiResponseNoStatusOptions = {
  description: 'ICT.VERSION.CONFLICT or intent reuse',
};
