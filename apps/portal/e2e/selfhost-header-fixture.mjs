import { createServer } from 'node:http';
import { readFileSync, existsSync, statSync, mkdtempSync, rmSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { resolve, extname } from 'node:path';
import { ROOT, SELFHOST_TARGET, portalHeaders } from '../../../scripts/selfhost-portal-policy.mjs';

// Separately authorized, loopback-only fixture. Target enforcement is a browser
// trial, NOT promotion of either checked-in step-5 host or deployed evidence.
export async function startHeaderFixture(host) {
  const headers = portalHeaders(readFileSync(resolve(ROOT, host), 'utf8'));
  const dist = resolve(ROOT, 'apps/portal/dist');
  // Each self-host browser run owns its style build rather than depending on a
  // manual command or Playwright's cleaned test-results tree.
  const styleDist = mkdtempSync(resolve(tmpdir(), 'bp-job-selfhost-styles-'));
  try {
    execFileSync(
      process.execPath,
      [
        resolve(ROOT, 'apps/portal/node_modules/vite/bin/vite.js'),
        'build',
        '--config',
        'e2e/fixtures/selfhost-styles/vite.config.ts',
        '--outDir',
        styleDist,
      ],
      { cwd: resolve(ROOT, 'apps/portal'), stdio: 'pipe' }
    );
  } catch (error) {
    rmSync(styleDist, { recursive: true, force: true });
    throw error;
  }
  const mime = {
    '.html': 'text/html',
    '.js': 'text/javascript',
    '.css': 'text/css',
    '.json': 'application/json',
    '.png': 'image/png',
    '.svg': 'image/svg+xml',
  };
  const server = createServer((req, res) => {
    const url = new URL(req.url, 'http://127.0.0.1');
    if (url.pathname.startsWith('/api/')) {
      // No upstream: anonymous bootstrap is explicitly refused in this fixture.
      res.writeHead(401, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
      res.end(JSON.stringify({ message: 'Unauthorized', statusCode: 401 }));
      return;
    }
    const observed = { ...headers, 'x-content-type-options': 'nosniff', 'x-frame-options': 'DENY' };
    if (url.searchParams.get('policy') !== 'step5') {
      observed['content-security-policy'] = SELFHOST_TARGET;
      delete observed['content-security-policy-report-only'];
    }
    const isStyleFixture = url.pathname.startsWith('/__style-fixture/');
    const root = isStyleFixture ? styleDist : dist;
    const pathname = isStyleFixture ? url.pathname.slice('/__style-fixture'.length) : url.pathname;
    let path = resolve(root, `.${decodeURIComponent(pathname)}`);
    if (!path.startsWith(`${root}/`)) path = resolve(root, 'index.html');
    if (existsSync(path) && statSync(path).isDirectory()) path = resolve(path, 'index.html');
    if (!existsSync(path)) path = resolve(root, 'index.html');
    res.writeHead(200, {
      ...observed,
      'Content-Type': mime[extname(path)] ?? 'application/octet-stream',
      'Cache-Control': 'no-cache',
    });
    res.end(readFileSync(path));
  });
  await new Promise((done) => server.listen(0, '127.0.0.1', done));
  const address = server.address();
  if (!address || typeof address === 'string') throw new Error('fixture did not bind loopback');
  return {
    url: `http://127.0.0.1:${address.port}`,
    close: () =>
      new Promise((done, reject) => {
        server.closeAllConnections();
        server.close((error) => {
          rmSync(styleDist, { recursive: true, force: true });
          if (error) reject(error);
          else done();
        });
      }),
  };
}
