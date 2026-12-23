import 'reflect-metadata';
import type * as NestTesting from '@nestjs/testing';
import {
  RELEASE_ARTIFACT_MEMBER,
  type ReleaseApplicationNamespace,
} from './release-artifact.builder';
import type * as ReleaseArtifactGraph from './release-artifact-graph';

type GraphModule = typeof ReleaseArtifactGraph;

/**
 * Independent verification of feature 13 FR-003 (BP-BLUEPRINT-0160-001):
 * a module that registers no controllers in a release-restricted runtime
 * still provides and exports what other modules inject. The real AppModule
 * is loaded under NODE_ENV=production and its dependency-injection graph is
 * resolved and every provider constructed (`compile()`, no `init()`: no
 * lifecycle hook, no database connection, no listener). Placeholder,
 * non-secret configuration only, as the OpenAPI freshness export uses.
 */

const PLACEHOLDER_ENV: Readonly<Record<string, string>> = {
  NODE_ENV: 'production',
  DATABASE_URL: 'postgresql://test:test@127.0.0.1:1/test?connect_timeout=1',
  SUPABASE_URL: 'https://test.supabase.co',
  SUPABASE_INTERNAL_URL: 'https://test.supabase.co',
  SUPABASE_SERVICE_ROLE_KEY: 'di-graph-placeholder',
  SUPABASE_JWT_SECRET: 'di-graph-placeholder-secret-32-characters-long',
  ENCRYPTION_KEY: 'di-graph-placeholder-key-32-characters-long',
  EVENT_FEED_CURSOR_SECRET: 'di-graph-placeholder-cursor-secret-32ch',
  FRONTEND_URL: 'http://localhost:8080',
  API_PUBLIC_URL: 'https://brightpath-backend-delta.vercel.app',
};

describe('Feature 13 FR-003 verification: the release-restricted module graph resolves', () => {
  it('verifies the member the shipped release-artifact builder names as the backend artifact', () => {
    expect(RELEASE_ARTIFACT_MEMBER).toBe('backend');
  });

  it('compiles the real AppModule under NODE_ENV=production with every family module registering no controller', async () => {
    const previous: Record<string, string | undefined> = {};
    for (const key of Object.keys(PLACEHOLDER_ENV)) {
      previous[key] = process.env[key];
      process.env[key] = PLACEHOLDER_ENV[key];
    }
    try {
      let testing: typeof NestTesting | undefined;
      let application: ReleaseApplicationNamespace | undefined;
      let counselingControllers: readonly unknown[] | undefined;
      jest.isolateModules(() => {
        testing = jest.requireActual<typeof NestTesting>('@nestjs/testing');
        jest
          .requireActual<GraphModule>('./release-artifact-graph')
          .neutralizeEnvValidation();
        application =
          jest.requireActual<ReleaseApplicationNamespace>('../app.module');
        counselingControllers = jest.requireActual<{
          COUNSELING_CONTROLLERS: readonly unknown[];
        }>('../counseling/counseling.module').COUNSELING_CONTROLLERS;
      });
      expect(counselingControllers).toEqual([]);
      const moduleRef = await testing!.Test.createTestingModule({
        imports: [application!.AppModule],
      }).compile();
      expect(moduleRef).toBeDefined();
      await moduleRef.close();
    } finally {
      for (const key of Object.keys(PLACEHOLDER_ENV)) {
        if (previous[key] === undefined) delete process.env[key];
        else process.env[key] = previous[key];
      }
    }
  }, 600_000);
});
