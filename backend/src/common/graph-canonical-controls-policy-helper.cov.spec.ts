import {
  CANONICAL_CONTROLS_POLICY_VERSION,
  FALSIFICATION_TRIGGERS,
  PROTOCOL_FIELDS,
  evaluateCanonicalControlsPolicy,
  evaluateStudy,
  type CanonicalControlsPolicyInput,
  type ProtocolFieldId,
} from './graph-canonical-controls-policy-helper';

const DIGEST = 'a'.repeat(64);

function base(): Record<string, unknown> {
  return {
    policyVersion: CANONICAL_CONTROLS_POLICY_VERSION,
    reviewedProtocol: { id: 'protocol:v1', sha256: DIGEST },
    implementerRef: 'actor:implementer-1',
    fields: PROTOCOL_FIELDS.map((fieldId) => ({ fieldId, state: 'TBD' })),
    discoveryEvidence: [],
    receipts: [],
  };
}

describe('canonical controls malformed edges', () => {
  it('rejects an opaque id that fails the id pattern', () => {
    const input = base();
    input.implementerRef = '!!!';
    const result = evaluateCanonicalControlsPolicy(input);
    expect(result).toMatchObject({ kind: 'REJECTED', code: 'MALFORMED_INPUT' });
  });

  it('rejects a protocol field state that is not a string', () => {
    const input = base();
    input.fields = [{ fieldId: PROTOCOL_FIELDS[0], state: 1 }];
    expect(evaluateCanonicalControlsPolicy(input)).toMatchObject({
      kind: 'REJECTED',
      code: 'MALFORMED_INPUT',
      path: 'input.fields[0].state',
    });
  });

  it('rejects a non-string value on a defined field', () => {
    const input = base();
    input.fields = [
      { fieldId: PROTOCOL_FIELDS[0], state: 'DEFINED', value: 4 },
    ];
    expect(evaluateCanonicalControlsPolicy(input)).toMatchObject({
      kind: 'REJECTED',
      path: 'input.fields[0].value',
    });
  });

  it('rejects a receipt that lists the same field twice', () => {
    const fieldId: ProtocolFieldId = 'rights_safety_guardrail';
    const input = base();
    input.receipts = [
      {
        receiptId: 'receipt:one',
        role: 'PRODUCT_OWNER',
        approverRef: 'actor:owner',
        protocolSha256: DIGEST,
        fieldIds: [fieldId, fieldId],
      },
    ];
    expect(evaluateCanonicalControlsPolicy(input)).toMatchObject({
      kind: 'REJECTED',
      code: 'DUPLICATE_FIELD',
      path: 'input.receipts[0].fieldIds',
    });
  });

  it('rejects two receipts that share a receipt id', () => {
    const receipt = {
      receiptId: 'receipt:same',
      role: 'PRODUCT_OWNER',
      approverRef: 'actor:owner',
      protocolSha256: DIGEST,
    };
    const input = base();
    input.receipts = [receipt, { ...receipt, approverRef: 'actor:other' }];
    expect(evaluateCanonicalControlsPolicy(input)).toMatchObject({
      kind: 'REJECTED',
      code: 'DUPLICATE_FIELD',
      path: 'input.receipts[1].receiptId',
    });
  });

  it('blocks a study whose falsification trigger is unknown', () => {
    const trigger = FALSIFICATION_TRIGGERS[0];
    const input = {
      fields: [],
      study: {
        decisionRuleSha256: DIGEST,
        triggers: { [trigger]: 'UNKNOWN' },
        stopConditions: {},
      },
    } as unknown as CanonicalControlsPolicyInput;
    expect(evaluateStudy(input).blockers).toContain(
      `FALSIFICATION_TRIGGER_UNKNOWN:${trigger}`,
    );
  });

  it('rethrows a parser failure that is not an input rejection', () => {
    const input = base();
    Object.defineProperty(input, 'fields', {
      enumerable: true,
      get() {
        throw new Error('boom');
      },
    });
    expect(() => evaluateCanonicalControlsPolicy(input)).toThrow('boom');
  });
});
