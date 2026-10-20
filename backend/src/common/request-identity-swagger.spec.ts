import { SettingsSystemController } from '../settings/settings-system.controller';
import { SettingsDataPrivacyController } from '../settings/settings-data-privacy.controller';
import { PrincipalHodController } from '../principal/principal-hod.controller';
import { AssignmentSubmissionsController } from '../assignments/assignment-submissions.controller';
import { AssignmentSubmissionsReadController } from '../assignments/assignment-submissions-read.controller';
import { type INestApplication, type Type } from '@nestjs/common';
import { GUARDS_METADATA } from '@nestjs/common/constants';
import { Test } from '@nestjs/testing';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { AcademicController } from '../academic.controller';
import { AcademicTermsController } from '../academic-terms.controller';
import { AcademicProgramsCoursesController } from '../academic-programs-courses.controller';

// Exercise the controller contract before export-time normalization can fill
// gaps. Removing controller annotations must break these response assertions.
describe.each([
  AcademicController,
  AcademicTermsController,
  AcademicProgramsCoursesController,
  AssignmentSubmissionsReadController,
  AssignmentSubmissionsController,
  PrincipalHodController,
  SettingsDataPrivacyController,
  SettingsSystemController,
])('%s identity failure documentation', (controller: Type<object>) => {
  let app: INestApplication;
  beforeAll(async () => {
    const deps: Type<object>[] =
      Reflect.getMetadata('design:paramtypes', controller) ?? [];
    const builder = Test.createTestingModule({
      controllers: [controller],
      providers: deps.map((provide) => ({ provide, useValue: {} })),
    });
    const guards: Type<object>[] =
      Reflect.getMetadata(GUARDS_METADATA, controller) ?? [];
    for (const guard of guards)
      builder.overrideGuard(guard).useValue({ canActivate: () => true });
    const module = await builder.compile();
    app = module.createNestApplication();
  });
  afterAll(async () => app.close());

  it('documents 401 and 403 on every authenticated operation in raw Swagger', () => {
    const document = SwaggerModule.createDocument(
      app,
      new DocumentBuilder().setTitle('identity').setVersion('1').build(),
    );
    const operations = Object.values(document.paths)
      .flatMap((path) => [path.get, path.post, path.patch, path.delete])
      .filter((operation) => operation !== undefined);
    expect(operations.length).toBeGreaterThan(0);
    for (const operation of operations) {
      expect(operation.responses).toHaveProperty('401');
      expect(operation.responses).toHaveProperty('403');
    }
  });
});
