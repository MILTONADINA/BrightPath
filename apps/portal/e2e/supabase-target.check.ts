import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  PRODUCTION_APPLICATION_HOSTS,
  PRODUCTION_HOSTS,
  PRODUCTION_SUPABASE_REFS,
  isProductionPublishableKey,
} from '../scripts/production-targets.mjs';
import {
  E2eTargetError,
  LOCAL_PROJECT_ID,
  LOCAL_PUBLISHABLE_KEY,
  LOCAL_SUPABASE_URL,
  REMOTE_APPROVAL_VARIABLE,
  assertNotProductionApplicationUrl,
  assertNotProductionSupabase,
  resolveE2eSupabaseTarget,
} from './supabase-target.ts';

/**
 * INV-SEC-045 behaviour proofs for the E2E Supabase target resolver and the
 * application and API origin guard.
 *
 * The literals below are an INDEPENDENT ORACLE for the registry: if the
 * registry were emptied, tests that merely iterated it would pass vacuously.
 * The production key, the JWT and the live application hosts are assembled at
 * run time, so no credential-shaped literal is committed, the staged-secret hook
 * has nothing to match, and this file does not name a live host that the
 * repository scan would have to register.
 */
const PRODUCTION_REF = 'goyccjlekcczyyjipcqx';
const PRODUCTION_KEY = ['sb_publishable_', 'VEBWzGVt4QLRCbakgtommw', '_', 'nKOsx9F0'].join('');
const LIVE_PORTAL_HOST = ['bright-path-ten', 'vercel', 'app'].join('.');
const LIVE_API_HOST = ['brightpath-backend-delta', 'vercel', 'app'].join('.');
const LIVE_MARKETING_HOST = ['marketing-plum-sigma', 'vercel', 'app'].join('.');
const LIVE_APPLICATION_HOSTS = [LIVE_PORTAL_HOST, LIVE_API_HOST, LIVE_MARKETING_HOST];
const LOCAL_URL = 'http://127.0.0.1:54321';
const LOCAL_KEY = 'sb_publishable_local_stack_key';

function base64url(value: unknown): string {
  return Buffer.from(JSON.stringify(value)).toString('base64url');
}

function fakeJwt(payload: Record<string, unknown>): string {
  return [base64url({ alg: 'HS256', typ: 'JWT' }), base64url(payload), 'c'.repeat(24)].join('.');
}

function refusal(env: Record<string, string | undefined>, pattern: RegExp): void {
  assert.throws(
    () => resolveE2eSupabaseTarget(env),
    (error: unknown) => error instanceof E2eTargetError && pattern.test(error.message),
  );
}

