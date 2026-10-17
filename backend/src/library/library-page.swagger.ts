import { LibraryBorrowingResponseDto } from './dto/library-money-response.dto';
import { applyDecorators, type Type } from '@nestjs/common';
import {
  ApiExtraModels,
  ApiOkResponse,
  ApiQuery,
  getSchemaPath,
} from '@nestjs/swagger';

export function LibraryPageResponse(type: Type<unknown>): MethodDecorator {
  return applyDecorators(
    ApiExtraModels(type),
    ApiOkResponse({
      schema: {
        type: 'object',
        required: ['data', 'meta'],
        properties: {
          data: {
            type: 'array',
            maxItems: 100,
            items: { $ref: getSchemaPath(type) },
          },
          meta: {
            type: 'object',
            required: ['page', 'limit', 'hasMore'],
            properties: {
              page: { type: 'integer', minimum: 1 },
              limit: { type: 'integer', minimum: 1, maximum: 100 },
              hasMore: { type: 'boolean' },
            },
          },
        },
      },
    }),
  );
}

export function LibraryBorrowingPageResponse(): MethodDecorator {
  return applyDecorators(
    LibraryPageResponse(LibraryBorrowingResponseDto),
    ApiQuery({ name: 'borrowerId', required: false, format: 'uuid' }),
    ApiQuery({ name: 'bookId', required: false, format: 'uuid' }),
  );
}
