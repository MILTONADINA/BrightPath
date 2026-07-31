import assert from 'node:assert/strict';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, it } from 'node:test';

const portalRoot = join(dirname(fileURLToPath(import.meta.url)), '..');
const distRoot = join(portalRoot, 'dist');
const chunksRoot = join(distRoot, 'assets', 'js');
const criticalChunkPrefixes = [
  'GradeEntry-',
  'AttendanceTracker-',
  'MarkAttendance-',
];
const MAX_PRECACHE_ENTRIES = 64;
const MAX_PRECACHE_BYTES = 3 * 1024 * 1024;

function precacheUrls(): Set<string> {
  const worker = readFileSync(join(distRoot, 'sw.js'), 'utf8');
  return new Set(
    Array.from(worker.matchAll(/\burl\s*:\s*["']([^"']+)["']/g), (match) =>
      match[1].replace(/^\//, ''),
    ),
  );
}

function criticalChunkClosure(): Set<string> {
  const chunks = readdirSync(chunksRoot);
  const roots = chunks.filter((chunk) =>
    criticalChunkPrefixes.some((prefix) => chunk.startsWith(prefix)),
  );

  for (const prefix of criticalChunkPrefixes) {
    assert.ok(
      roots.some((chunk) => chunk.startsWith(prefix)),
      `production build did not emit a ${prefix}*.js route chunk`,
    );
  }

  const closure = new Set<string>();
  const queue = [...roots];
  while (queue.length > 0) {
    const chunk = queue.pop()!;
    if (closure.has(chunk)) continue;
    closure.add(chunk);

    const source = readFileSync(join(chunksRoot, chunk), 'utf8');
    for (const match of source.matchAll(
      /(?:from|import)\s*["']\.\/([^"']+\.js)["']/g,
    )) {
      queue.push(match[1]);
    }
  }
  return closure;
}

describe('critical offline workflow precache', () => {
  it('precaches grade entry and attendance chunks with every static dependency', () => {
    const cached = precacheUrls();
    const required = Array.from(criticalChunkClosure(), (chunk) =>
      join('assets', 'js', chunk),
    );
    const missing = required.filter((url) => !cached.has(url));

    assert.deepEqual(
      missing,
      [],
      `critical first-use offline chunks missing from sw.js:\n${missing.join('\n')}`,
    );
  });

  it('keeps the generated precache bounded for low-bandwidth installs', () => {
    const cached = precacheUrls();
    const localFiles = Array.from(cached).filter((url) => {
      try {
        return statSync(join(distRoot, url)).isFile();
      } catch {
        return false;
      }
    });
    const bytes = localFiles.reduce(
      (total, url) => total + statSync(join(distRoot, url)).size,
      0,
    );

    assert.ok(
      cached.size <= MAX_PRECACHE_ENTRIES,
      `precache has ${cached.size} entries; limit is ${MAX_PRECACHE_ENTRIES}`,
    );
    assert.ok(
      bytes <= MAX_PRECACHE_BYTES,
      `precache is ${bytes} bytes; limit is ${MAX_PRECACHE_BYTES}`,
    );
  });
});
