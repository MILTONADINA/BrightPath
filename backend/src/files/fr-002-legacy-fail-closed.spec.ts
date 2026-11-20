import { ExecutionContext } from '@nestjs/common';
import { LegacyFilePathGuard } from '../common/guards/legacy-file-path.guard';
import { LEGACY_FILE_PATH_KEY } from '../common/decorators/legacy-file-path.decorator';
import { DomainException, ErrorCode, ERROR_STATUS_MAP } from '../common/errors';
import { StorageController } from '../storage/storage.controller';
import {
  assertBucketsPrivate,
  bucketPolicy,
  FILE_BUCKET_POLICIES,
  findNonPrivateBuckets,
} from './file-bucket-policy.helper';

/** FR-002: typed per-path RELEASE.OPERATION.DISABLED 404, flag-proof, private buckets. */
describe('FR-002 legacy paths fail closed with a typed outcome', () => {
  const ctx = {} as ExecutionContext;
  const saved = { ...process.env };
  afterEach(() => {
    process.env = { ...saved };
  });

  it('BP-BLUEPRINT-0399-001 FR-002 denies with a typed 404 RELEASE.OPERATION.DISABLED', () => {
    let thrown: unknown;
    try {
      new LegacyFilePathGuard().canActivate();
    } catch (e) {
      thrown = e;
    }
    expect(thrown).toBeInstanceOf(DomainException);
    const ex = thrown as DomainException;
    expect(ex.code).toBe('RELEASE.OPERATION.DISABLED');
    expect(ex.getStatus()).toBe(404);
    expect(ERROR_STATUS_MAP[ErrorCode.RELEASE_OPERATION_DISABLED]).toBe(404);
    expect(ex.details).toEqual({ lifecycle: 'FILE.LIFECYCLE.REQUIRED' });
  });

  it.each([
    ['test', {}],
    ['development', { FILE_LEGACY_UPLOAD_ENABLED: 'true' }],
    ['production', { ENABLE_LEGACY_FILES: '1', VERCEL: '0' }],
  ])('is not re-enabled by NODE_ENV=%s or a feature flag', (nodeEnv, flags) => {
    Object.assign(process.env, flags, { NODE_ENV: nodeEnv });
    expect(() => new LegacyFilePathGuard().canActivate()).toThrow(
      DomainException,
    );
    void ctx;
  });

  it('BP-BLUEPRINT-0399-001 FR-002 marks every storage handler as a closed legacy path', () => {
    const proto = StorageController.prototype as unknown as Record<
      string,
      object
    >;
    for (const name of ['upload', 'download', 'createSignedUrl']) {
      expect(Reflect.getMetadata(LEGACY_FILE_PATH_KEY, proto[name])).toBe(true);
      const guards: unknown[] =
        Reflect.getMetadata('__guards__', proto[name]) ?? [];
      expect(guards).toContain(LegacyFilePathGuard);
    }
  });

  it('BP-BLUEPRINT-0399-001 FR-002 declares every file bucket private; only staging is client-writable', () => {
    expect(FILE_BUCKET_POLICIES.every((b) => b.isPublic === false)).toBe(true);
    expect(bucketPolicy('shared-resources')?.isPublic).toBe(false);
    expect(bucketPolicy('student-photos')?.isPublic).toBe(false);
    const writable = FILE_BUCKET_POLICIES.filter((b) => b.clientWritable);
    expect(writable.map((b) => b.role)).toEqual(['staging']);
    expect(bucketPolicy('file-promoted')?.clientWritable).toBe(false);
  });

  it('BP-BLUEPRINT-0399-001 FR-002 refuses to operate when a known bucket is observed public or unspecified', () => {
    expect(findNonPrivateBuckets([{ name: 'uploads', public: false }])).toEqual(
      [],
    );
    expect(
      findNonPrivateBuckets([
        { name: 'shared-resources', public: true },
        { name: 'student-photos' },
        { name: 'unrelated', public: true },
      ]),
    ).toEqual(['shared-resources', 'student-photos']);
    expect(() =>
      assertBucketsPrivate([{ name: 'student-photos', public: true }]),
    ).toThrow(DomainException);
  });
});
