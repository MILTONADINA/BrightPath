import { Test } from '@nestjs/testing';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import type {
  OperationObject,
  PathsObject,
} from '@nestjs/swagger/dist/interfaces/open-api-spec.interface';
import { SettingsIntegrationsExtController } from './settings-integrations-ext.controller';
import { SettingsIntegrationsController } from './settings-integrations.controller';
import { SettingsIntegrationsExtService } from './settings-integrations-ext.service';
import { SettingsService } from './settings.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';

describe('settings integration OpenAPI responses', () => {
  let paths: PathsObject;

  const operation = (path: string, method: string): OperationObject => {
    const item = paths[path];
    const op =
      method === 'get' ? item?.get : method === 'post' ? item?.post : undefined;
    if (!op) throw new Error(`no ${method} operation documented for ${path}`);
    return op;
  };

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
    paths = SwaggerModule.createDocument(
      app,
      new DocumentBuilder().build(),
    ).paths;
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
      expect(Object.keys(operation(p, m).responses)).toContain(code);
    },
  );

  it.each(['sms', 'mpesa', 'whatsapp'])(
    'integrations/%s documents 401 once',
    (name) => {
      const op = operation(`/settings/integrations/${name}`, 'get');
      expect(op.responses['401']).toMatchObject({
        description: 'Unauthorized',
      });
    },
  );
});
