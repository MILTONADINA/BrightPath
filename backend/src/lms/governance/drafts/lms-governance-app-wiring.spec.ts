/** Feature 66 FR-009.d AC2: the whole application resolves both bindings. */
import { Test } from '@nestjs/testing';
import { PrismaService } from '../../../prisma/prisma.service';
import {
  LMS_GOVERNANCE_ADMISSION,
  LMS_GOVERNANCE_SOURCE,
} from '../lms-governance.contract';
import {
  LmsDraftSource,
  LmsNominationAdmission,
} from './lms-governance-bindings';

jest.setTimeout(120_000);

const saved = { ...process.env };
afterAll(() => {
  process.env = saved;
});

it('AC2 the application module resolves the real admission and source', async () => {
  Object.assign(process.env, {
    NODE_ENV: 'test',
    DATABASE_URL: 'postgresql://test:test@127.0.0.1:1/test?connect_timeout=1',
    ENCRYPTION_KEY: 'x'.repeat(40),
    EVENT_FEED_CURSOR_SECRET: 'fixture-event-feed-cursor-secret-32-ch',
    FRONTEND_URL: 'http://localhost:8080',
    SUPABASE_URL: 'https://identity.fixture.example',
    SUPABASE_ANON_KEY: 'a'.repeat(32),
    SUPABASE_SERVICE_ROLE_KEY: 'fixture-service-role',
    SUPABASE_JWT_SECRET: 'fixture-user-jwt-secret-32-characters',
  });
  // Loaded after the environment is set: ConfigModule reads it at import.
  const { AppModule } = jest.requireActual<
    typeof import('../../../app.module')
  >('../../../app.module');
  const module = await Test.createTestingModule({
    imports: [AppModule],
  })
    .overrideProvider(PrismaService)
    .useValue({})
    .compile();
  expect(
    module.get(LMS_GOVERNANCE_ADMISSION, { strict: false }),
  ).toBeInstanceOf(LmsNominationAdmission);
  expect(module.get(LMS_GOVERNANCE_SOURCE, { strict: false })).toBeInstanceOf(
    LmsDraftSource,
  );
  await module.close();
});
