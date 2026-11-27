import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { StorageController } from '../storage/storage.controller';
import { StorageService } from '../storage/storage.service';
import { StorageFilesService } from '../storage/storage-files.service';
import { DomainExceptionFilterForTests } from './legacy-file-path-test-filter';

/** FR-001: each /storage legacy handler, called directly, stores/returns/attaches nothing. */
describe('FR-001 legacy /storage handlers are unusable when called directly', () => {
  let app: INestApplication;
  const signer = { createSignedUrl: jest.fn() };
  const files = { upload: jest.fn(), download: jest.fn() };

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      controllers: [StorageController],
      providers: [
        { provide: StorageService, useValue: signer },
        { provide: StorageFilesService, useValue: files },
      ],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({
        canActivate: (c: {
          switchToHttp: () => { getRequest: () => Record<string, unknown> };
        }) => {
          c.switchToHttp().getRequest().user = { sub: 'user-1' };
          return true;
        },
      })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .compile();
    app = moduleRef.createNestApplication();
    app.useGlobalFilters(new DomainExceptionFilterForTests());
    await app.init();
  });
  afterAll(async () => app.close());

  it('BP-BLUEPRINT-0399-001 FR-001 POST /storage/upload with a valid file stores nothing and returns no URL', async () => {
    const res = await request(app.getHttpServer())
      .post('/storage/upload')
      .field('bucket', 'shared-resources')
      .field('path', 'x/y.pdf')
      .attach('file', Buffer.from('%PDF-1.4 test'), 'y.pdf');
    // Feature 40 FR-007 upload admission refuses first, with its typed
    // profile-disabled outcome (FR-001 independent test allows either).
    expect(res.status).toBe(403);
    expect(res.body.code).toBe('OPERATION.NOT_PERMITTED');
    expect(JSON.stringify(res.body)).not.toMatch(/https?:\/\//);
    expect(files.upload).not.toHaveBeenCalled();
  });

  it('BP-BLUEPRINT-0399-001 FR-001 GET /storage/download returns no bytes', async () => {
    const res = await request(app.getHttpServer())
      .get('/storage/download')
      .query({ bucket: 'shared-resources', path: 'x/y.pdf' });
    expect(res.status).toBe(404);
    expect(res.body.code).toBe('RELEASE.OPERATION.DISABLED');
    expect(files.download).not.toHaveBeenCalled();
  });

  it('BP-BLUEPRINT-0399-001 FR-001 POST /storage/signed-url mints no URL', async () => {
    const res = await request(app.getHttpServer())
      .post('/storage/signed-url')
      .send({ bucket: 'shared-resources', path: 'x/y.pdf' });
    expect(res.status).toBe(404);
    expect(res.body.code).toBe('RELEASE.OPERATION.DISABLED');
    expect(res.body.signedUrl).toBeUndefined();
    expect(signer.createSignedUrl).not.toHaveBeenCalled();
  });
});
