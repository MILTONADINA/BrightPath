import type { OpenAPIObject } from '@nestjs/swagger';

const COURSE_MATERIALS_PATH = '/api/v1/course-materials';
// The released component name of AcademicCreateCourseMaterialDto. Named
// literally so this post-processor stays free of DTO runtime imports.
const CREATE_DTO_REF = '#/components/schemas/AcademicCreateCourseMaterialDto';

/**
 * Swagger gives every media type in an operation the same body schema, so the
 * ApiBody that publishes the multipart upload DTO also lands on
 * application/json. Restore the JSON body to the plain create DTO $ref that
 * the released contract (backend/openapi.released.json) carries; the multipart
 * media type keeps its dedicated schema.
 */
export function applyCourseMaterialJsonBody(
  document: OpenAPIObject,
): OpenAPIObject {
  const body = document.paths[COURSE_MATERIALS_PATH]?.post?.requestBody;
  if (!body || '$ref' in body) return document;
  const json = body.content['application/json'];
  if (json) {
    json.schema = { $ref: CREATE_DTO_REF };
  }
  return document;
}
