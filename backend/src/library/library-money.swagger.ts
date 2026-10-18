import { applyDecorators } from '@nestjs/common';
import {
  ApiCreatedResponse,
  ApiOkResponse,
  ApiOperation,
} from '@nestjs/swagger';
import {
  LibraryFineResponseDto,
  LibraryReturnResponseDto,
  LibraryStatsResponseDto,
} from './dto/library-money-response.dto';

export function LibraryReturnResponse(): MethodDecorator {
  return applyDecorators(
    ApiOperation({ summary: 'Return a borrowed book' }),
    ApiCreatedResponse({ type: LibraryReturnResponseDto }),
  );
}

export function LibraryFineListResponse(): MethodDecorator {
  return applyDecorators(
    ApiOperation({ summary: 'List library fines with optional filters' }),
    ApiOkResponse({ type: LibraryFineResponseDto, isArray: true }),
  );
}

export function LibraryFinePaidResponse(): MethodDecorator {
  return applyDecorators(
    ApiOperation({ summary: 'Mark a fine as paid' }),
    ApiCreatedResponse({ type: LibraryFineResponseDto }),
  );
}

export function LibraryFineWaivedResponse(): MethodDecorator {
  return applyDecorators(
    ApiOperation({ summary: 'Waive a fine' }),
    ApiCreatedResponse({ type: LibraryFineResponseDto }),
  );
}

export function LibraryStatsResponse(): MethodDecorator {
  return applyDecorators(
    ApiOperation({ summary: 'Get library statistics' }),
    ApiOkResponse({ type: LibraryStatsResponseDto }),
  );
}
