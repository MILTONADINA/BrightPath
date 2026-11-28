import { readdirSync, readFileSync } from 'fs';
import { join, resolve } from 'path';
import type { Type } from '@nestjs/common';
import { METHOD_METADATA, PATH_METADATA } from '@nestjs/common/constants';

/**
 * Spec-only scan for a feature's FR-008 (BP-GLOBAL-AC-013) row: which of the
 * feature's controller base paths the generated client projections mention.
 * The TypeScript projection is packages/shared/src (consumed by the portal as
 * @brightpath/shared/api); the Dart projection is packages/dart-sdk/lib.
 */
const REPO_ROOT = resolve(__dirname, '..', '..', '..', '..');
export const TS_PROJECTION_ROOT = join(REPO_ROOT, 'packages', 'shared', 'src');
export const DART_PROJECTION_ROOT = join(
  REPO_ROOT,
  'packages',
  'dart-sdk',
  'lib',
);

function filesUnder(dir: string, ext: RegExp): string[] {
  const out: string[] = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const target = join(dir, entry.name);
    if (entry.isDirectory()) out.push(...filesUnder(target, ext));
    else if (ext.test(entry.name)) out.push(target);
  }
  return out;
}

function segment(value: unknown): string {
  const first = Array.isArray(value) ? (value[0] as unknown) : value;
  return typeof first === 'string' ? first.replace(/^\/+|\/+$/g, '') : '';
}

/**
 * The published OpenAPI paths of the feature's routes (`/api/v1` prefix,
 * `:param` as `{param}`), exactly as a generated client names them.
 */
export function featureApiPaths(controllers: Type<unknown>[]): string[] {
  const paths = new Set<string>();
  for (const controller of controllers) {
    const base = segment(Reflect.getMetadata(PATH_METADATA, controller));
    const proto = controller.prototype as Record<string, unknown>;
    for (const name of Object.getOwnPropertyNames(proto)) {
      const handler = proto[name];
      if (typeof handler !== 'function') continue;
      if (Reflect.getMetadata(METHOD_METADATA, handler) === undefined) continue;
      const route = segment(Reflect.getMetadata(PATH_METADATA, handler));
      const joined = ['api/v1', base, route].filter((p) => p.length > 0);
      paths.add(`/${joined.join('/')}`.replace(/:(\w+)/g, '{$1}'));
    }
  }
  return [...paths].sort();
}

/** The needles (API paths) that a projection's source files mention. */
export function projectionMentions(
  root: string,
  needles: readonly string[],
): string[] {
  const text = filesUnder(root, /\.(ts|dart)$/)
    .map((f) => readFileSync(f, 'utf8'))
    .join('\n');
  return needles.filter((needle) => text.includes(needle));
}
