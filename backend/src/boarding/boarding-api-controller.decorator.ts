import { UseFilters, applyDecorators } from '@nestjs/common';
import {
  ApiTags,
  ApiBearerAuth,
  ApiUnauthorizedResponse,
  ApiForbiddenResponse,
} from '@nestjs/swagger';
import { BoardingRedactingExceptionFilter } from './boarding-redacting-exception.filter';

/**
 * Class-level metadata shared by every boarding controller: the Swagger tag and
 * auth responses, and the FR-013 redacting error filter. Kept in one place so
 * each controller stays under the 150-line cap.
 */
export function BoardingApiController() {
  return applyDecorators(
    ApiTags('Boarding'),
    ApiBearerAuth('supabase-jwt'),
    ApiUnauthorizedResponse({ description: 'Unauthorized' }),
    ApiForbiddenResponse({ description: 'Forbidden' }),
    UseFilters(BoardingRedactingExceptionFilter),
  );
}
