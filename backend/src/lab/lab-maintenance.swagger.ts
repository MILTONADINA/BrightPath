import { applyDecorators } from '@nestjs/common';
import {
  ApiCreatedResponse,
  ApiOkResponse,
  ApiOperation,
} from '@nestjs/swagger';
import {
  LabMaintenanceCreatedResponseDto,
  LabMaintenancePageResponseDto,
  LabMaintenanceResponseDto,
} from './dto/lab-maintenance-response.dto';

export function LabMaintenanceCreateResponse(): MethodDecorator {
  return applyDecorators(
    ApiOperation({ summary: 'Create a maintenance record' }),
    ApiCreatedResponse({ type: LabMaintenanceCreatedResponseDto }),
  );
}

export function LabMaintenanceListResponse(): MethodDecorator {
  return applyDecorators(
    ApiOperation({ summary: 'List maintenance records' }),
    ApiOkResponse({ type: LabMaintenancePageResponseDto }),
  );
}

export function LabMaintenanceCompleteResponse(): MethodDecorator {
  return applyDecorators(
    ApiOperation({ summary: 'Complete a maintenance record' }),
    ApiCreatedResponse({ type: LabMaintenanceResponseDto }),
  );
}
