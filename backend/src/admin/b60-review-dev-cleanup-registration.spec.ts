import type { ExecutionContext, INestApplication } from '@nestjs/common';
import request from 'supertest';

// INV-VERIFY-013 sibling of SEC-006's registration fix. This is the already
// tracked SEC-017, not a new ledger id. Mount the real AdminModule controller
// list without constructing any real persistence or contacting a provider.
describe('B60-R6 dev cleanup is absent outside an opted-in safe runtime', () => {
  let app: INestApplication;
  const originalNodeEnv = process.env.NODE_ENV;
  const originalExport = process.env.SWAGGER_EXPORT;
  const db = {
    audit_logs: { findMany: jest.fn(async () => []) },
    grade_revisions: { count: jest.fn() },
    grades: { deleteMany: jest.fn() },
    attendance_entries: { deleteMany: jest.fn() },
    invoices: { deleteMany: jest.fn() },
    $transaction: jest.fn(),
  };

  beforeAll(async () => {
    process.env.NODE_ENV = 'production';
    delete process.env.SWAGGER_EXPORT;
    let mount!: () => Promise<INestApplication>;
    jest.isolateModules(() => {
      const { Test } =
        jest.requireActual<typeof import('@nestjs/testing')>('@nestjs/testing');
      const { AdminModule } =
        jest.requireActual<typeof import('./admin.module')>('./admin.module');
      const { AdminController } =
        jest.requireActual<typeof import('./admin.controller')>(
          './admin.controller',
        );
      const { PrismaService } = jest.requireActual<
        typeof import('../prisma/prisma.service')
      >('../prisma/prisma.service');
      const { SupabaseGuard } = jest.requireActual<
        typeof import('../auth/supabase.guard')
      >('../auth/supabase.guard');
      const { RolesGuard } = jest.requireActual<
        typeof import('../auth/roles.guard')
      >('../auth/roles.guard');
      const declared: unknown[] = Reflect.getMetadata(
        'controllers',
        AdminModule,
      );
      mount = async () => {
        const moduleRef = await Test.createTestingModule({
          controllers: declared.filter(
            (controller): controller is typeof AdminController =>
              controller === AdminController,
          ),
          providers: [{ provide: PrismaService, useValue: db }],
        })
          .overrideGuard(SupabaseGuard)
          .useValue({
            canActivate(context: ExecutionContext) {
              context.switchToHttp().getRequest().user = {
                sub: 'synthetic-admin',
                userId: 'synthetic-admin',
                tenant_id: 'synthetic-tenant',
              };
              return true;
            },
          })
          .overrideGuard(RolesGuard)
          .useValue({ canActivate: () => true })
          .compile();
        const created = moduleRef.createNestApplication();
        created.setGlobalPrefix('api/v1');
        await created.init();
        return created;
      };
    });
    app = await mount();
  });

  afterAll(async () => {
    await app?.close();
    if (originalNodeEnv === undefined) delete process.env.NODE_ENV;
    else process.env.NODE_ENV = originalNodeEnv;
    if (originalExport === undefined) delete process.env.SWAGGER_EXPORT;
    else process.env.SWAGGER_EXPORT = originalExport;
  });

  it('B60-R6: production cleanup must be unregistered, not a handler-level 403', async () => {
    const res = await request(app.getHttpServer()).delete(
      '/api/v1/admin/test-data/cleanup',
    );
    expect(db.grade_revisions.count).not.toHaveBeenCalled();
    expect(db.$transaction).not.toHaveBeenCalled();
    expect(db.grades.deleteMany).not.toHaveBeenCalled();
    expect(db.attendance_entries.deleteMany).not.toHaveBeenCalled();
    expect(db.invoices.deleteMany).not.toHaveBeenCalled();
    expect(res.status).toBe(404);
  });

  it('B60-R6 control: the legitimate admin import-history route remains mounted', async () => {
    const res = await request(app.getHttpServer()).get(
      '/api/v1/admin/import-history',
    );
    expect(res.status).toBe(200);
    expect(res.body).toEqual([]);
    expect(db.audit_logs.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ tenant_id: 'synthetic-tenant' }),
      }),
    );
  });
});
