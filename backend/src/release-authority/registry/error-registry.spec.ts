import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import {
  ERROR_REGISTRY,
  type ErrorCodeDefinition,
  errorRegistryProblems,
  isRegisteredErrorCode,
} from './error-registry';

/** INV-CONTRACT-029: one typed error registry (SECURITY_SPEC §4). */
describe('error registry (INV-CONTRACT-029)', () => {
  // The canonical battery mounts only backend/, so resolve emitters from it.
  const backendRoot = join(__dirname, '..', '..', '..');
  // Widened so `emittedBy` may be compared with RESERVED.
  const registry: Readonly<Record<string, ErrorCodeDefinition>> =
    ERROR_REGISTRY;
  const valid: ErrorCodeDefinition = {
    status: 503,
    outcome: 'UNAVAILABLE',
    retry: 'AFTER_DELAY',
    reconciliation: 'NONE',
    disclosure: 'NON_ENUMERATING',
    safeDetails: [],
    emittedBy: 'RESERVED',
  };

  it('has no problems in the committed registry', () => {
    expect(errorRegistryProblems(ERROR_REGISTRY)).toEqual([]);
  });

  it('registers the release refusal exactly as the guard emits it', () => {
    expect(ERROR_REGISTRY.RELEASE_AUTHORITY_UNAVAILABLE).toEqual(
      expect.objectContaining({ status: 503, outcome: 'UNAVAILABLE' }),
    );
    expect(isRegisteredErrorCode('RELEASE_AUTHORITY_UNAVAILABLE')).toBe(true);
    expect(isRegisteredErrorCode('NOT_A_CODE')).toBe(false);
    expect(isRegisteredErrorCode('toString')).toBe(false);
  });

  it('makes every indeterminate outcome reconcile before any retry', () => {
    for (const definition of Object.values(ERROR_REGISTRY)) {
      if (definition.outcome !== 'INDETERMINATE') continue;
      expect(definition.retry).toBe('RECONCILE_BEFORE_RETRY');
      expect(definition.reconciliation).toBe('REQUIRED');
    }
    expect(ERROR_REGISTRY.IDEMPOTENCY_OUTCOME_INDETERMINATE.outcome).toBe(
      'INDETERMINATE',
    );
  });

  it('names a current emitter for every non-reserved code', () => {
    const emitted = Object.entries(registry).filter(
      ([, definition]) => definition.emittedBy !== 'RESERVED',
    );
    expect(emitted.length).toBeGreaterThan(0);
    expect(
      emitted.every(([, definition]) =>
        definition.emittedBy.startsWith('backend/'),
      ),
    ).toBe(true);
    const silent = emitted
      .filter(
        ([code, definition]) =>
          !readFileSync(
            join(backendRoot, definition.emittedBy.slice('backend/'.length)),
            'utf8',
          ).includes(`'${code}'`),
      )
      .map(([code]) => code);
    expect(silent).toEqual([]);
  });

  it('registers every coded outcome each registered emitter raises', () => {
    const emitters = [
      ...new Set(
        Object.values(registry)
          .map((definition) => definition.emittedBy)
          .filter((path) => path !== 'RESERVED'),
      ),
    ];
    expect(emitters).toEqual(
      expect.arrayContaining([
        'backend/src/common/guards/release-admission.guard.ts',
        'backend/src/common/interceptors/idempotency.interceptor.ts',
      ]),
    );
    const emitted = emitters.flatMap((path) =>
      [
        ...readFileSync(
          join(backendRoot, path.slice('backend/'.length)),
          'utf8',
        ).matchAll(/\bcode:\s*'([A-Z][A-Z0-9_]*)'/g),
      ].map((match) => match[1]),
    );
    // A floor, so a regex that matches nothing cannot pass vacuously.
    expect(new Set(emitted).size).toBeGreaterThanOrEqual(6);
    expect(emitted.filter((code) => !isRegisteredErrorCode(code))).toEqual([]);
  });

  it('classifies a post-handler completion failure as indeterminate', () => {
    expect(ERROR_REGISTRY.IDEMPOTENCY_COMPLETION_FAILED).toEqual(
      expect.objectContaining({
        status: 503,
        outcome: 'INDETERMINATE',
        retry: 'RECONCILE_BEFORE_RETRY',
        reconciliation: 'REQUIRED',
      }),
    );
    expect(ERROR_REGISTRY.IDEMPOTENCY_STORAGE_UNAVAILABLE.retry).toBe(
      'AFTER_DELAY',
    );
  });

  it.each([
    ['a malformed code', { 'bad code': valid }],
    ['a non-error status', { CODE_A: { ...valid, status: 200 } }],
    ['a fractional status', { CODE_A: { ...valid, status: 503.5 } }],
    [
      'an unknown retry policy',
      { CODE_A: { ...valid, retry: 'ALWAYS' as never } },
    ],
    ['an unknown outcome', { CODE_A: { ...valid, outcome: 'MAYBE' as never } }],
    [
      'an unknown disclosure policy',
      { CODE_A: { ...valid, disclosure: 'VERBOSE' as never } },
    ],
    [
      'an indeterminate code that permits plain retry',
      {
        CODE_A: {
          ...valid,
          status: 409,
          outcome: 'INDETERMINATE' as const,
          retry: 'AFTER_DELAY' as const,
          reconciliation: 'NONE' as const,
        },
      },
    ],
    [
      'reconciliation without the reconcile retry policy',
      { CODE_A: { ...valid, reconciliation: 'REQUIRED' as const } },
    ],
    [
      'the reconcile policy without required reconciliation',
      { CODE_A: { ...valid, retry: 'RECONCILE_BEFORE_RETRY' as const } },
    ],
    [
      'duplicate safe-detail keys',
      { CODE_A: { ...valid, safeDetails: ['reason', 'reason'] } },
    ],
    [
      'a malformed safe-detail key',
      { CODE_A: { ...valid, safeDetails: ['Bad Key'] } },
    ],
    ['an empty emitter', { CODE_A: { ...valid, emittedBy: '' } }],
    [
      'an unavailable outcome that is not 503',
      { CODE_A: { ...valid, status: 500 } },
    ],
  ])('rejects %s', (_label, registry) => {
    expect(
      errorRegistryProblems(registry as Record<string, ErrorCodeDefinition>)
        .length,
    ).toBeGreaterThan(0);
  });
});
