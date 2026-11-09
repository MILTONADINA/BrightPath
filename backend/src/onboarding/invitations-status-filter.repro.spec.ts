import { ExecutionContext, INestApplication, ValidationPipe } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request = require('supertest');
import { InvitationsController } from './invitations.controller';
import { InvitationsManagementService } from './invitations-management.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';

/**
 * Convergence repro (onboarding), cycle 1 invitations.controller.ts:49 and
 * cycle 2 (same line). Clause INV-CONTRACT-038 (backend/AGENTS.md: every
 * client-supplied scalar that is branched on must be DTO-validated).
 *
 * GET /invitations takes `@Query('status') status?: string` unvalidated and
 * branches on it in the database predicate. A misspelt filter returns HTTP 200
 * with an empty list, which reads as "no pending invitations".
 */
describe('GET /invitations status filter validation (repro, INV-CONTRACT-038)', () => {
  let app: INestApplication;
  const service = { list: jest.fn().mockResolvedValue([]) };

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
    app.useGlobalPipes(new ValidationPipe({ whitelist: true, transform: true }));
    await app.init();
  });

  afterAll(async () => app.close());

  beforeEach(() => jest.clearAllMocks());

  it('rejects an unknown status filter with HTTP 400 instead of an empty 200', async () => {
    const res = await request(app.getHttpServer()).get(
      '/api/v1/invitations?status=pendng',
    );
    expect(res.status).toBe(400);
  });
});
