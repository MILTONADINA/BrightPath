import {
  auditFactHashInput,
  classifyUserAgent,
  minimizeIpAddress,
  redactAuditFactForExport,
  type RawAuditFactRow,
} from './graph-security-audit-redaction.helper';
import { changesDigest } from './graph-security-audit-chain-core.helper';

const row = (o: Partial<RawAuditFactRow> = {}): RawAuditFactRow => ({
  id: 'f1',
  tenant_id: 't1',
  school_id: 's1',
  user_id: 'u1',
  action: 'UPDATE',
  resource_type: 'student',
  resource_id: 'r1',
  status: 'SUCCESS',
  fact_class: 'AUTHORITATIVE',
  catalogue_operation_id: 'students.update',
  intent_id: 'i1',
  outcome_version: 2,
  correction_of: null,
  changes: { name: 'secret value' },
  ip_address: '203.0.113.77',
  user_agent: 'Mozilla/5.0 (Windows) Chrome/120',
  created_at: new Date('2026-06-01T10:00:00Z'),
  ...o,
});

describe('minimizeIpAddress', () => {
  it.each([
    [null, null],
    [undefined, null],
    ['', null],
    ['not-an-ip', null],
    ['203.0.113.77', '203.0.113.0/24'],
    ['::ffff:203.0.113.77', '203.0.113.0/24'],
    ['2001:db8:abcd:12:34:56:78:9', '2001:db8:abcd::/48'],
    ['2001:DB8::1', '2001:db8:0::/48'],
    ['::1', '0:0:0::/48'],
    ['0001:0002:0003::', '1:2:3::/48'],
  ])('%s -> %s', (ip, out) => {
    expect(minimizeIpAddress(ip)).toBe(out);
  });
  it('never contains the host part', () => {
    expect(minimizeIpAddress('198.51.100.200')).not.toContain('200');
  });
});

describe('classifyUserAgent', () => {
  it.each([
    [null, null],
    [undefined, null],
    ['', null],
    ['curl/8.1', 'AUTOMATED'],
    ['Googlebot/2.1', 'AUTOMATED'],
    ['Dart/3.2 (dart:io)', 'NATIVE_APP'],
    ['okhttp/4.12', 'NATIVE_APP'],
    ['Mozilla/5.0 (Linux; Android 13) Mobile', 'MOBILE_BROWSER'],
    ['Mozilla/5.0 (iPhone)', 'MOBILE_BROWSER'],
    ['Mozilla/5.0 (X11; Linux) Firefox/120', 'DESKTOP_BROWSER'],
    ['custom-agent', 'OTHER'],
  ])('%s -> %s', (ua, cls) => {
    expect(classifyUserAgent(ua)).toBe(cls);
  });
});

describe('auditFactHashInput', () => {
  it('minimizes IP and user agent, digests changes and never carries raw values', () => {
    const out = auditFactHashInput(row(), 5);
    expect(out).toMatchObject({
      id: 'f1',
      chain_scope: 't1',
      sequence: 5,
      ip_pseudonym: '203.0.113.0/24',
      ua_class: 'DESKTOP_BROWSER',
      changes_digest: changesDigest('f1', { name: 'secret value' }),
      created_at: '2026-06-01T10:00:00.000Z',
      fact_class: 'AUTHORITATIVE',
    });
    const json = JSON.stringify(out);
    expect(json).not.toContain('203.0.113.77');
    expect(json).not.toContain('Chrome');
    expect(json).not.toContain('secret value');
  });
  it('prefers stored pseudonym and ua class over recomputing from raw values', () => {
    const out = auditFactHashInput(
      row({ ip_pseudonym: 'stored', ua_class: 'KEPT' }),
      1,
    );
    expect(out.ip_pseudonym).toBe('stored');
    expect(out.ua_class).toBe('KEPT');
  });
  it('uses the platform scope for a tenantless fact and a bound digest for null changes', () => {
    const out = auditFactHashInput(row({ tenant_id: null, changes: null }), 1);
    expect(out.chain_scope).not.toBe('t1');
    expect(out.chain_scope).toBeTruthy();
    expect(out.changes_digest).toBe(changesDigest('f1', null));
    expect(changesDigest('f1', null)).not.toBe(changesDigest('f2', null));
  });
  it('treats any non-authoritative class as client telemetry', () => {
    expect(auditFactHashInput(row({ fact_class: null }), 1).fact_class).toBe(
      'CLIENT_TELEMETRY',
    );
    expect(auditFactHashInput(row({ fact_class: 'WEIRD' }), 1).fact_class).toBe(
      'CLIENT_TELEMETRY',
    );
  });
  it('accepts an ISO string created_at', () => {
    expect(
      auditFactHashInput(row({ created_at: '2026-06-01T10:00:00Z' }), 1)
        .created_at,
    ).toBe('2026-06-01T10:00:00.000Z');
  });
});

describe('redactAuditFactForExport', () => {
  it('is the hash input plus its chain links and no raw fields', () => {
    const out = redactAuditFactForExport({
      ...row(),
      sequence: 9,
      prev_hash: 'p',
      event_hash: 'e',
    });
    expect(out).toMatchObject({ sequence: 9, prev_hash: 'p', event_hash: 'e' });
    expect(out).not.toHaveProperty('ip_address');
    expect(out).not.toHaveProperty('user_agent');
    expect(out).not.toHaveProperty('changes');
  });
});
