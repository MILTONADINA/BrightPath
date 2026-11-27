import {
  DiagnosticsEventIn,
  maskDiagnosticsEvent,
  maskDiagnosticsText,
} from './graph-provider-data-exchange-diagnostics-helper';

const CANARIES = [
  'CANARY-PASSWORD-hunter2',
  'CANARY-MESSAGE-your child failed maths',
  'CANARY-GRADE-A-minus',
  'CANARY-SCREENSHOT-BYTES',
  'CANARY-BREADCRUMB-clicked-save',
  'CANARY-FINGERPRINT-abc123',
  'CANARY-HEALTH-asthma',
];

const seeded = (): DiagnosticsEventIn => ({
  event_id: 'evt1',
  level: 'error',
  release: 'rel-9',
  environment: 'production',
  exception: {
    values: [
      {
        type: 'Error',
        value:
          'failed for parent@example.com Authorization: Bearer abc.def.ghi password=CANARY-PASSWORD-hunter2',
        stacktrace: {
          frames: [
            {
              filename: 'a.js',
              function: 'f',
              lineno: 1,
              colno: 2,
              vars: { pw: 'CANARY-PASSWORD-hunter2' },
            } as never,
          ],
        },
      },
    ],
  },
  request: {
    data: { body: 'CANARY-MESSAGE-your child failed maths' },
    headers: { cookie: 'sid=1' },
  },
  breadcrumbs: [{ message: 'CANARY-BREADCRUMB-clicked-save' }],
  attachments: [{ data: 'CANARY-SCREENSHOT-BYTES' }],
  user: { id: 'u1', email: 'a@b.co', ip_address: '1.2.3.4' },
  contexts: {
    device: { fingerprint: 'CANARY-FINGERPRINT-abc123', rooted: true },
  },
  extra: { grade: 'CANARY-GRADE-A-minus', health: 'CANARY-HEALTH-asthma' },
  tags: { tenant_id: 't1', correlation_id: 'corr-12345678' },
});

describe('BP-CRASH-DIAGNOSTICS-001 FR-009 sensitive content is denied by default and masked at source', () => {
  it('emits none of the seeded canaries', () => {
    const wire = JSON.stringify(maskDiagnosticsEvent(seeded()));
    for (const c of CANARIES) expect(wire).not.toContain(c);
  });

  it('drops request, breadcrumbs, attachments, user, contexts and extras entirely', () => {
    const out = maskDiagnosticsEvent(seeded()) as Record<string, unknown>;
    for (const k of [
      'request',
      'breadcrumbs',
      'attachments',
      'user',
      'contexts',
      'extra',
    ]) {
      expect(out[k]).toBeUndefined();
    }
  });

  it('keeps only the pseudonymous correlation id and no tenant tag', () => {
    const out = maskDiagnosticsEvent(seeded());
    expect(out.tags).toEqual({ correlation_id: 'corr-12345678' });
    expect(out.release).toBe('rel-9');
  });

  it('keeps frame locations but never frame vars', () => {
    const frame =
      maskDiagnosticsEvent(seeded()).exception!.values[0].stacktrace!.frames[0];
    expect(frame).toEqual({
      filename: 'a.js',
      function: 'f',
      lineno: 1,
      colno: 2,
    });
  });

  it('masks bearer tokens, jwt, emails and card numbers in text and bounds length', () => {
    expect(maskDiagnosticsText('x@y.com')).toBe('[masked]');
    expect(maskDiagnosticsText('card 4111111111111111')).toBe('card [masked]');
    expect(maskDiagnosticsText('eyJhbGciOi.eyJzdWIiOiIx.sig')).toBe('[masked]');
    expect(maskDiagnosticsText('a'.repeat(500))!.length).toBeLessThanOrEqual(
      203,
    );
    expect(maskDiagnosticsText(undefined)).toBeUndefined();
  });

  it('rejects a free-form correlation id', () => {
    const e = seeded();
    e.tags = { correlation_id: 'child name: Ann' };
    expect(maskDiagnosticsEvent(e).tags).toBeUndefined();
  });
});
