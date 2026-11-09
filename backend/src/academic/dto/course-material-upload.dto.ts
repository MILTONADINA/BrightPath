import { ApiPropertyOptional } from '@nestjs/swagger';
import { AcademicCreateCourseMaterialDto } from './course-material.dto';

/**
 * multipart/form-data body of POST /course-materials, published as its own
 * named schema. The JSON body keeps the plain AcademicCreateCourseMaterialDto
 * $ref (see course-material-openapi-body.ts), so this class is documentation
 * only: Multer delivers `file` on the request, and the request DTO used for
 * validation is still AcademicCreateCourseMaterialDto.
 */
export class AcademicCourseMaterialUploadDto extends AcademicCreateCourseMaterialDto {
  @ApiPropertyOptional({
    type: 'string',
    format: 'binary',
    description: 'Optional. The server stores it and mints the Storage key.',
  })
  file?: unknown;
}
