import {
  AUDIT_REDACTION_POLICY_VERSION,
  buildAuditExportManifest,
  classifyUserAgent,
  minimizeIpAddress,
  redactAuditFactForExport,
} from '../common/graph-security-audit-policy-helper';

/**
 * FR-003: facts are redacted per the versioned export policy (no raw
 * payload, credentials or tokens; IP and user agent minimized) and the
 * policy version is recorded in the manifest.
 */
describe('FR-003 export redaction policy', () => {
  it('minimizes IPv4, IPv4-mapped and IPv6 addresses to their network prefix', () => {
    expect(minimizeIpAddress('203.0.113.77')).toBe('203.0.113.0/24');
    expect(minimizeIpAddress('::ffff:203.0.113.77')).toBe('203.0.113.0/24');
    expect(minimizeIpAddress('2001:db8:abcd:12::1')).toBe('2001:db8:abcd::/48');
    expect(minimizeIpAddress('not-an-ip')).toBeNull();
    expect(minimizeIpAddress(null)).toBeNull();
  });

  it('reduces a user agent to a coarse class', () => {
    expect(classifyUserAgent('curl/8.0')).toBe('AUTOMATED');
    expect(classifyUserAgent('Dart/3.4 (dart:io)')).toBe('NATIVE_APP');
    expect(classifyUserAgent('Mozilla/5.0 (iPhone; CPU iPhone OS 17_0)')).toBe(
      'MOBILE_BROWSER',
    );
    expect(classifyUserAgent('something')).toBe('OTHER');
    expect(classifyUserAgent(undefined)).toBeNull();
  });

  it('exports a digest of the payload, never the payload, raw IP or user agent', () => {
    const fact = redactAuditFactForExport({
      id: 'f-1',
      tenant_id: 't-1',
      school_id: null,
      user_id: 'u-1',
      action: 'UPDATE',
      resource_type: 'staff',
      resource_id: null,
      status: 'success',
      fact_class: 'AUTHORITATIVE',
      catalogue_operation_id: null,
      intent_id: null,
      outcome_version: null,
      correction_of: null,
      changes: { password: 'hunter2', access_token: 'eyJ.abc.def' },
      ip_address: '192.0.2.10',
      user_agent: 'okhttp/4.12',
      created_at: '2026-11-01T00:00:00.000Z',
      sequence: 1,
      prev_hash: '0'.repeat(64),
      event_hash: '1'.repeat(64),
    });
    const text = JSON.stringify(fact);
    for (const leaked of [
      'hunter2',
      'eyJ.abc.def',
      '192.0.2.10',
      'okhttp',
      'password',
    ]) {
      expect(text).not.toContain(leaked);
    }
    expect(fact.changes_digest).toMatch(/^[0-9a-f]{64}$/);
    expect(fact).not.toHaveProperty('error_message');
  });

  it('records the redaction policy version in the signed manifest', () => {
    const manifest = buildAuditExportManifest(
      {
        snapshot_id: 's',
        chain_scope: 't-1',
        tenant_id: 't-1',
        organization_id: null,
        purpose: 'RETENTION',
        window_start: '2026-11-01T00:00:00.000Z',
        window_end: '2026-11-02T00:00:00.000Z',
        upper_sequence: 0,
        policy_version: AUDIT_REDACTION_POLICY_VERSION,
        first_sequence: null,
        last_sequence: null,
        first_prev_hash: null,
        head_hash: null,
        fact_count: 0,
        declared_total: 0,
        checkpoint: null,
        created_at: '2026-11-10T00:00:00.000Z',
      },
      () => 'sig',
    );
    expect(manifest.policy_version).toBe('AUDIT-REDACTION-2026-11-10.v1');
    expect(manifest.client_telemetry).toBe('EXCLUDED');
  });
});
