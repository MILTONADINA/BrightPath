import { operationCatalogue } from '../operation-catalogue';
import {
  idempotencyBindingDigest,
  issueEffectId,
  parseCatalogueOperationId,
  parseIdempotencyKey,
  parseIntentId,
  parseRequestId,
  validateClientIdentifierBinding,
} from './identifiers';
import type { OperationContract } from './operation-contracts';

/** INV-CONTRACT-030: five disjoint identifier namespaces (ADR-007 §1). */
describe('identifier taxonomy (INV-CONTRACT-030)', () => {
  const catalogue = operationCatalogue();
  const operationId = 'http.HealthController.getHealth';
  const intent = '3f1c2b7a-8d4e-4c1a-9b2f-0a1b2c3d4e5f';
  const request = 'req-2026-10-07-0001';
  const key = 'idem-key-0001-abcdef';

  const effectful: OperationContract = {
    effect: { kind: 'ZERO_OR_ONE' },
    intentId: 'REQUIRED',
    idempotencyKey: 'REQUIRED',
    effectId: 'SERVER_ISSUED',
    errorCodes: ['IDEMPOTENCY_OUTCOME_INDETERMINATE'],
    reviewReceipt: null,
  };
  const read: OperationContract = {
    effect: { kind: 'NONE' },
    intentId: 'NOT_APPLICABLE',
    idempotencyKey: 'NOT_APPLICABLE',
    effectId: 'NOT_APPLICABLE',
    errorCodes: [],
    reviewReceipt: null,
  };

  it('parses each namespace only from its own well-formed shape', () => {
    expect(parseCatalogueOperationId(operationId, catalogue)).toBe(operationId);
    expect(
      parseCatalogueOperationId('http.Ghost.handler', catalogue),
    ).toBeNull();
    expect(parseCatalogueOperationId(42, catalogue)).toBeNull();
    expect(parseIntentId(intent)).toBe(intent);
    expect(parseIntentId('not-a-uuid')).toBeNull();
    expect(parseIntentId(undefined)).toBeNull();
    expect(parseRequestId(request)).toBe(request);
    expect(parseRequestId('short')).toBeNull();
    expect(parseRequestId(operationId)).toBeNull();
    expect(parseIdempotencyKey(key)).toBe(key);
    expect(parseIdempotencyKey('has space in it')).toBeNull();
    expect(parseIdempotencyKey(operationId)).toBeNull();
    expect(parseIdempotencyKey(7)).toBeNull();
  });

  it('issues server effect identities that clients cannot choose', () => {
    const first = issueEffectId();
    const second = issueEffectId();
    expect(first).not.toBe(second);
    expect(first).toMatch(
      /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/,
    );
  });

  it('accepts a complete effectful binding and a bare read binding', () => {
    expect(
      validateClientIdentifierBinding(
        {
          catalogueOperationId: operationId,
          intentId: intent,
          requestId: request,
          idempotencyKey: key,
        },
        effectful,
        catalogue,
      ),
    ).toEqual([]);
    expect(
      validateClientIdentifierBinding(
        { catalogueOperationId: operationId, requestId: request },
        read,
        catalogue,
      ),
    ).toEqual([]);
  });

  it.each([
    [
      'an uncatalogued operation',
      { catalogueOperationId: 'http.Ghost.x', requestId: request },
      read,
      'CATALOGUE_OPERATION_UNKNOWN',
    ],
    [
      'a malformed request identifier',
      { catalogueOperationId: operationId, requestId: 'x' },
      read,
      'REQUEST_ID_MALFORMED',
    ],
    [
      'a caller-selected effect identity',
      {
        catalogueOperationId: operationId,
        requestId: request,
        effectId: intent,
      },
      read,
      'CLIENT_SUPPLIED_EFFECT_ID',
    ],
    [
      'one value used as both intent and request',
      {
        catalogueOperationId: operationId,
        intentId: intent,
        requestId: intent,
        idempotencyKey: key,
      },
      effectful,
      'NAMESPACE_COLLISION',
    ],
    [
      'a catalogue identifier in the intent slot',
      {
        catalogueOperationId: operationId,
        intentId: operationId,
        requestId: request,
        idempotencyKey: key,
      },
      effectful,
      'CATALOGUE_ID_IN_FOREIGN_SLOT',
    ],
    [
      'a malformed intent',
      {
        catalogueOperationId: operationId,
        intentId: 'nope',
        requestId: request,
        idempotencyKey: key,
      },
      effectful,
      'INTENT_ID_MALFORMED',
    ],
    [
      'a malformed idempotency key',
      {
        catalogueOperationId: operationId,
        intentId: intent,
        requestId: request,
        idempotencyKey: 'bad key',
      },
      effectful,
      'IDEMPOTENCY_KEY_MALFORMED',
    ],
    [
      'a missing intent on an effectful operation',
      {
        catalogueOperationId: operationId,
        requestId: request,
        idempotencyKey: key,
      },
      effectful,
      'INTENT_REQUIRED',
    ],
    [
      'a missing key on an effectful operation',
      {
        catalogueOperationId: operationId,
        intentId: intent,
        requestId: request,
      },
      effectful,
      'IDEMPOTENCY_KEY_REQUIRED',
    ],
    [
      'an invented intent on a read',
      {
        catalogueOperationId: operationId,
        intentId: intent,
        requestId: request,
      },
      read,
      'INTENT_FORBIDDEN',
    ],
    [
      'an invented key on a read',
      {
        catalogueOperationId: operationId,
        requestId: request,
        idempotencyKey: key,
      },
      read,
      'IDEMPOTENCY_KEY_FORBIDDEN',
    ],
    [
      'an operation with no declaration',
      { catalogueOperationId: operationId, requestId: request },
      undefined,
      'OPERATION_CONTRACT_UNDECLARED',
    ],
  ])('refuses %s', (_label, binding, contract, finding) => {
    expect(
      validateClientIdentifierBinding(binding, contract, catalogue),
    ).toContain(finding);
  });

  it('binds an idempotency key to type, intent, actor, scope and request digest', () => {
    const base = {
      catalogueOperationId: operationId,
      intentId: intent,
      principalId: 'user-1',
      tenantId: 'tenant-1',
      resourceScope: 'SCHOOL:tenant-1:school-1',
      semanticDigest: 'sha256:abc',
    };
    const digest = idempotencyBindingDigest(base);
    expect(digest).toMatch(/^sha256:[0-9a-f]{64}$/);
    expect(idempotencyBindingDigest({ ...base })).toBe(digest);
    for (const field of Object.keys(base) as Array<keyof typeof base>) {
      expect(
        idempotencyBindingDigest({ ...base, [field]: `${base[field]}-x` }),
      ).not.toBe(digest);
    }
    // Field boundaries are unambiguous: moving characters between fields changes the digest.
    expect(
      idempotencyBindingDigest({
        ...base,
        principalId: 'user-1tenant-1',
        tenantId: '',
      }),
    ).not.toBe(digest);
  });
});
