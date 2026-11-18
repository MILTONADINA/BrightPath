import { ErrorCode } from './errors/error-codes';
import {
  ERROR_ENVELOPE_VERSION,
  ERROR_REGISTRY,
  type ErrorRegistryEntry,
} from './errors/error-contract.registry';
import {
  classifyClientAnswer,
  registryProblems,
} from './graph-native-offline-journeys-policy-helper';

const good = ERROR_REGISTRY[0];
const entry = (
  o: Partial<Record<keyof ErrorRegistryEntry, unknown>>,
): ErrorRegistryEntry => ({ ...good, ...o }) as ErrorRegistryEntry;

describe('registryProblems', () => {
  it('the published registry has no problems', () => {
    expect(registryProblems(ERROR_REGISTRY)).toEqual([]);
  });
  it('an empty registry has no problems to report (completeness is checked elsewhere)', () => {
    expect(registryProblems([])).toEqual([]);
  });
  it.each<[string, Partial<Record<keyof ErrorRegistryEntry, unknown>>, string]>(
    [
      ['not namespaced', { code: 'lowercase' }, ': not namespaced'],
      ['single segment', { code: 'ONLY' }, ': not namespaced'],
      ['too many segments', { code: 'A.B.C.D.E' }, ': not namespaced'],
      ['status below 400', { status: 399 }, ': status is not an error status'],
      ['status above 599', { status: 600 }, ': status is not an error status'],
      [
        'fractional status',
        { status: 400.5 },
        ': status is not an error status',
      ],
      [
        'status that disagrees with the canonical map',
        { status: good.status === 418 ? 419 : 418 },
        ': status differs from ERROR_STATUS_MAP',
      ],
      ['blank meaning', { meaning: '  ' }, ': no meaning'],
      [
        'message key not a localization key',
        { message_key: 'Not A Key' },
        ': message_key is not a localization key',
      ],
      [
        'unknown retryability',
        { retryability: 'sometimes' },
        ': unknown retryability',
      ],
      [
        'unknown reconciliation',
        { reconciliation: 'guess' },
        ': unknown reconciliation',
      ],
      [
        'unknown client transition',
        { client_transition: 'explode' },
        ': unknown client transition',
      ],
      [
        'unknown disclosure',
        { disclosure: 'leaky' },
        ': unknown disclosure policy',
      ],
    ],
  )('reports %s', (_n, patch, suffix) => {
    const e = entry(patch);
    expect(registryProblems([e])).toContain(`${e.code}${suffix}`);
  });
  it('reports a duplicate code', () => {
    expect(registryProblems([good, good])).toContain(
      `${good.code}: duplicate code`,
    );
  });
  it('does not compare the status of a code that is not in the canonical map', () => {
    expect(
      registryProblems([entry({ code: 'CUSTOM.THING', status: 418 })]),
    ).toEqual([]);
  });
});

