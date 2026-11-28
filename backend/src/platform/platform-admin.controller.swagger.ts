import type {
  ApiOperationOptions,
  ApiResponseNoStatusOptions,
} from '@nestjs/swagger';
import { PlatformTransferRequestPageResponseDto } from './dto/transfer-request-response.dto';

/** Swagger decorator arguments of PlatformAdminController. */
export const CLASS_UNAUTHORIZED: ApiResponseNoStatusOptions = {
  description: 'Unauthorized',
};
export const CLASS_FORBIDDEN: ApiResponseNoStatusOptions = {
  description: 'Forbidden',
};
export const GET_SUPPORT_TICKETS_OPERATION: ApiOperationOptions = {
  summary: 'List support tickets',
};
export const UPDATE_SUPPORT_TICKET_OPERATION: ApiOperationOptions = {
  summary: 'Update a support ticket',
};
export const GET_AUDIT_LOGS_OPERATION: ApiOperationOptions = {
  summary: 'Get platform audit logs',
};
export const GET_SECURITY_AUDIT_LOGS_OPERATION: ApiOperationOptions = {
  summary: 'Get security audit logs',
};
export const GET_SCHEDULED_JOBS_OPERATION: ApiOperationOptions = {
  summary: 'List scheduled jobs',
};
export const UPDATE_SCHEDULED_JOB_OPERATION: ApiOperationOptions = {
  summary: 'Update a scheduled job',
};
export const GET_TRANSFER_REQUESTS_OPERATION: ApiOperationOptions = {
  summary: 'List principal transfer requests',
};
export const GET_TRANSFER_REQUESTS_OK: ApiResponseNoStatusOptions = {
  type: PlatformTransferRequestPageResponseDto,
};
export const REVIEW_TRANSFER_REQUEST_OPERATION: ApiOperationOptions = {
  summary: 'Review a transfer request',
};
