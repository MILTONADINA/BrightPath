import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { Test } from '@nestjs/testing';
import { AbuseBudgetGuard } from '../common/abuse-budget/abuse-budget.guard';
import { PasswordLoginBudgetGuard } from '../auth-ceremonies/password-login-budget.guard';
import { SupabaseGuard } from './supabase.guard';
import { BffWebSessionController } from './bff-web-session.controller';
import { BFF_WEB_SESSION_RUNTIME } from './bff-web-session.runtime';

/**
 * ADR-007 section 7: "A response of any of the three carries nothing beyond an
 * opaque per-account subject reference, the CSRF token and the outcome; it
 * carries no tenant, school or role content ... and a raw account identifier
 * is never returned." Proved on the OpenAPI document generated from the real
 * controller: the 200 bodies of sign-in and refresh are exactly those two
 * properties, logout has no body, and no refusal response declares a body.
 */
type Schema = { properties?: Record<string, unknown>; $ref?: string };
type Operation = {
  responses: Record<string, { content?: unknown; $ref?: string }>;
};

describe('OpenAPI schema of the three pre-principal operations', () => {
  let paths: Record<string, Record<string, Operation>>;
  let schemas: Record<string, Schema>;

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      controllers: [BffWebSessionController],
      providers: [{ provide: BFF_WEB_SESSION_RUNTIME, useValue: null }],
    })
      .overrideGuard(AbuseBudgetGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(PasswordLoginBudgetGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .compile();
    const app = moduleRef.createNestApplication({ logger: false });
    await app.init();
    const doc = SwaggerModule.createDocument(
      app,
      new DocumentBuilder().build(),
    );
    paths = doc.paths as typeof paths;
    schemas = (doc.components?.schemas ?? {}) as typeof schemas;
    await app.close();
  });

  it.each(['login', 'refresh'])(
    '%s 200 is exactly the subject reference and the CSRF token',
    (route) => {
      const ok = paths[`/auth/web-session/${route}`].post.responses['200'];
      const content = JSON.stringify(ok.content);
      const name = /schemas\/([A-Za-z]+)/.exec(content)?.[1] ?? '';
      expect(Object.keys(schemas[name].properties ?? {}).sort()).toEqual([
        'csrfToken',
        'subjectReference',
      ]);
    },
  );

  it('logout declares no body and no refusal of the three declares a body', () => {
    expect(
      paths['/auth/web-session/logout'].post.responses['204'].content,
    ).toBeUndefined();
    for (const route of ['login', 'refresh', 'logout'])
      for (const status of ['400', '401', '403', '429', '503']) {
        const response =
          paths[`/auth/web-session/${route}`].post.responses[status];
        if (response) expect(response.content).toBeUndefined();
      }
  });

  it('no schema reachable from the three carries tenant, school, role, flag or raw account id properties', () => {
    for (const route of ['login', 'refresh']) {
      const ok = paths[`/auth/web-session/${route}`].post.responses['200'];
      const name =
        /schemas\/([A-Za-z]+)/.exec(JSON.stringify(ok.content))?.[1] ?? '';
      const keys = Object.keys(schemas[name].properties ?? {}).join(' ');
      expect(keys).not.toMatch(
        /tenant|school|role|userId|accountId|assurance|mustChangePassword|mfaRequired/i,
      );
    }
  });
});
