import {
  Controller,
  Get,
  type INestApplication,
  type Type,
} from '@nestjs/common';
import { MODULE_METADATA } from '@nestjs/common/constants';
import { Test } from '@nestjs/testing';
import type { Server } from 'node:http';
import request from 'supertest';
import { AuthModule } from '../auth/auth.module';
import { AuthImpersonationController } from '../auth/auth-impersonation.controller';
import { isCeremonyRowAdmitted } from './ceremony-catalogue';
import { AuthCeremoniesModule } from './auth-ceremonies.module';

// FR-016 / O-05-2: /auth/impersonation/* is absent from the release-1 build
// (not merely denied); BP-SUPPORT-EXCEPTIONAL-ACCESS-001 stays disabled.

@Controller('n19-positive-control')
class PositiveControlController {
  @Get()
  read() {
    return { reachable: true };
  }
}

describe('FR-016 support impersonation is absent in release 1', () => {
  it('does not register the impersonation controller', () => {
    const controllers = Reflect.getMetadata(
      MODULE_METADATA.CONTROLLERS,
      AuthModule,
    ) as unknown[];
    expect(controllers).not.toContain(AuthImpersonationController);
  });

  it('never admits exceptional access', () => {
    expect(
      isCeremonyRowAdmitted('BP-SUPPORT-EXCEPTIONAL-ACCESS-001', {
        BFF_WEB_SESSION_ENABLED: 'true',
        BFF_CEREMONIES_ENABLED: 'true',
      }),
    ).toBe(false);
  });

  it.each([
    {},
    { BFF_WEB_SESSION_ENABLED: 'true' },
    {
      BFF_WEB_SESSION_ENABLED: 'true',
      BFF_CEREMONIES_ENABLED: 'true',
    },
    {
      SWAGGER_EXPORT: 'true',
      BFF_WEB_SESSION_ENABLED: 'true',
      BFF_CEREMONIES_ENABLED: 'true',
    },
  ])('O-05-2: flags cannot add exceptional access (%j)', (env) => {
    expect(
      isCeremonyRowAdmitted('BP-SUPPORT-EXCEPTIONAL-ACCESS-001', env),
    ).toBe(false);
  });

  it('positive control: both flags admit a candidate self ceremony, never support or an unknown profile', () => {
    const env = {
      BFF_WEB_SESSION_ENABLED: 'true',
      BFF_CEREMONIES_ENABLED: 'true',
    };
    expect(isCeremonyRowAdmitted('BP-IDENTITY-PASSWORD-001', env)).toBe(true);
    expect(isCeremonyRowAdmitted('BP-IDENTITY-PASSWORD-001', {})).toBe(false);
    expect(
      isCeremonyRowAdmitted(
        'BP-SUPPORT-EXCEPTIONAL-ACCESS-001',
        env,
        'unapproved',
      ),
    ).toBe(false);
  });

  it('O-05-2: every dormant impersonation route is router-absent, with a reachable HTTP positive control', async () => {
    // Boot only the relevant registration slice, not the full app or providers.
    // A registered dormant controller makes this check fail (including DI
    // failure); no mock route or guard denial is substituted for absence.
    const registered = [AuthModule, AuthCeremoniesModule].flatMap(
      (module) =>
        Reflect.getMetadata(
          MODULE_METADATA.CONTROLLERS,
          module,
        ) as Type<object>[],
    );
    expect(registered).not.toContain(AuthImpersonationController);
    const module = await Test.createTestingModule({
      controllers: [
        PositiveControlController,
        ...registered.filter(
          (controller) => controller === AuthImpersonationController,
        ),
      ],
    }).compile();
    const app: INestApplication = module.createNestApplication();
    try {
      app.setGlobalPrefix('api/v1');
      await app.init();
      const server = app.getHttpServer<Server>();
      await request(server)
        .get('/api/v1/n19-positive-control')
        .expect(200, { reachable: true });
      for (const target of [
        'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
        'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',
      ]) {
        for (const path of ['logs', 'stats']) {
          await request(server)
            .get(`/api/v1/auth/impersonation/${path}`)
            .query({ targetUserId: target })
            .expect(404);
        }
        for (const path of ['start', `${target}/end`, `${target}/log-action`]) {
          await request(server)
            .post(`/api/v1/auth/impersonation/${path}`)
            .send({ targetUserId: target, reason: 'synthetic' })
            .expect(404);
        }
      }
    } finally {
      await app.close();
    }
  });
});
