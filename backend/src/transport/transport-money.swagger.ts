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
import {
  TransportNotFoundResponse,
  TransportValidationResponse,
} from './transport-client-error-response.swagger';

const FUEL_ROLE_REFUSAL =
  'The caller lacks a role allowed to read or record transport fuel logs';

export function TransportFuelListResponse(): MethodDecorator {
  return applyDecorators(
    ApiOperation({ summary: 'List fuel logs (most recent first)' }),
    ApiOkResponse({ type: TransportFuelLogResponseDto, isArray: true }),
    TransportValidationResponse(),
    ApiForbiddenResponse({ description: FUEL_ROLE_REFUSAL }),
    TransportNotFoundResponse('Caller tenant'),
  );
}

export function TransportFuelCreateResponse(): MethodDecorator {
  return applyDecorators(
    ApiOperation({ summary: 'Record a fuel log' }),
    ApiCreatedResponse({ type: TransportFuelLogResponseDto }),
    TransportValidationResponse(),
    ApiForbiddenResponse({ description: FUEL_ROLE_REFUSAL }),
    TransportNotFoundResponse('Caller tenant or vehicle'),
  );
}

export function TransportStatsResponse(): MethodDecorator {
  return applyDecorators(
    ApiOperation({ summary: 'Get transport statistics' }),
    ApiOkResponse({ type: TransportStatsResponseDto }),
  );
}
