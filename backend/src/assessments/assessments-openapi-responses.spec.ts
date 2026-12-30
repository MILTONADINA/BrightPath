import { Test } from '@nestjs/testing';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import type {
  OperationObject,
  PathsObject,
} from '@nestjs/swagger/dist/interfaces/open-api-spec.interface';
import { AssessmentsReadController } from './assessments-read.controller';
import { AssessmentsController } from './assessments.controller';
import { AssessmentsService } from './assessments.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { PrismaService } from '../prisma/prisma.service';

// assessments-12 / assessments-13: the OpenAPI document must list every
// status the handler can produce (GET list can 400 on malformed UUID filters;
// POST create can 404 TENANT_NOT_FOUND).
describe('assessments OpenAPI responses (assessments-12, assessments-13)', () => {
  let paths: PathsObject;

  const operation = (path: string, method: string): OperationObject => {
    const item = paths[path];
    const op =
      method === 'get' ? item?.get : method === 'post' ? item?.post : undefined;
    if (!op) throw new Error(`no ${method} operation documented for ${path}`);
    return op;
  };

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      controllers: [AssessmentsReadController, AssessmentsController],
      providers: [
        { provide: AssessmentsService, useValue: {} },
        { provide: PrismaService, useValue: {} },
      ],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .compile();
    const app = moduleRef.createNestApplication();
    await app.init();
    paths = SwaggerModule.createDocument(
      app,
      new DocumentBuilder().build(),
    ).paths;
    await app.close();
  });

  it('GET /assessments documents 400 for malformed UUID/limit/cursor filters', () => {
    expect(Object.keys(operation('/assessments', 'get').responses)).toContain(
      '400',
    );
  });

  it('POST /assessments documents 404 TENANT_NOT_FOUND from the create path', () => {
    expect(Object.keys(operation('/assessments', 'post').responses)).toContain(
      '404',
    );
  });
});
