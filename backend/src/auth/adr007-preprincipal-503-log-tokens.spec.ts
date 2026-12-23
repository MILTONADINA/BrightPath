import { Logger } from '@nestjs/common';

let configurationEnv: NodeJS.ProcessEnv;
beforeEach(() => {
  configurationEnv = { ...process.env };
  Object.assign(process.env, {
    TRUST_PROXY_HOPS: '0',
    API_PUBLIC_URL: 'https://api.example.test',
  });
});
afterEach(() => {
  process.env = configurationEnv;
});
import {
  ACCOUNT_ID,
  CAUSES,
  EMAIL,
  KEY_MATERIAL,
  PASSWORD,
  REFRESH_SECRET,
  TENANT_ID,
  buildApp,
  call,
  withWorld,
} from './adr007-preprincipal-503.spec-helper';

/**
 * ADR-007 AC-006 with the cause kept off the wire: the one registered 503 says
 * nothing about why, so each cause writes its own stable token to the server
 * log, and no log line carries key material, a raw account id or an email.
 */
describe('every cause of a pre-principal 503 writes its own log token and no secret', () => {
  const LEAKS = [
    KEY_MATERIAL,
    Buffer.from(KEY_MATERIAL, 'base64url').toString('hex'),
    ACCOUNT_ID,
    TENANT_ID,
    EMAIL,
    'staff.private',
    PASSWORD,
    REFRESH_SECRET,
    'connection refused',
  ];

  async function logsOf(cause: (typeof CAUSES)[number]): Promise<string[]> {
    const lines: string[] = [];
    const capture =
      () =>
      (...args: unknown[]): void => {
        lines.push(args.map((a) => String(a)).join(' '));
      };
    const spies = (['log', 'warn', 'error', 'debug', 'verbose'] as const).map(
      (level) =>
        jest.spyOn(Logger.prototype, level).mockImplementation(capture()),
    );
    const consoles = (['log', 'warn', 'error', 'info'] as const).map((level) =>
      jest.spyOn(console, level).mockImplementation(capture()),
    );
    const world = withWorld(cause.world);
    const app = await buildApp(world);
    try {
      const res = await call(app, cause.route, world);
      expect(res.status).toBe(503);
    } finally {
      await app.close();
      for (const spy of [...spies, ...consoles]) spy.mockRestore();
    }
    return lines;
  }

  it.each(CAUSES.map((c) => [c.name, c] as const))(
    '%s',
    async (_name, cause) => {
      const lines = await logsOf(cause);
      const tokens = lines.filter((l) =>
        l.includes('preprincipal_unavailable'),
      );
      // Exactly one token line, and it names this cause.
      expect(tokens).toEqual([`preprincipal_unavailable cause=${cause.token}`]);
      for (const secret of LEAKS)
        expect({
          secret,
          lines: lines.filter((l) => l.includes(secret)),
        }).toEqual({
          secret,
          lines: [],
        });
    },
  );
});