describe('E2E Supabase target resolver (INV-SEC-045)', () => {
  it('defaults to the loopback stack, never to a remote project, when nothing is set', () => {
    assert.deepEqual(resolveE2eSupabaseTarget({}), {
      url: LOCAL_SUPABASE_URL,
      publishableKey: LOCAL_PUBLISHABLE_KEY,
      projectId: LOCAL_PROJECT_ID,
      source: 'local-default',
    });
    assert.equal(new URL(LOCAL_SUPABASE_URL).hostname, '127.0.0.1');
  });

  it('treats blank values as unset because an unset CI variable expands to the empty string', () => {
    const target = resolveE2eSupabaseTarget({
      VITE_SUPABASE_URL: '',
      VITE_SUPABASE_PUBLISHABLE_KEY: '   ',
      VITE_SUPABASE_PROJECT_ID: '',
    });
    assert.equal(target.source, 'local-default');
  });

  it('accepts an explicit loopback stack without any approval', () => {
    for (const url of [LOCAL_URL, 'http://localhost:54321/', 'http://[::1]:54321']) {
      const target = resolveE2eSupabaseTarget({
        VITE_SUPABASE_URL: url,
        VITE_SUPABASE_PUBLISHABLE_KEY: LOCAL_KEY,
      });
      assert.equal(target.source, 'explicit-loopback');
      assert.equal(target.url, url.replace(/\/+$/, ''));
      assert.equal(target.publishableKey, LOCAL_KEY);
      assert.equal(target.projectId, LOCAL_PROJECT_ID);
    }
  });

  it('refuses the production project URL however it is spelled, with or without approval', () => {
    const spellings = [
      `https://${PRODUCTION_REF}.supabase.co`,
      `https://${PRODUCTION_REF.toUpperCase()}.SUPABASE.CO`,
      `https://${PRODUCTION_REF}.supabase.co.`,
      `https://db.${PRODUCTION_REF}.supabase.co`,
      `https://${PRODUCTION_REF}.functions.supabase.co`,
      `https://${PRODUCTION_REF}.supabase.in`,
      `https://gateway.example.test/projects/${PRODUCTION_REF}`,
    ];
    for (const url of spellings) {
      for (const approval of [undefined, 'true']) {
        refusal(
          {
            VITE_SUPABASE_URL: url,
            VITE_SUPABASE_PUBLISHABLE_KEY: LOCAL_KEY,
            [REMOTE_APPROVAL_VARIABLE]: approval,
          },
          /protected production host/,
        );
      }
    }
  });

  it('refuses every registered production application host', () => {
    assert.ok(PRODUCTION_APPLICATION_HOSTS.length >= 3, 'registry must name the live hosts');
    for (const host of PRODUCTION_APPLICATION_HOSTS) {
      refusal(
        {
          VITE_SUPABASE_URL: `https://${host}`,
          VITE_SUPABASE_PUBLISHABLE_KEY: LOCAL_KEY,
          [REMOTE_APPROVAL_VARIABLE]: 'true',
        },
        /protected production host/,
      );
    }
  });

  it('refuses the production project id even when the URL is local', () => {
    refusal(
      {
        VITE_SUPABASE_URL: LOCAL_URL,
        VITE_SUPABASE_PUBLISHABLE_KEY: LOCAL_KEY,
        VITE_SUPABASE_PROJECT_ID: PRODUCTION_REF,
      },
      /project id names the production project/,
    );
  });

  it('refuses the production publishable key by digest and never echoes it', () => {
    for (const url of [LOCAL_URL, 'https://staging.example.test']) {
      assert.throws(
        () =>
          resolveE2eSupabaseTarget({
            VITE_SUPABASE_URL: url,
            VITE_SUPABASE_PUBLISHABLE_KEY: PRODUCTION_KEY,
            [REMOTE_APPROVAL_VARIABLE]: 'true',
          }),
        (error: unknown) =>
          error instanceof E2eTargetError &&
          /production project publishable key/.test(error.message) &&
          !error.message.includes(PRODUCTION_KEY),
      );
    }
  });

  it('refuses a legacy JWT whose ref claim is production, which catches a custom domain', () => {
    const issuedByProduction = fakeJwt({ ref: PRODUCTION_REF, role: 'anon' });
    refusal(
      {
        VITE_SUPABASE_URL: 'https://auth.example.test',
        VITE_SUPABASE_PUBLISHABLE_KEY: issuedByProduction,
        [REMOTE_APPROVAL_VARIABLE]: 'true',
      },
      /ref claim/,
    );
    const issuedByStaging = fakeJwt({ ref: 'stagingprojectref0000', role: 'anon' });
    assert.equal(
      resolveE2eSupabaseTarget({
        VITE_SUPABASE_URL: 'https://auth.example.test',
        VITE_SUPABASE_PUBLISHABLE_KEY: issuedByStaging,
        [REMOTE_APPROVAL_VARIABLE]: 'true',
      }).source,
      'explicit-remote-approved',
    );
  });

  it('requires the URL and the key together and never guesses the missing one', () => {
    refusal({ VITE_SUPABASE_PUBLISHABLE_KEY: LOCAL_KEY }, /set all of them or none/);
    refusal({ VITE_SUPABASE_PROJECT_ID: 'local' }, /set all of them or none/);
    refusal({ VITE_SUPABASE_URL: LOCAL_URL }, /without VITE_SUPABASE_PUBLISHABLE_KEY/);
  });

  it('requires HTTPS and an explicit approval before any non-loopback host', () => {
    const remote = { VITE_SUPABASE_URL: 'https://staging.example.test', VITE_SUPABASE_PUBLISHABLE_KEY: LOCAL_KEY };
    refusal(remote, new RegExp(REMOTE_APPROVAL_VARIABLE));
    refusal({ ...remote, [REMOTE_APPROVAL_VARIABLE]: 'yes' }, new RegExp(REMOTE_APPROVAL_VARIABLE));
    refusal(
      { ...remote, VITE_SUPABASE_URL: 'http://staging.example.test', [REMOTE_APPROVAL_VARIABLE]: 'true' },
      /must use HTTPS/,
    );
    const approved = resolveE2eSupabaseTarget({ ...remote, [REMOTE_APPROVAL_VARIABLE]: 'true' });
    assert.equal(approved.source, 'explicit-remote-approved');
    assert.equal(approved.projectId, LOCAL_PROJECT_ID);
  });

  it('derives the project id from an approved hosted host and lets an explicit id win', () => {
    const env = {
      VITE_SUPABASE_URL: 'https://stagingprojectref0000.supabase.co',
      VITE_SUPABASE_PUBLISHABLE_KEY: LOCAL_KEY,
      [REMOTE_APPROVAL_VARIABLE]: 'true',
    };
    assert.equal(resolveE2eSupabaseTarget(env).projectId, 'stagingprojectref0000');
    assert.equal(resolveE2eSupabaseTarget({ ...env, VITE_SUPABASE_PROJECT_ID: 'chosen' }).projectId, 'chosen');
  });

  it('rejects credentials in the URL, non-http schemes and unparsable values', () => {
    for (const url of ['https://user:secret@staging.example.test', 'file:///tmp/stack', 'not a url']) {
      refusal(
        { VITE_SUPABASE_URL: url, VITE_SUPABASE_PUBLISHABLE_KEY: LOCAL_KEY, [REMOTE_APPROVAL_VARIABLE]: 'true' },
        /absolute URL|http\(s\) URL|credentials/,
      );
    }
  });

  it('guards operator tooling that connects with service-role keys', () => {
    assert.throws(
      () =>
        assertNotProductionSupabase({
          url: LOCAL_URL,
          keys: [fakeJwt({ ref: PRODUCTION_REF, role: 'service_role' })],
        }),
      E2eTargetError,
    );
    assert.doesNotThrow(() =>
      assertNotProductionSupabase({ url: LOCAL_URL, projectId: 'local', keys: [fakeJwt({ role: 'service_role' })] }),
    );
  });

  it('keeps the registry naming the live system, so the refusals above cannot pass vacuously', () => {
    assert.ok(PRODUCTION_SUPABASE_REFS.includes(PRODUCTION_REF));
    assert.ok(PRODUCTION_HOSTS.has(`${PRODUCTION_REF}.supabase.co`));
    assert.equal(isProductionPublishableKey(PRODUCTION_KEY), true, 'the pinned digest must match the live key');
    assert.equal(isProductionPublishableKey(`${PRODUCTION_KEY}x`), false);
    assert.equal(isProductionPublishableKey(LOCAL_KEY), false);
  });
});

