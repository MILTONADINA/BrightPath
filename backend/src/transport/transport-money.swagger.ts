import { applyDecorators } from '@nestjs/common';
import {
  ApiCreatedResponse,
  ApiForbiddenResponse,
  ApiOkResponse,
  ApiOperation,
} from '@nestjs/swagger';
import {
  TransportFuelLogResponseDto,
  TransportStatsResponseDto,
} from './dto/transport-money-response.dto';
import { TransportErrorResponseDto } from './dto/transport-error-response.dto';
import {
  TRANSPORT_TENANT_REQUIRED,
  TransportConflictResponse,
} from './transport-conflict-response.swagger';
import {
  TransportNotFoundResponse,
  TransportValidationResponse,
} from './transport-client-error-response.swagger';

const FUEL_ROLE_REFUSAL = `The caller lacks a role allowed to read or record transport fuel logs; ${TRANSPORT_TENANT_REQUIRED}`;

export function TransportFuelListResponse(): MethodDecorator {
  return applyDecorators(
    ApiOperation({ summary: 'List fuel logs (most recent first)' }),
    ApiOkResponse({ type: TransportFuelLogResponseDto, isArray: true }),
    TransportValidationResponse(),
    ApiForbiddenResponse({
      type: TransportErrorResponseDto,
      description: FUEL_ROLE_REFUSAL,
    }),
  );
}

export function TransportFuelCreateResponse(): MethodDecorator {
  return applyDecorators(
    ApiOperation({ summary: 'Record a fuel log' }),
    ApiCreatedResponse({ type: TransportFuelLogResponseDto }),
    TransportValidationResponse(),
    ApiForbiddenResponse({
      type: TransportErrorResponseDto,
      description: FUEL_ROLE_REFUSAL,
    }),
    TransportNotFoundResponse('Vehicle'),
    TransportConflictResponse('referenceChanged'),
  );
}

export function TransportStatsResponse(): MethodDecorator {
  return applyDecorators(
    ApiOperation({ summary: 'Get transport statistics' }),
    ApiOkResponse({ type: TransportStatsResponseDto }),
  );
}