describe('classifyClientAnswer (any answer becomes a typed outcome, never a deleted intent)', () => {
  const body = (error: unknown) => JSON.stringify({ error });
  const json = (status: number, error: unknown, extra: object = {}) => ({
    status,
    contentType: 'application/json; charset=utf-8',
    body: body(error),
    ...extra,
  });
  const registered = ERROR_REGISTRY.find(
    (e) => e.code === 'VALIDATION.FAILED',
  ) as ErrorRegistryEntry;

  it('no response: lost if the request may have arrived, else a timeout', () => {
    expect(
      classifyClientAnswer({ status: null, requestMayHaveArrived: true }, 100),
    ).toMatchObject({
      kind: 'lost_response',
      client_transition: 'check_result',
    });
    expect(classifyClientAnswer({ status: null }, 100)).toMatchObject({
      kind: 'timeout',
      client_transition: 'retry_later',
    });
  });
  it('an oversize body is unavailable even when it is valid JSON', () => {
    expect(
      classifyClientAnswer(
        json(400, { code: registered.code }, { byteLength: 101 }),
        100,
      ),
    ).toMatchObject({
      kind: 'oversized',
      client_transition: 'unavailable',
    });
    expect(
      classifyClientAnswer(
        json(400, { code: registered.code }, { byteLength: 100 }),
        100,
      ).kind,
    ).toBe('registered');
  });
  it('proxy HTML and missing content types are non-JSON', () => {
    for (const contentType of ['text/html', '', null, undefined]) {
      expect(
        classifyClientAnswer({ status: 502, contentType, body: '<html>' }, 100),
      ).toMatchObject({ kind: 'non_json' });
    }
    expect(
      classifyClientAnswer(
        {
          status: 400,
          contentType: 'application/problem+json',
          body: body({ code: registered.code }),
        },
        100,
      ).kind,
    ).toBe('registered');
  });
  it.each([
    ['unparseable body', '{nope'],
    ['missing body', null],
    ['no error object', JSON.stringify({ ok: false })],
    ['null body', 'null'],
    ['string body', '"x"'],
    ['error is a string', JSON.stringify({ error: 'boom' })],
    ['error is null', JSON.stringify({ error: null })],
  ])('%s is malformed', (_n, raw) => {
    expect(
      classifyClientAnswer(
        { status: 400, contentType: 'application/json', body: raw },
        100,
      ),
    ).toMatchObject({
      kind: 'malformed',
      client_transition: 'unavailable',
      code: null,
    });
  });
  it('a registered code with its registered status maps to the registry client transition and keeps safe details', () => {
    const out = classifyClientAnswer(
      json(registered.status, {
        code: registered.code,
        correlation_id: 'c-1',
        details: { fields: ['name'] },
        envelope_version: ERROR_ENVELOPE_VERSION,
      }),
      1000,
    );
    expect(out).toEqual({
      kind: 'registered',
      code: registered.code,
      client_transition: registered.client_transition,
      correlation_id: 'c-1',
      details: { fields: ['name'] },
      deleteIntent: false,
    });
  });
  it('ignores non-string correlation ids and non-object details', () => {
    const out = classifyClientAnswer(
      json(registered.status, {
        code: registered.code,
        correlation_id: 5,
        details: 'x',
      }),
      1000,
    );
    expect(out).toMatchObject({
      kind: 'registered',
      correlation_id: null,
      details: null,
    });
  });
  it('an unknown envelope version is unavailable, but its code and correlation id are kept', () => {
    const out = classifyClientAnswer(
      json(400, {
        code: registered.code,
        correlation_id: 'c',
        envelope_version: ERROR_ENVELOPE_VERSION + 1,
      }),
      1000,
    );
    expect(out).toMatchObject({
      kind: 'unsupported_envelope_version',
      client_transition: 'unavailable',
      code: registered.code,
      correlation_id: 'c',
    });
  });
  it('an unknown code, a missing code, or a code under the wrong status is unknown_code', () => {
    expect(
      classifyClientAnswer(
        json(400, { code: 'NEW.UNHEARD_OF', correlation_id: 'c' }),
        1000,
      ),
    ).toMatchObject({
      kind: 'unknown_code',
      code: 'NEW.UNHEARD_OF',
      correlation_id: 'c',
    });
    expect(classifyClientAnswer(json(400, {}), 1000)).toMatchObject({
      kind: 'unknown_code',
      code: null,
    });
    expect(classifyClientAnswer(json(400, { code: 5 }), 1000)).toMatchObject({
      kind: 'unknown_code',
      code: null,
    });
    expect(
      classifyClientAnswer(
        json(registered.status + 1, { code: registered.code }),
        1000,
      ),
    ).toMatchObject({ kind: 'unknown_code' });
  });
  it('never authorizes deleting an intent, whatever the answer', () => {
    const answers = [
      { status: null },
      { status: 500, contentType: 'text/html', body: 'x' },
      json(401, { code: ErrorCode.AUTH_SESSION_EXPIRED }),
      json(403, { code: 'NEW.X' }),
    ];
    for (const a of answers)
      expect(classifyClientAnswer(a as never, 1000).deleteIntent).toBe(false);
  });
});
