import { Test } from '@nestjs/testing';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { SettingsIntegrationsExtController } from './settings-integrations-ext.controller';
import { SettingsIntegrationsController } from './settings-integrations.controller';
import { SettingsIntegrationsExtService } from './settings-integrations-ext.service';
import { SettingsService } from './settings.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';

type Operation = { responses: Record<string, { description?: string }> };

describe('settings integration OpenAPI responses', () => {
  let paths: Record<string, Record<string, Operation>>;

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      controllers: [
        SettingsIntegrationsExtController,
        SettingsIntegrationsController,
      ],
      providers: [
        { provide: SettingsIntegrationsExtService, useValue: {} },
        { provide: SettingsService, useValue: {} },
      ],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .compile();
    const app = moduleRef.createNestApplication();
    await app.init();
    paths = SwaggerModule.createDocument(app, new DocumentBuilder().build())
      .paths as unknown as typeof paths;
    await app.close();
  });

  const protectedOps: Array<[string, string, string]> = [
    ['/settings/role-descriptions', 'get', '200'],
    ['/settings/integrations/email', 'get', '200'],
    ['/settings/integrations/email', 'post', '201'],
    ['/settings/integrations/email/test', 'post', '201'],
    ['/settings/integrations/sso', 'get', '200'],
    ['/settings/integrations/sso', 'post', '201'],
  ];

  it.each(protectedOps)(
    '%s %s documents a %s success response',
    (p, m, code) => {
      expect(Object.keys(paths[p][m].responses)).toContain(code);
    },
  );

  it.each(['sms', 'mpesa', 'whatsapp'])(
    'integrations/%s documents 401 once',
    (name) => {
      const op = paths[`/settings/integrations/${name}`].get;
      expect(op.responses['401'].description).toBe('Unauthorized');
    },
  );
});
