import { ApiBody, getSchemaPath } from '@nestjs/swagger';
import { CreateGradeDto, MAX_BULK_GRADES } from './dto/create-grade.dto';

/**
 * Publishes the raw-array wire shape and its enforced availability bound.
 * Reflection alone omits maxItems, which lets generated clients drift beyond
 * the limit enforced by BulkGradesArrayPipe.
 */
export const ApiBulkGradesBody = () =>
  ApiBody({
    schema: {
      type: 'array',
      maxItems: MAX_BULK_GRADES,
      items: { $ref: getSchemaPath(CreateGradeDto) },
    },
  });
