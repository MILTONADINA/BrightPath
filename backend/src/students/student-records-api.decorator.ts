import { applyDecorators, type Type } from '@nestjs/common';
import { ApiResponse } from '@nestjs/swagger';
import { ApiStudentScopeResponses } from '../common/decorators/api-student-scope-responses.decorator';

/**
 * A student-scoped list route: a typed 200 array (a description-only 200 would
 * publish no schema for generated clients) plus the 400/401/403/404 set.
 */
export const ApiStudentRecordList = (description: string, item: Type) =>
  applyDecorators(
    ApiResponse({ status: 200, description, type: item, isArray: true }),
    ApiStudentScopeResponses(),
  );

/**
 * A bounded student record page (INV-TRUTH-004): the `{ data, meta }` page DTO
 * whose `meta.hasMore` / `meta.nextCursor` say whether more rows exist. The
 * page DTO is a named schema so generated clients get a typed page.
 */
export const ApiStudentRecordPage = (description: string, page: Type) =>
  applyDecorators(
    ApiResponse({ status: 200, description, type: page }),
    ApiStudentScopeResponses(),
  );
