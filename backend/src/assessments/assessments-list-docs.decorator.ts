import { applyDecorators } from '@nestjs/common';
import { ApiOkResponse, ApiQuery } from '@nestjs/swagger';
import { AssessmentListPageDto } from './dto/assessment-list-page.dto';

/** Keyset page of at most 100 assessments (INV-VERIFY-202). */
export const ApiAssessmentListPage = () =>
  applyDecorators(
    ApiOkResponse({
      type: AssessmentListPageDto,
      description: 'Assessments returned successfully',
    }),
    ApiQuery({
      name: 'limit',
      required: false,
      schema: { type: 'integer', minimum: 1, maximum: 100, default: 100 },
    }),
  );
