import { createServer as createHttpServer } from 'node:http';
import { once } from 'node:events';
import { resolve } from 'node:path';
import { createServer } from 'vite';

/** Controlled transport model, not a deployed-backend claim. Rotation has no grace. */
export async function sessionFixture() {
  let live = 'handle-1';
  let rotating = false;
  let refreshes = 0;
  let statusDenials = 0;
  let release: (() => void) | undefined;
  const wait = new Promise<void>((done) => { release = done; });
  const vite = await createServer({
    configFile: false,
    envDir: false,
    root: resolve('.'),
    cacheDir: resolve('test-results/session-vite'),
    resolve: { alias: { '@': resolve('src') } },
    server: { middlewareMode: true, hmr: false, watch: null },
    appType: 'custom',
  });
  const principal = {
    userId: '20000000-0000-4000-8000-00000000000a', tenantId: null,
    role: 'teacher', mustChangePassword: false, assurance: 'aal1', mfaRequired: false,
    subjectReference: 'a'.repeat(43),
  };
  const proof = 'c'.repeat(43);
  const server = createHttpServer(async (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    if (req.url?.startsWith('/api/v1/auth/web-session/')) {
      res.setHeader('Content-Type', 'application/json');
      const current = req.headers.cookie === `__Host-bp_session=${live}`;
      if (req.url.endsWith('/login')) {
        let body = '';
        for await (const chunk of req) body += String(chunk);
        principal.userId = body.includes('b@school.test')
          ? '20000000-0000-4000-8000-00000000000b' : '20000000-0000-4000-8000-00000000000a';
        principal.subjectReference = (body.includes('b@school.test') ? 'b' : 'a').repeat(43);
        res.setHeader('Set-Cookie', `__Host-bp_session=${live}; HttpOnly; Secure; SameSite=Strict; Path=/`);
        res.end(JSON.stringify({ subjectReference: principal.subjectReference, csrfToken: proof }));
      } else if (req.url.endsWith('/refresh')) {
        refreshes++;
        if (!current || rotating || req.headers['x-bp-csrf'] !== proof) {
          res.writeHead(401).end('{}');
          return;
        }
        rotating = true; // the durable claim makes the old handle non-authenticating
        live = 'handle-2'; // commit rotation before the response is delivered
        await wait;
        rotating = false;
        res.setHeader('Set-Cookie', `__Host-bp_session=${live}; HttpOnly; Secure; SameSite=Strict; Path=/`);
        res.end(JSON.stringify({ subjectReference: principal.subjectReference, csrfToken: proof }));
      } else if (req.url.endsWith('/logout')) {
        live = 'revoked';
        res.setHeader('Set-Cookie', '__Host-bp_session=; Max-Age=0; HttpOnly; Secure; Path=/');
        res.writeHead(204).end();
      } else if (current && !rotating && live !== 'revoked') {
        res.end(JSON.stringify({ principal, csrfToken: proof }));
      } else {
        statusDenials++;
        res.writeHead(401).end('{}');
      }
      return;
    }
    if (req.url === '/' || req.url === '/navigated') {
      res.setHeader('Content-Type', 'text/html');
      res.end('<!doctype html><script type="module" src="/e2e/portal-session-custody.browser.ts"></script>');
      return;
    }
    vite.middlewares(req, res, () => res.writeHead(404).end());
  });
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const address = server.address();
  if (!address || typeof address === 'string') throw new Error('Fixture did not bind loopback');
  return {
    url: `http://127.0.0.1:${address.port}`,
    release: () => release?.(),
    refreshes: () => refreshes,
    statusDenials: () => statusDenials,
    async close() {
      release?.();
      await vite.close();
      server.closeAllConnections();
      await new Promise<void>((done, reject) => server.close((error) => error ? reject(error) : done()));
    },
  };
}
