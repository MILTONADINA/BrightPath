import {
  RequestMethod,
  type CanActivate,
  type INestApplication,
} from '@nestjs/common';
import { METHOD_METADATA } from '@nestjs/common/constants';
import { Test } from '@nestjs/testing';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import request from 'supertest';
import { RolesGuard } from '../auth/roles.guard';
import { SupabaseGuard } from '../auth/supabase.guard';
import { HttpExceptionFilter } from '../common/filters/http-exception.filter';
import { PrismaService } from '../prisma/prisma.service';
import { Security2faController } from '../security/security-2fa.controller';
import { Security2faService } from '../security/security-2fa.service';
import { SecurityMfaBackupCodesController } from '../security/security-mfa-backup-codes.controller';
import { SecurityMfaBackupCodesService } from '../security/security-mfa-backup-codes.service';
import { SecurityMfaMethodsController } from '../security/security-mfa-methods.controller';
import { SecurityMfaMethodsService } from '../security/security-mfa-methods.service';
import { SecurityMfaController } from '../security/security-mfa.controller';
import { SecurityService } from '../security/security.service';

/**
 * Preflight G3.2, one half of "BrightPath does not create a parallel
 * password/TOTP/backup-secret authority": the legacy factor write routes, over
 * HTTP, on their real controllers. The session and role guards are replaced by
 * guards that admit everything, so the refusal cannot come from them. The
 * service doubles record any call; a write that reached one would not answer
 * RELEASE.OPERATION.DISABLED.
 *
 * Not proven here: that the auth provider owns sign-in and MFA in a running
 * stack (an enrolled-factor rehearsal needs the local provider).
 */

const USER = '20000000-0000-4000-8000-000000000032';
const CONTROLLERS = [
  Security2faController,
  SecurityMfaController,
  SecurityMfaBackupCodesController,
  SecurityMfaMethodsController,
];
const SOURCE =
  /^backend\/src\/security\/security-(2fa|mfa)[a-z-]*\.controller\.ts$/;

const admitted: CanActivate = {
  canActivate(context) {
    context.switchToHttp().getRequest<{ user?: object }>().user = {
      sub: USER,
    };
    return true;
  },
};

interface CataloguedRoute {
  method: string;
  path: string;
  source?: string;
}

describe('G3.2 legacy factor routes', () => {
  let app: INestApplication;
  const serviceCall = jest.fn();
  const status = jest.fn().mockResolvedValue({ enabled: false });

  beforeAll(async () => {
    const module = await Test.createTestingModule({
      controllers: CONTROLLERS,
      providers: [
        {
          provide: Security2faService,
          useValue: {
            status,
            enable: serviceCall,
            verify: serviceCall,
            regenerateBackupCodes: serviceCall,
            disable: serviceCall,
          },
        },
        { provide: SecurityService, useValue: {} },
        { provide: SecurityMfaBackupCodesService, useValue: {} },
        { provide: SecurityMfaMethodsService, useValue: {} },
        { provide: PrismaService, useValue: {} },
      ],
    })
      .overrideGuard(SupabaseGuard)
      .useValue(admitted)
      .overrideGuard(RolesGuard)
      .useValue(admitted)
      .compile();
    app = module.createNestApplication({ logger: false });
    app.setGlobalPrefix('api/v1');
    app.useGlobalFilters(new HttpExceptionFilter());
    await app.init();
  });

  afterAll(async () => {
    await app?.close();
  });

  it('G3.2 BP-IDENTITY-MFA-001 every catalogued legacy password, TOTP and backup-code write route refuses over HTTP before any service runs, even for an admitted caller, while the status read still answers', async () => {
    const catalogue = JSON.parse(
      readFileSync(
        join(__dirname, '..', '..', 'operation-catalogue.json'),
        'utf8',
      ),
    ) as { operations: CataloguedRoute[] };
    const writes = catalogue.operations.filter(
      (op) => SOURCE.test(op.source ?? '') && op.method !== 'GET',
    );
    // The catalogue lists every non-GET handler these four controllers declare.
    const declared = CONTROLLERS.flatMap((controller) =>
      Object.getOwnPropertyNames(controller.prototype).filter((name) => {
        const handler = Object.getOwnPropertyDescriptor(
          controller.prototype,
          name,
        )?.value as object;
        const method = Reflect.getMetadata(METHOD_METADATA, handler) as
          RequestMethod | undefined;
        return method !== undefined && method !== RequestMethod.GET;
      }),
    );
    expect(writes).toHaveLength(declared.length);
    expect(writes.length).toBeGreaterThanOrEqual(8);

    const answers: string[] = [];
    for (const { method, path } of writes) {
      const url = path.replace(/:[A-Za-z]+/g, USER);
      const agent = request(app.getHttpServer());
      const send =
        method === 'DELETE'
          ? agent.delete(url)
          : method === 'PUT'
            ? agent.put(url)
            : method === 'PATCH'
              ? agent.patch(url)
              : agent.post(url);
      const res = await send.send({ code: '123456', password: 'g32-value' });
      const code = (res.body as { error?: { code?: string } }).error?.code;
      answers.push(`${method} ${path} ${code ?? res.status}`);
    }
    expect(answers).toEqual(
      writes.map((op) => `${op.method} ${op.path} RELEASE.OPERATION.DISABLED`),
    );
    expect(serviceCall).not.toHaveBeenCalled();

    await request(app.getHttpServer())
      .get('/api/v1/security/2fa/status')
      .expect(200);
    expect(status).toHaveBeenCalledWith(USER);
  });
});
