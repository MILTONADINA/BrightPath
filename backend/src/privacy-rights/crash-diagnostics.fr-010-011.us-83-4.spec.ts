import {
  crashCollectionAdmitted,
  minimiseSentryEvent,
  redactDiagnostic,
  replayQueuedCrashes,
  toRouteTemplate,
} from './crash-diagnostic.helper';
import { TelemetryInventory } from './telemetry-inventory.helper';

const CANARIES = [
  'canary-password-Zx91',
  'canary@example.com',
  [
    'eyJhbGci',
    'OiJIUzI1',
    'NiJ9.eyJ',
    'zdWIiOiJ',
    'jYW5hcnk',
    'ifQ.c2ln',
    'bmF0dXJl',
  ].join(''),
  'Learner Canary Child',
  'screenshot-canary',
  'breadcrumb-canary',
];
const OPAQUE = '0b6f1f6e-2b0a-4c1e-9f55-0b4a6f0f2a11';
const SHA = 'a1b2c3d4e5f6a7b8c9d0a1b2c3d4e5f6a7b8c9d0';

function seededError(): Error {
  const err = new TypeError(`failed for ${CANARIES.join(' ')}`);
  err.stack = `TypeError: failed for ${CANARIES.join(' ')}\n    at GradesService.save (/app/dist/grades/grades.service.js:10:5)\n    at /app/dist/main.js:2:3`;
  return err;
}

const crashInventory: TelemetryInventory = {
  kind: 'CRASH',
  version: 1,
  status: 'APPROVED',
  approvalReceiptRef: 'receipt:crash:1',
  purpose: 'error reports',
  lawfulBasis: 'operation',
  approvedFields: ['exceptionClass'],
  retentionPolicyRef: 'policy:crash:v1',
  provider: 'sentry',
  residency: 'region',
  killSwitchKey: 'SENTRY_DSN',
  owner: 'on-call',
};

describe('FR-010 / US-83.4 only class, stack, route template, release SHA and opaque ids remain', () => {
  it('seeded canaries never leave the process', () => {
    const d = redactDiagnostic({
      error: seededError(),
      path: `/api/v1/assessments/${OPAQUE}/grades?email=canary@example.com`,
      releaseSha: SHA,
      opaqueIds: { tenant: OPAQUE, child: 'Learner Canary Child' },
    });
    const serialised = JSON.stringify(d);
    for (const c of CANARIES) expect(serialised).not.toContain(c);
    expect(Object.keys(d).sort()).toEqual(
      [
        'exceptionClass',
        'frames',
        'opaqueIds',
        'releaseSha',
        'routeTemplate',
      ].sort(),
    );
    expect(d.exceptionClass).toBe('TypeError');
    expect(d.routeTemplate).toBe('/api/v1/assessments/:id/grades');
    expect(d.releaseSha).toBe(SHA);
    expect(d.opaqueIds).toEqual({ tenant: OPAQUE });
    expect(d.frames[0]).toMatchObject({
      function: 'GradesService.save',
      lineno: 10,
    });
  });

  it('the beforeSend minimiser drops message, request, breadcrumbs, extras and user PII', () => {
    const out = minimiseSentryEvent({
      exception: {
        values: [
          {
            type: 'TypeError',
            value: CANARIES.join(' '),
            stacktrace: {
              frames: [
                {
                  filename: 'a.js',
                  function: 'f',
                  lineno: 1,
                  colno: 2,
                  vars: { password: CANARIES[0] },
                },
              ],
            },
          },
        ],
      },
      request: {
        data: CANARIES[3],
        headers: { authorization: CANARIES[2] },
        cookies: 'c',
      },
      breadcrumbs: [{ message: CANARIES[5] }],
      extra: { screenshot: CANARIES[4] },
      contexts: { device: { name: 'x' } },
      user: { id: OPAQUE, email: CANARIES[1], ip_address: '10.0.0.1' },
      tags: { tenant_id: OPAQUE, email: CANARIES[1] },
      transaction: `/students/${OPAQUE}`,
      release: SHA,
    });
    const serialised = JSON.stringify(out);
    for (const c of CANARIES) expect(serialised).not.toContain(c);
    expect(serialised).not.toContain('10.0.0.1');
    expect(out.user).toEqual({ id: OPAQUE });
    expect(out.tags).toEqual({ tenant_id: OPAQUE });
    expect(out.transaction).toBe('/students/:id');
    expect(out).not.toHaveProperty('request');
    expect(out).not.toHaveProperty('breadcrumbs');
  });

  it('route templates hide ids and numbers; unknown routes collapse (OL-05)', () => {
    expect(toRouteTemplate('/api/v1/students/' + OPAQUE)).toBe(
      '/api/v1/students/:id',
    );
    expect(toRouteTemplate('/a/123/b/' + OPAQUE)).toBe('/:unknown-route');
    expect(toRouteTemplate(null)).toBeNull();
  });
});

describe('FR-011 / US-83.4 crash collection is its own inventory with canary denial and withdrawal stop', () => {
  const keys = new Set(['SENTRY_DSN']);
  const d = redactDiagnostic({ error: new Error('x') });
  it('operational approval is never borrowed for crash payloads', () => {
    const ops = { ...crashInventory, kind: 'OPERATIONAL' as const };
    expect(crashCollectionAdmitted(d, [], [ops], keys, false)).toEqual({
      collect: false,
      code: 'CRASH.INVENTORY.MISSING',
    });
  });
  it('removing the provider key is the kill switch', () => {
    expect(
      crashCollectionAdmitted(d, [], [crashInventory], new Set(), false),
    ).toMatchObject({
      code: 'CRASH.INVENTORY.KILLED',
    });
  });
  it.each([
    ['grade_value'],
    ['health_record'],
    ['device_fingerprint'],
    ['source_map'],
  ])('denies a %s canary at collection', (field) => {
    expect(
      crashCollectionAdmitted(d, [field], [crashInventory], keys, false),
    ).toMatchObject({
      code: 'CRASH.DATA_CLASS.DENIED',
    });
  });
  it('denies a source-map frame but not an ordinary grades module frame', () => {
    const mapFrame = {
      ...d,
      frames: [{ filename: 'main.js.map', function: '', lineno: 1, colno: 1 }],
    };
    expect(
      crashCollectionAdmitted(mapFrame, [], [crashInventory], keys, false)
        .collect,
    ).toBe(false);
    const gradesFrame = {
      ...d,
      frames: [
        { filename: 'grades.service.js', function: '', lineno: 1, colno: 1 },
      ],
    };
    expect(
      crashCollectionAdmitted(gradesFrame, [], [crashInventory], keys, false)
        .collect,
    ).toBe(true);
  });
  it('withdrawal stops collection and drops the queued crash replay immediately', () => {
    expect(
      crashCollectionAdmitted(d, [], [crashInventory], keys, true),
    ).toMatchObject({
      code: 'CRASH.CONSENT.WITHDRAWN',
    });
    expect(replayQueuedCrashes([1, 2, 3], true, () => true)).toEqual({
      send: [],
      dropped: 3,
    });
    expect(replayQueuedCrashes([1, 2, 3], false, (n) => n !== 2)).toEqual({
      send: [1, 3],
      dropped: 1,
    });
  });
});
