import { applyDecorators } from '@nestjs/common';
import { ApiQuery, ApiResponse } from '@nestjs/swagger';
import {
  CoursesPageResponseDto,
  TermsPageResponseDto,
} from './dto/academic-list-response.dto';

/**
 * Published contract of `GET /academic/terms`: optional `limit`/`after` and the
 * typed `{ data, meta }` page (INV-TRUTH-004). Query params are read
 * individually, so they must be declared optional here or Swagger marks them
 * required.
 */
export const ApiTermsPageOk = () =>
  applyDecorators(
    ApiQuery({ name: 'limit', required: false, type: Number }),
    ApiQuery({ name: 'after', required: false, type: String }),
    ApiResponse({
      status: 200,
      description: 'Newest-first page with meta',
      type: TermsPageResponseDto,
    }),
  );

/** `GET /academic/courses`: the typed numbered-page envelope (INV-TRUTH-004). */
export const ApiCoursesPageOk = () =>
  ApiResponse({
    status: 200,
    description:
      'Page: { data, meta: { total, cohort_total (snapshot), page_count, page, limit, hasMore, completeness: SNAPSHOT, as_of, scope_digest } }',
    type: CoursesPageResponseDto,
  });
