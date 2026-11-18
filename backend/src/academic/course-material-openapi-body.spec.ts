import { Test } from '@nestjs/testing';
import { DocumentBuilder } from '@nestjs/swagger';
import { CourseMaterialsWriteController } from './course-materials-write.controller';
import { CourseMaterialsService } from './course-materials.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { LmsCapabilityGuard } from '../lms/lms-capability.guard';
import { createBrightPathOpenApiDocument } from '../openapi-response-envelope';

/**
 * Regression: the multipart upload body was an inline allOf, which made the
 * application/json body untyped and broke the released contract (gate [63]).
 * The JSON body must stay the plain create DTO $ref; the multipart body must be
 * its own named schema with a binary file field and no allOf.
 */
describe('POST /course-materials request body (OpenAPI)', () => {
  async function publishedDocument() {
    const moduleRef = await Test.createTestingModule({
      controllers: [CourseMaterialsWriteController],
      providers: [{ provide: CourseMaterialsService, useValue: {} }],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(LmsCapabilityGuard)
      .useValue({ canActivate: () => true })
      .compile();
    const app = moduleRef.createNestApplication();
    app.setGlobalPrefix('api/v1');
    const spec = createBrightPathOpenApiDocument(
      app,
      new DocumentBuilder().build(),
    );
    await app.close();
    return spec;
  }

  it('keeps application/json as the released DTO $ref and publishes multipart as its own schema', async () => {
    const spec = await publishedDocument();

    expect(spec.paths['/api/v1/course-materials']?.post?.requestBody).toEqual({
      required: true,
      content: {
        'multipart/form-data': {
          schema: {
            $ref: '#/components/schemas/AcademicCourseMaterialUploadDto',
          },
        },
        'application/json': {
          schema: {
            $ref: '#/components/schemas/AcademicCreateCourseMaterialDto',
          },
        },
      },
    });
  });

  it('defines the upload schema with a binary file field and no allOf', async () => {
    const spec = await publishedDocument();
    const upload = spec.components?.schemas?.AcademicCourseMaterialUploadDto;

    expect(upload).toBeDefined();
    expect(JSON.stringify(upload)).not.toContain('allOf');
    expect(upload).toMatchObject({
      properties: { file: { type: 'string', format: 'binary' } },
    });
  });
});
