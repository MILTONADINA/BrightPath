import { TransportErrorResponseDto } from './dto/transport-error-response.dto';
import { applyDecorators } from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiNotFoundResponse,
  ApiParam,
} from '@nestjs/swagger';

/** 400 from DTO or UUID-pipe validation, which every handler with a body or an id runs. */
export const TransportValidationResponse = (): MethodDecorator =>
  ApiBadRequestResponse({
    type: TransportErrorResponseDto,
    description: 'Request validation failed (malformed id or body)',
  });

/**
 * 404 for what the handler reads inside the caller's authorized scope. A row
 * outside the caller's tenant or school is reported as absent, not forbidden.
 */
export const TransportNotFoundResponse = (what: string): MethodDecorator =>
  ApiNotFoundResponse({
    type: TransportErrorResponseDto,
    description: `${what} not found in the authorized scope`,
  });

/**
 * The 400 and 404 of a handler that takes an id and reads that one resource.
 * `param` also documents that path param as a uuid (the ParseUUIDPipe contract).
 */
export const TransportByIdErrors = (
  what: string,
  param?: string,
): MethodDecorator =>
  applyDecorators(
    TransportValidationResponse(),
    TransportNotFoundResponse(what),
    ...(param
      ? [ApiParam({ name: param, type: 'string', format: 'uuid' })]
      : []),
  );