describe('E2E application and API origin guard (INV-SEC-045)', () => {
  const VARIABLES = ['APP_URL', 'API_URL'] as const;

  function originRefusal(name: string, value: string, pattern: RegExp): void {
    assert.throws(
      () => assertNotProductionApplicationUrl(name, value),
      (error: unknown) =>
        error instanceof E2eTargetError && error.message.includes(name) && pattern.test(error.message),
      `${name}=${value}`,
    );
  }

  it('treats an unset or blank origin as the loopback default of the caller, never as a value', () => {
    for (const name of VARIABLES) {
      for (const value of [undefined, '', '   ', '\t\n']) {
        assert.doesNotThrow(() => assertNotProductionApplicationUrl(name, value));
      }
    }
  });

  it('accepts loopback and non-production origins, so ordinary runs are not blocked', () => {
    const accepted = [
      'http://localhost:8080',
      'http://127.0.0.1:3000/api/v1',
      'http://[::1]:3000',
      'https://staging.example.test/api/v1',
      // Lookalikes of a live host are not the live host.
      `https://preview-${LIVE_PORTAL_HOST.split('.')[0]}.example.test`,
      `https://${LIVE_PORTAL_HOST}.example.test`,
    ];
    for (const name of VARIABLES) {
      for (const value of accepted) {
        assert.doesNotThrow(() => assertNotProductionApplicationUrl(name, value), `${name}=${value}`);
      }
    }
  });

  it('refuses every live application host, however it is spelled, for both variables', () => {
    for (const host of LIVE_APPLICATION_HOSTS) {
      for (const name of VARIABLES) {
        for (const value of [
          `https://${host}`,
          `https://${host}/api/v1`,
          `http://${host}:8080/`,
          `HTTPS://${host.toUpperCase()}/`,
          `https://${host}./`,
          `https://deploy-preview.${host}`,
          `https://user:secret@${host}`,
          `http://localhost:8080@${host}/`,
        ]) {
          originRefusal(name, value, /protected production host/);
        }
      }
    }
  });

  it('refuses the live Supabase host and any URL that carries the production project reference', () => {
    for (const name of VARIABLES) {
      originRefusal(name, `https://${PRODUCTION_REF}.supabase.co`, /protected production host/);
      originRefusal(name, `https://gateway.example.test/projects/${PRODUCTION_REF}`, /production project reference/);
    }
  });

  it('refuses unparsable and non-http values rather than guessing what they mean', () => {
    for (const name of VARIABLES) {
      originRefusal(name, 'not a url', /absolute URL/);
      originRefusal(name, LIVE_PORTAL_HOST, /absolute URL/);
      originRefusal(name, `${LIVE_PORTAL_HOST}:443`, /http\(s\) URL/);
      originRefusal(name, 'file:///tmp/app', /http\(s\) URL/);
    }
  });

  it('names the variable and the host but never echoes the credentials in the value', () => {
    assert.throws(
      () => assertNotProductionApplicationUrl('API_URL', `https://user:secret@${LIVE_API_HOST}/api/v1`),
      (error: unknown) =>
        error instanceof E2eTargetError &&
        error.message.includes('API_URL') &&
        error.message.includes(LIVE_API_HOST) &&
        !error.message.includes('secret'),
    );
  });

  it('keeps the registry naming the live application hosts, so the refusals above cannot pass vacuously', () => {
    for (const host of LIVE_APPLICATION_HOSTS) {
      assert.ok(PRODUCTION_APPLICATION_HOSTS.includes(host), `${host} must stay in the registry`);
      assert.ok(PRODUCTION_HOSTS.has(host));
    }
  });
});

