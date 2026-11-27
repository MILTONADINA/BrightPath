import { promises as fs } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import {
  MAX_MANIFEST_BYTES,
  RELEASE_MANIFEST_PATH_ENV,
  RELEASE_MANIFEST_PIN_ENV,
  fileManifestSource,
  loadReleaseReadiness,
} from './platform-release-readiness.helper';

describe('fileManifestSource', () => {
  let dir: string;
  beforeAll(async () => {
    dir = await fs.mkdtemp(join(tmpdir(), 'fx4-manifest-'));
  });
  afterAll(async () => {
    await fs.rm(dir, { recursive: true, force: true });
  });

  const envFor = (path?: string, pin?: string) => ({
    [RELEASE_MANIFEST_PATH_ENV]: path,
    [RELEASE_MANIFEST_PIN_ENV]: pin,
  });

  it('an unconfigured path yields a null reader and carries the trimmed pin', async () => {
    const src = fileManifestSource(envFor(undefined, '  abc123  '));
    if (src === 'path_invalid') throw new Error('unexpected');
    await expect(src.readBytes()).resolves.toBeNull();
    expect(src.pinnedDigest).toBe('abc123');
    const blank = fileManifestSource(envFor('   ', '   '));
    if (blank === 'path_invalid') throw new Error('unexpected');
    expect(blank.pinnedDigest).toBeUndefined();
  });

  it.each([
    ['relative/manifest.json'],
    ['/abs/manifest.txt'],
    ['/abs/ma\0nifest.json'],
  ])('rejects an unsafe path %s', (p) => {
    expect(fileManifestSource(envFor(p))).toBe('path_invalid');
  });

  it('reads the file bytes, treats a missing file as null, and rejects a directory', async () => {
    const file = join(dir, 'manifest.json');
    await fs.writeFile(file, '{"a":1}');
    const src = fileManifestSource(envFor(file));
    if (src === 'path_invalid') throw new Error('unexpected');
    await expect(src.readBytes()).resolves.toEqual(Buffer.from('{"a":1}'));

    const missing = fileManifestSource(envFor(join(dir, 'missing.json')));
    if (missing === 'path_invalid') throw new Error('unexpected');
    await expect(missing.readBytes()).resolves.toBeNull();

    await fs.mkdir(join(dir, 'dir.json'));
    const asDir = fileManifestSource(envFor(join(dir, 'dir.json')));
    if (asDir === 'path_invalid') throw new Error('unexpected');
    await expect(asDir.readBytes()).rejects.toThrow('not a file');
  });

  it('returns an over-limit sentinel for an oversized file instead of reading it', async () => {
    const big = join(dir, 'big.json');
    await fs.writeFile(big, Buffer.alloc(MAX_MANIFEST_BYTES + 10, 0x20));
    const src = fileManifestSource(envFor(big));
    if (src === 'path_invalid') throw new Error('unexpected');
    const bytes = await src.readBytes();
    expect(bytes?.length).toBe(MAX_MANIFEST_BYTES + 1);
  });
});

describe('loadReleaseReadiness', () => {
  it('reports an error for an invalid path, an unreadable file and an oversized manifest', async () => {
    expect((await loadReleaseReadiness('path_invalid')).state).toBe('error');
    const unreadable = await loadReleaseReadiness({
      readBytes: () => Promise.reject(new Error('io')),
    });
    expect(unreadable.state).toBe('error');
    expect(JSON.stringify(unreadable)).toContain('manifest_unreadable');
    const tooLarge = await loadReleaseReadiness({
      readBytes: () => Promise.resolve(Buffer.alloc(MAX_MANIFEST_BYTES + 1)),
    });
    expect(tooLarge.state).toBe('error');
  });
});
