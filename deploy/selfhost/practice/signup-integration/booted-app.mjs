// Test-only: the whole AppModule over the journey's replayed database, reached
// through the real PrismaService on a loopback PostgreSQL socket. No guard,
// interceptor or Prisma delegate is replaced.
// Stand-ins: the practice boot policy (bootFixture) and the search client.
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const backend = join(dirname(fileURLToPath(import.meta.url)), '..', '..', '..', '..', 'backend');
const require = createRequire(join(backend, 'package.json'));
// pglite-socket is a dependency of the `prisma` CLI package, resolved from there
// (as release-authority-pglite.server.mjs does).
const viaPrisma = createRequire(require.resolve('prisma/package.json'));
const viaDev = createRequire(viaPrisma.resolve('@prisma/dev'));

export async function bootApplication(pg, { env, boot, stepUp }) {
  const { PGLiteSocketServer } = await import(pathToFileURL(viaDev.resolve('@electric-sql/pglite-socket')).href);
  // The pg driver adapter reads now() hours off unless the database is UTC.
  await pg.exec("SET TIME ZONE 'UTC'");
  const server = new PGLiteSocketServer({ db: pg, port: 0, host: '127.0.0.1', maxConnections: 10 });
  await server.start();
  const port = Number(String(server.getServerConn()).split(':').pop());
  const saved = { ...process.env };
  // Set before app.module is loaded: guard registration reads it.
  Object.assign(process.env, env, {
    DATABASE_URL: `postgresql://postgres@127.0.0.1:${port}/postgres`,
    PG_POOL_MAX: '1',
  });
  const load = (path) => require(join(backend, 'src', path));
  const { Test } = require('@nestjs/testing');
  const { AppModule } = load('app.module.ts');
  const { configureApp } = load('app-setup.ts');
  const { SearchService } = load('search/search.service.ts');
  const { RELEASE_AUTHORITY_BOOT } = load('release-authority/release-authority-gate.helper.ts');
  const builder = Test.createTestingModule({ imports: [AppModule] })
    .overrideProvider(RELEASE_AUTHORITY_BOOT).useValue(boot)
    .overrideProvider(SearchService).useValue({});
  if (stepUp) {
    const { TENANCY_LIFECYCLE_STEP_UP } = load('tenancy-lifecycle/tenancy-lifecycle-authority.port.ts');
    builder.overrideProvider(TENANCY_LIFECYCLE_STEP_UP).useValue(stepUp);
  }
  const module = await builder.compile();
  const app = module.createNestApplication({ rawBody: true, logger: false });
  configureApp(app, { skipCors: true });
  await app.init();
  return {
    app,
    async close() {
      await app.close();
      await server.stop();
      process.env = saved;
    },
  };
}
