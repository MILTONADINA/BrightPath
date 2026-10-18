import { applyDecorators } from '@nestjs/common';
import { ApiBadRequestResponse, ApiNotFoundResponse } from '@nestjs/swagger';

/** 400 from DTO or UUID-pipe validation, which every handler with a body or an id runs. */
export const TransportValidationResponse = (): MethodDecorator =>
  ApiBadRequestResponse({
    description: 'Request validation failed (malformed id or body)',
  });

/**
 * 404 for what the handler reads inside the caller's authorized scope. A row
 * outside the caller's tenant or school is reported as absent, not forbidden.
 */
export const TransportNotFoundResponse = (what: string): MethodDecorator =>
  ApiNotFoundResponse({
    description: `${what} not found in the authorized scope`,
  });

/** The 400 and 404 of a handler that takes an id and reads that one resource. */
export const TransportByIdErrors = (what: string): MethodDecorator =>
  applyDecorators(
    TransportValidationResponse(),
    TransportNotFoundResponse(what),
  );
