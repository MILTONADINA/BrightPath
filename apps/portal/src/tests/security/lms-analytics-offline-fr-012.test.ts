// INV-VERIFY-024-CLASS: Enumerates every analytics, cue, recognition and contest source and asserts none writes device storage.
/**
 * FR-012 (feature-63 LMS analytics and recognition): analytics collection and
 * support cues are online-only server projections. No participation indicator,
 * support cue or recognition/contest data is cached on the device, and product
 * analytics (PostHog, LB-26) stays off.
 */
import { describe, it, expect } from 'vitest';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import path from 'node:path';
import { trackEvent, trackPageView, identify, setTenant } from '@/lib/posthog';

const PORTAL_ROOT = path.resolve(__dirname, '../../..');
const SRC_ROOT = path.join(PORTAL_ROOT, 'src');
const TESTS_ROOT = path.join(SRC_ROOT, 'tests');

const ANALYTICS_SURFACE = /participation|support[-_ ]?cue|recognition|contest|at[-_]?risk/i;
const DEVICE_STORAGE =
  /localStorage|sessionStorage|indexedDB|IndexedDB|caches\.open|idb-keyval|localforage/;

function listSourceFiles(dir: string): string[] {
  const out: string[] = [];
  for (const entry of readdirSync(dir)) {
    const full = path.join(dir, entry);
    if (statSync(full).isDirectory()) {
      if (full === TESTS_ROOT) continue;
      out.push(...listSourceFiles(full));
    } else if (/\.(ts|tsx)$/.test(entry) && !/\.test\.(ts|tsx)$/.test(entry)) {
      out.push(full);
    }
  }
  return out;
}

describe('FR-012 analytics projections are online-only and product analytics stays off', () => {
  it('trackEvent and the other product-analytics exports are inert no-ops (LB-26)', () => {
    const globals = globalThis as unknown as Record<string, unknown>;
    const before = Object.keys(globals).length;
    expect(() => trackEvent('attendance_marked', { count: 1 })).not.toThrow();
    expect(() => trackPageView('/analytics/participation')).not.toThrow();
    expect(() => identify('user-1', { role: 'teacher' })).not.toThrow();
    expect(() => setTenant('tenant-1')).not.toThrow();
    expect(globals.posthog).toBeUndefined();
    expect(Object.keys(globals).length).toBe(before);
  });

  it('no analytics, cue, recognition or contest source file writes device storage', () => {
    const offenders: string[] = [];
    for (const file of listSourceFiles(SRC_ROOT)) {
      const rel = path.relative(SRC_ROOT, file);
      if (!ANALYTICS_SURFACE.test(rel)) continue;
      if (DEVICE_STORAGE.test(readFileSync(file, 'utf8'))) offenders.push(rel);
    }
    expect(offenders).toEqual([]);
  });

  it('the analytics and LMS page trees cache nothing on the device', () => {
    const offenders: string[] = [];
    const roots = [
      path.join(SRC_ROOT, 'pages', 'analytics'),
      path.join(SRC_ROOT, 'components', 'analytics'),
    ];
    for (const root of roots) {
      for (const file of listSourceFiles(root)) {
        if (DEVICE_STORAGE.test(readFileSync(file, 'utf8'))) {
          offenders.push(path.relative(SRC_ROOT, file));
        }
      }
    }
    expect(offenders).toEqual([]);
  });
});
