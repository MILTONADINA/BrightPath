/**
 * Feature 35 FR-013 / US-35.5 - GET /platform/release/readiness.
 * Covers the screen states the spec names: empty ("no admitted set"), error
 * (typed reason, including a substituted member), denied (403 for
 * non-operators) and the read-only contract (no write route).
 */
import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  INestApplication,
  RequestMethod,
} from '@nestjs/common';
import { METHOD_METADATA, PATH_METADATA } from '@nestjs/common/constants';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { ROLES_KEY, UserRole } from '../auth/roles.decorator';
import {
  REQUIRED_MEMBER_KINDS,
  type ManifestMember,
  type ReleaseArtifactManifest,
  manifestDigest,
} from '../common/release-artifact-set.helper';
import { PlatformReleaseReadinessController } from './platform-release-readiness.controller';
import {
  PlatformReleaseReadinessReader,
  RELEASE_MANIFEST_SCHEMA,
  type ReleaseReadinessResult,
  emptyReadiness,
  evaluateReleaseManifestBytes,
} from './platform-release-readiness.helper';

const TREE = 'a'.repeat(40);
const d = (c: string) => `sha256:${c.repeat(64)}`;

function manifest(digest = d('c')): ReleaseArtifactManifest {
  const members: ManifestMember[] = REQUIRED_MEMBER_KINDS.map((kind) =>
    kind === 'android_binary' || kind === 'ios_binary'
      ? { kind, naReceipt: 'N/A:FIRST_SCHOOL_PORTAL_V1-native' }
      : {
          kind,
          name: `${kind}-main`,
          mediaType: 'application/octet-stream',
          digest,
          provenance: {
            sourceTreeHash: TREE,
            builder: 'ci-attested-builder',
            receiptRef: `receipts/${kind}.json`,
          },
          compatibility: { min: '1.0.0', max: '1.9.0' },
          environment: 'staging',
        },
  );
  return {
    environment: 'staging',
    treeHash: TREE,
    catalogueDigest: d('b'),
    members,
  };
}

const envelope = (m: ReleaseArtifactManifest, digest = manifestDigest(m)) =>
  Buffer.from(
    JSON.stringify({
      schema: RELEASE_MANIFEST_SCHEMA,
      manifestDigest: digest,
      manifest: m,
    }),
  );

class RoleCheck implements CanActivate {
  static role: string | null = UserRole.PLATFORM_ADMIN;
  canActivate(_ctx: ExecutionContext): boolean {
    if (RoleCheck.role !== UserRole.PLATFORM_ADMIN) {
      throw new ForbiddenException('Insufficient permissions');
    }
    return true;
  }
}

describe('FR-013 / US-35.5 PlatformReleaseReadinessController', () => {
  let app: INestApplication;
  let result: ReleaseReadinessResult;
  const reader = { read: jest.fn(() => Promise.resolve(result)) };

  beforeEach(async () => {
    RoleCheck.role = UserRole.PLATFORM_ADMIN;
    result = emptyReadiness();
    const module = await Test.createTestingModule({
      controllers: [PlatformReleaseReadinessController],
      providers: [
        { provide: PlatformReleaseReadinessReader, useValue: reader },
      ],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useClass(RoleCheck)
      .compile();
    app = module.createNestApplication();
    await app.init();
  });

  afterEach(async () => {
    await app.close();
    jest.clearAllMocks();
  });

  it('publishes exactly one read-only GET route (no write path)', () => {
    const proto =
      PlatformReleaseReadinessController.prototype as unknown as Record<
        string,
        unknown
      >;
    const routes = Object.getOwnPropertyNames(proto).flatMap((name) => {
      const h = proto[name];
      if (name === 'constructor' || typeof h !== 'function') return [];
      return [
        {
          method: Reflect.getMetadata(METHOD_METADATA, h) as RequestMethod,
          path: Reflect.getMetadata(PATH_METADATA, h) as string,
        },
      ];
    });
    expect(routes).toEqual([{ method: RequestMethod.GET, path: 'readiness' }]);
    expect(
      Reflect.getMetadata(PATH_METADATA, PlatformReleaseReadinessController),
    ).toBe('platform/release');
  });

  it('is PLATFORM_ADMIN only and carries a per-route throttle override', () => {
    const h = PlatformReleaseReadinessController.prototype.getReadiness;
    expect(Reflect.getMetadata(ROLES_KEY, h)).toEqual([
      UserRole.PLATFORM_ADMIN,
    ]);
    expect(Reflect.getMetadata('THROTTLER:LIMITshort', h)).toBe(2);
    expect(Reflect.getMetadata('THROTTLER:LIMITmedium', h)).toBe(10);
    expect(Reflect.getMetadata('THROTTLER:LIMITlong', h)).toBe(30);
  });

  it('denied: a non-operator gets 403 and the manifest is never read', async () => {
    RoleCheck.role = UserRole.ADMIN;
    await request(app.getHttpServer())
      .get('/platform/release/readiness')
      .expect(403);
    expect(reader.read).not.toHaveBeenCalled();
  });

  it('empty: no manifest answers "no admitted set" with authority down', async () => {
    const res = await request(app.getHttpServer())
      .get('/platform/release/readiness')
      .expect(200);
    expect(res.body).toMatchObject({
      state: 'empty',
      message: 'no admitted set',
      releaseAuthority: 'down',
      members: [],
      manifest: null,
      error: null,
    });
    expect(res.headers['cache-control']).toBe('no-store');
  });

  it('error: a substituted member is refused with a typed reason and no table', async () => {
    const original = manifest();
    result = evaluateReleaseManifestBytes(
      envelope(manifest(d('e')), manifestDigest(original)),
    );
    const res = await request(app.getHttpServer())
      .get('/platform/release/readiness')
      .expect(200);
    expect(res.body.state).toBe('error');
    expect(res.body.error).toMatchObject({
      reason: 'artifact_member_substituted',
      code: 'RELEASE.ARTIFACT.SUBSTITUTED',
    });
    expect(res.body.members).toEqual([]);
    expect(res.body.manifest).toBeNull();
  });

  it('ready: returns the member table with digests, status and N/A receipts', async () => {
    result = evaluateReleaseManifestBytes(envelope(manifest()));
    const res = await request(app.getHttpServer())
      .get('/platform/release/readiness')
      .expect(200);
    expect(res.body.state).toBe('ready');
    expect(res.body.manifest).toMatchObject({
      treeHash: TREE,
      signatureState: 'unverified',
      admission: 'not_admitted',
    });
    expect(res.body.members).toHaveLength(REQUIRED_MEMBER_KINDS.length);
    expect(
      res.body.members.filter(
        (m: { status: string }) => m.status === 'not_applicable',
      ),
    ).toHaveLength(2);
    expect(JSON.stringify(res.body)).not.toMatch(
      /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/i,
    );
  });

  it('read-only: POST, PUT and DELETE are not routed', async () => {
    const server = app.getHttpServer();
    await request(server).post('/platform/release/readiness').expect(404);
    await request(server).put('/platform/release/readiness').expect(404);
    await request(server).delete('/platform/release/readiness').expect(404);
  });
});
