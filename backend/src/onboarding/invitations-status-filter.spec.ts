import {
  ExecutionContext,
  INestApplication,
  ValidationPipe,
} from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request = require('supertest');
import { InvitationsController } from './invitations.controller';
import { InvitationsManagementService } from './invitations-management.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';

/**
 * Regression for INV-CONTRACT-038 (repro: invitations-status-filter.repro.spec.ts).
 * GET /invitations took `status` unvalidated and branched on it in the database
 * predicate, so a misspelt filter answered 200 with an empty list. The filter is
 * now a DTO enum: an unknown status is rejected with 400 before the handler runs.
 */
describe('GET /invitations status filter validation (INV-CONTRACT-038)', () => {
  let app: INestApplication;
  const service = {
    list: jest.fn().mockResolvedValue({
      data: [],
      meta: { total: 0, limit: 25, hasMore: false, nextCursor: null },
    }),
  };

  beforeAll(async () => {
    const module = await Test.createTestingModule({
      controllers: [InvitationsController],
      providers: [{ provide: InvitationsManagementService, useValue: service }],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({
        canActivate: (context: ExecutionContext) => {
          context.switchToHttp().getRequest().user = {
            sub: 'admin-1',
            tenant_id: 'tenant-1',
          };
          return true;
        },
      })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .compile();

    app = module.createNestApplication();
    app.setGlobalPrefix('api/v1');
    app.useGlobalPipes(
      new ValidationPipe({ whitelist: true, transform: true }),
    );
    await app.init();
  });

  afterAll(async () => app.close());

  beforeEach(() => jest.clearAllMocks());

  it('rejects an unknown status filter with HTTP 400 instead of an empty 200', async () => {
    const res = await request(app.getHttpServer()).get(
      '/api/v1/invitations?status=pendng',
    );
    expect(res.status).toBe(400);
    expect(service.list).not.toHaveBeenCalled();
  });

  it('accepts a persisted status and forwards it to the service', async () => {
    const res = await request(app.getHttpServer()).get(
      '/api/v1/invitations?status=pending',
    );
    expect(res.status).toBe(200);
    expect(service.list).toHaveBeenCalledWith(
      'tenant-1',
      'pending',
      'admin-1',
      expect.objectContaining({ status: 'pending' }),
    );
  });

  it('rejects a page size above 100', async () => {
    const res = await request(app.getHttpServer()).get(
      '/api/v1/invitations?limit=101',
    );
    expect(res.status).toBe(400);
  });
});