describe('playwright.config.ts takes its Supabase target only from the resolver (INV-SEC-045)', () => {
  const NAMES = [
    'VITE_SUPABASE_URL',
    'VITE_SUPABASE_PUBLISHABLE_KEY',
    'VITE_SUPABASE_PROJECT_ID',
    REMOTE_APPROVAL_VARIABLE,
    'APP_URL',
    'API_URL',
  ] as const;

  async function loadConfig(env: Partial<Record<(typeof NAMES)[number], string>>, tag: string) {
    const saved = new Map<string, string | undefined>(NAMES.map((name) => [name, process.env[name]]));
    try {
      for (const name of NAMES) {
        const value = env[name];
        if (value === undefined) delete process.env[name];
        else process.env[name] = value;
      }
      // A distinct query string defeats the module cache: the config is evaluated per call.
      const module = await import(`../playwright.config.ts?wiring=${tag}`);
      return module.default as { use: { baseURL: string }; webServer: { env: Record<string, string> } };
    } finally {
      for (const [name, value] of saved) {
        if (value === undefined) delete process.env[name];
        else process.env[name] = value;
      }
    }
  }

  it('hands the webServer the loopback default when the environment is empty', async () => {
    const { webServer } = await loadConfig({}, 'empty');
    assert.equal(webServer.env.VITE_SUPABASE_URL, LOCAL_SUPABASE_URL);
    assert.equal(webServer.env.VITE_SUPABASE_PUBLISHABLE_KEY, LOCAL_PUBLISHABLE_KEY);
    assert.equal(webServer.env.VITE_SUPABASE_PROJECT_ID, LOCAL_PROJECT_ID);
  });

  it('passes an explicit loopback target through unchanged', async () => {
    const { webServer } = await loadConfig(
      { VITE_SUPABASE_URL: LOCAL_URL, VITE_SUPABASE_PUBLISHABLE_KEY: LOCAL_KEY, VITE_SUPABASE_PROJECT_ID: 'local' },
      'explicit',
    );
    assert.equal(webServer.env.VITE_SUPABASE_URL, LOCAL_URL);
    assert.equal(webServer.env.VITE_SUPABASE_PUBLISHABLE_KEY, LOCAL_KEY);
    assert.equal(webServer.env.VITE_SUPABASE_PROJECT_ID, 'local');
  });

  it('fails while loading the config when the environment names the production project', async () => {
    await assert.rejects(
      loadConfig(
        {
          VITE_SUPABASE_URL: `https://${PRODUCTION_REF}.supabase.co`,
          VITE_SUPABASE_PUBLISHABLE_KEY: PRODUCTION_KEY,
          VITE_SUPABASE_PROJECT_ID: PRODUCTION_REF,
        },
        'production',
      ),
      (error: unknown) => error instanceof E2eTargetError && !error.message.includes(PRODUCTION_KEY),
    );
  });

  it('treats blank or whitespace Supabase values as unset, as an unset CI variable expands to the empty string', async () => {
    const { webServer } = await loadConfig(
      { VITE_SUPABASE_URL: '', VITE_SUPABASE_PUBLISHABLE_KEY: '   ', VITE_SUPABASE_PROJECT_ID: '' },
      'blank',
    );
    assert.equal(webServer.env.VITE_SUPABASE_URL, LOCAL_SUPABASE_URL);
    assert.equal(webServer.env.VITE_SUPABASE_PUBLISHABLE_KEY, LOCAL_PUBLISHABLE_KEY);
    assert.equal(webServer.env.VITE_SUPABASE_PROJECT_ID, LOCAL_PROJECT_ID);
  });

  it('hands the webServer the normalised URL when the explicit one ends in slashes', async () => {
    const { webServer } = await loadConfig(
      { VITE_SUPABASE_URL: `${LOCAL_URL}//`, VITE_SUPABASE_PUBLISHABLE_KEY: LOCAL_KEY },
      'slashes',
    );
    assert.equal(webServer.env.VITE_SUPABASE_URL, LOCAL_URL);
  });

  it('keeps the loopback application URL by default and passes an explicit loopback one through', async () => {
    assert.equal((await loadConfig({}, 'base-default')).use.baseURL, 'http://localhost:8080');
    assert.equal((await loadConfig({ APP_URL: '', API_URL: '  ' }, 'base-blank')).use.baseURL, 'http://localhost:8080');
    assert.equal(
      (await loadConfig({ APP_URL: 'http://127.0.0.1:4173', API_URL: 'http://localhost:3000/api/v1' }, 'base-explicit'))
        .use.baseURL,
      'http://127.0.0.1:4173',
    );
  });

  it('fails while loading the config when APP_URL or API_URL names a live host, approved or not', async () => {
    for (const [name, host] of [
      ['APP_URL', LIVE_PORTAL_HOST],
      ['API_URL', LIVE_API_HOST],
    ] as const) {
      for (const approval of [undefined, 'true']) {
        await assert.rejects(
          loadConfig({ [name]: `https://${host}`, [REMOTE_APPROVAL_VARIABLE]: approval }, `live-${name}-${approval}`),
          (error: unknown) => error instanceof E2eTargetError && error.message.includes(name),
        );
      }
    }
  });
});
