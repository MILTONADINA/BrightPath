import type { ExecutionContext, INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { SupabaseGuard } from './supabase.guard';
import { SecurityKeysSupplyChainController } from './security-keys-supply-chain.controller';
import { SecurityKeyVersionsService } from './security-key-versions.service';
import { SecurityKeyRotationService } from './security-key-rotation.service';
import { SecurityReleaseEvidenceService } from './security-release-evidence.service';
import { HttpExceptionFilter } from '../common/filters/http-exception.filter';
import { BrightPathValidationPipe } from '../common/validation/brightpath-validation.pipe';

// Synthetic holder of both rotation capabilities. The real catalogue is empty
// until OWNER-GRANT-001, so only the grant lookup is replaced; the guard, the
// pipe, the filter and the controller are the real ones.
jest.mock(
  '../common/capabilities/security-keys-supply-chain.capabilities',
  () => ({
    ...jest.requireActual(
      '../common/capabilities/security-keys-supply-chain.capabilities',
    ),
    holdsSecurityKeysCapability: (principal: string | undefined) =>
      principal === 'operator-with-grant',
  }),
);

const TENANT = '11111111-1111-4111-8111-111111111111';
const KEY = 'idem-0001';
const SOME_ID = '22222222-2222-4222-8222-222222222222';

describe('INV-AUTHZ-153 key rotation answers authority before validation', () => {
  let app: INestApplication;
  const rotations = { request: jest.fn(), approve: jest.fn() };

  beforeAll(async () => {
    const module = await Test.createTestingModule({
      controllers: [SecurityKeysSupplyChainController],
      providers: [
        { provide: SecurityKeyVersionsService, useValue: {} },
        { provide: SecurityKeyRotationService, useValue: rotations },
        { provide: SecurityReleaseEvidenceService, useValue: {} },
      ],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({
        canActivate(context: ExecutionContext) {
          const req = context.switchToHttp().getRequest<{
            headers: Record<string, string>;
            user?: unknown;
          }>();
          req.user = {
            sub: req.headers['x-test-user'],
            tenant_id: TENANT,
            sessionId: 's1',
          };
          return true;
        },
      })
      .compile();
    app = module.createNestApplication({ logger: false });
    app.useGlobalPipes(new BrightPathValidationPipe());
    app.useGlobalFilters(new HttpExceptionFilter());
    await app.init();
  });
  afterAll(async () => app.close());
  beforeEach(() => jest.clearAllMocks());

  const post = (path: string, user: string) =>
    request(app.getHttpServer())
      .post(path)
      .set('x-test-user', user)
      .set('Idempotency-Key', KEY)
      .send({});

  it.each([
    ['/security/keys/rotate'],
    [`/security/keys/rotations/${SOME_ID}/approve`],
    ['/security/keys/rotations/not-a-uuid/approve'],
  ])(
    'a caller without the capability gets the refusal, not the schema, on %s',
    async (path) => {
      const res = await post(path, 'learner-without-grant');
      expect(res.status).toBe(403);
      const text = JSON.stringify(res.body);
      expect(text).toContain('SECURITY.CAPABILITY.DENIED');
      expect(text).not.toMatch(/intent_id|purpose|requested_key_id|VALIDATION/);
      expect(rotations.request).not.toHaveBeenCalled();
      expect(rotations.approve).not.toHaveBeenCalled();
    },
  );

  it('the holder still reaches validation: an empty body is a 400', async () => {
    const res = await post('/security/keys/rotate', 'operator-with-grant');
    expect(res.status).toBe(400);
    expect(rotations.request).not.toHaveBeenCalled();
  });
});
