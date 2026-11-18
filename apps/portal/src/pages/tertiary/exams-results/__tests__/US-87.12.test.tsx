/**
 * US-87.12 Connected versus cached exam boundaries are explicit
 * (BP-BLUEPRINT-0577-AC-001). Written, not run (owner order 2026-11-10).
 */
import { beforeEach, describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import {
  cacheTertiaryExamView,
  CachedViewStamp,
  ConnectedOnlyNotice,
  purgeTertiaryExamViewCache,
  readTertiaryExamView,
} from '@/lib/tertiary-exams-cache';
import type { TertiaryViewManifest } from '@/lib/api/tertiary-exams-results';

const NOW = new Date('2026-11-12T10:00:00.000Z');
const binding = { principalId: 'user-1', tenantId: 'tenant-1', schoolId: 'school-1' };

function manifest(overrides: Partial<TertiaryViewManifest['views'][number]> = {}): TertiaryViewManifest {
  return {
    principal_id: 'user-1',
    tenant_id: 'tenant-1',
    school_scope: 'tenant',
    issued_at: NOW.toISOString(),
    views: [
      {
        view_key: 'exam_timetable',
        mode: 'cached',
        reason: 'POLICY_ENABLED',
        policy_version: 3,
        max_stale_seconds: 600,
        expires_at: '2026-11-12T12:00:00.000Z',
        ...overrides,
      },
      {
        view_key: 'exam_periods',
        mode: 'connected_only',
        reason: 'NO_CACHE_POLICY',
        policy_version: null,
        max_stale_seconds: null,
        expires_at: null,
      },
    ],
    connected_only: ['publication', 'authoritative_custody', 'settlement'],
    purge_on: ['logout', 'principal_switch', 'revocation', 'device_loss'],
    uncached_first_load_offline: 'connected_path',
  };
}

describe('US-87.12 tertiary exam view cache boundary', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it('an uncached first load offline returns the connected path, not an empty success', () => {
    const result = readTertiaryExamView({ binding, viewKey: 'exam_timetable', manifest: null, now: NOW });
    expect(result.status).toBe('uncached');
    render(<CachedViewStamp result={result} />);
    expect(screen.getByText('Connected view only')).toBeInTheDocument();
  });

  it('caches only a view the manifest names as cached', () => {
    const m = manifest();
    expect(cacheTertiaryExamView({ manifest: m, binding, viewKey: 'exam_periods', data: [], now: NOW })).toEqual({
      stored: false,
      reason: 'CONNECTED_ONLY',
    });
    expect(cacheTertiaryExamView({ manifest: m, binding, viewKey: 'exam_timetable', data: [1], now: NOW }).stored).toBe(true);
  });

  it('refuses a manifest bound to another principal and a binding with no school', () => {
    const m = { ...manifest(), principal_id: 'user-2' };
    expect(cacheTertiaryExamView({ manifest: m, binding, viewKey: 'exam_timetable', data: [], now: NOW })).toEqual({
      stored: false,
      reason: 'BINDING_MISMATCH',
    });
    expect(
      cacheTertiaryExamView({ manifest: manifest(), binding: { ...binding, schoolId: null }, viewKey: 'exam_timetable', data: [], now: NOW }),
    ).toEqual({ stored: false, reason: 'NO_SCHOOL' });
  });

  it('never caches a private signed URL', () => {
    const data = { file: 'https://x.supabase.co/storage/v1/object/sign/slips/a.pdf?token=abc' };
    expect(cacheTertiaryExamView({ manifest: manifest(), binding, viewKey: 'exam_timetable', data, now: NOW })).toEqual({
      stored: false,
      reason: 'SIGNED_URL',
    });
  });

  it('a hit shows Last updated and expiry and is refused under another school (purged)', () => {
    cacheTertiaryExamView({ manifest: manifest(), binding, viewKey: 'exam_timetable', data: ['slot'], now: NOW });
    const hit = readTertiaryExamView({ binding, viewKey: 'exam_timetable', manifest: null, now: NOW });
    expect(hit.status).toBe('hit');
    render(<CachedViewStamp result={hit} />);
    expect(screen.getByText(/Last updated/)).toBeInTheDocument();
    expect(screen.getByText(/Expires/)).toBeInTheDocument();

    const switched = readTertiaryExamView({ binding: { ...binding, schoolId: 'school-2' }, viewKey: 'exam_timetable', manifest: null, now: NOW });
    expect(switched.status).toBe('denied_binding');
    expect(readTertiaryExamView({ binding, viewKey: 'exam_timetable', manifest: null, now: NOW }).status).toBe('uncached');
  });

  it('drops an expired entry and an entry whose policy version changed', () => {
    cacheTertiaryExamView({ manifest: manifest(), binding, viewKey: 'exam_timetable', data: [], now: NOW });
    const later = new Date('2026-11-12T13:00:00.000Z');
    expect(readTertiaryExamView({ binding, viewKey: 'exam_timetable', manifest: null, now: later }).status).toBe('expired');

    cacheTertiaryExamView({ manifest: manifest(), binding, viewKey: 'exam_timetable', data: [], now: NOW });
    const bumped = manifest({ policy_version: 4 });
    expect(readTertiaryExamView({ binding, viewKey: 'exam_timetable', manifest: bumped, now: NOW }).status).toBe('version_changed');
  });

  it('purge removes every cached exam view on logout, switch, revocation or device loss', () => {
    cacheTertiaryExamView({ manifest: manifest(), binding, viewKey: 'exam_timetable', data: [], now: NOW });
    window.localStorage.setItem('unrelated', 'keep');
    expect(purgeTertiaryExamViewCache('revocation')).toBe(1);
    expect(window.localStorage.getItem('unrelated')).toBe('keep');
    expect(readTertiaryExamView({ binding, viewKey: 'exam_timetable', manifest: null, now: NOW }).status).toBe('uncached');
  });

  it('offline notice states nothing was submitted', () => {
    render(<ConnectedOnlyNotice offline />);
    expect(screen.getByText(/Nothing was submitted or saved/)).toBeInTheDocument();
  });
});
