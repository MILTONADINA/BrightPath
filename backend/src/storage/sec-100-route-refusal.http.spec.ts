import { Test } from '@nestjs/testing';
import { Reflector } from '@nestjs/core';
import request from 'supertest';
import { DocumentsManagerController } from '../content/documents-manager.controller';
import { DocumentsManagerService } from '../content/documents-manager.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { ReleaseAdmissionGuard } from '../common/guards/release-admission.guard';

describe('SEC-100 route-layer refusal (HTTP)', () => {
  const env = { ...process.env };
  afterEach(() => {
    process.env = { ...env };
  });

  it.each(['test', 'development'])(
    'refuses the old download deep link in %s before authentication, UUID validation or the service',
    async (runtime) => {
      process.env.NODE_ENV = runtime;
      delete process.env.VERCEL;
      delete process.env.VERCEL_ENV;
      const principal = jest.fn(() => true);
      const downloadUrl = jest
        .fn()
        .mockResolvedValue({ url: 'https://storage.test/read' });
      const module = await Test.createTestingModule({
        controllers: [DocumentsManagerController],
        providers: [
          { provide: DocumentsManagerService, useValue: { downloadUrl } },
        ],
      })
        .overrideGuard(SupabaseGuard)
        .useValue({ canActivate: principal })
        .overrideGuard(RolesGuard)
        .useValue({ canActivate: principal })
        .compile();
      const app = module.createNestApplication({ logger: false });
      app.useGlobalGuards(new ReleaseAdmissionGuard(new Reflector()));
      try {
        await app.init();
        const result = await request(app.getHttpServer())
          .get('/documents/not-a-uuid/download')
          .expect(404);
        expect(result.body).toMatchObject({
          code: 'RELEASE.OPERATION.DISABLED',
        });
        expect(principal).not.toHaveBeenCalled();
        expect(downloadUrl).not.toHaveBeenCalled();
      } finally {
        await app.close();
      }
    },
  );
});
