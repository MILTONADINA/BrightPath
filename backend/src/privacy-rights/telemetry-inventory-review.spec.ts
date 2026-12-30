import {
  SignalDefinition,
  assertSignalInventoryShape,
  reviewSignalInventory,
  validateSignalDefinition,
} from './telemetry-inventory.helper';

const def = (over: Partial<SignalDefinition> = {}): SignalDefinition => ({
  name: 'backend_request',
  journey: 'j',
  purpose: 'p',
  source: 's',
  fields: ['route'],
  derivations: 'd',
  unit: 'ms',
  labels: [{ name: 'outcome', values: ['ok', 'fail'] }],
  sampling: 'all',
  correlation: 'TENANT_AND_OPERATION_LOG_FIELDS',
  redaction: 'r',
  access: 'a',
  retentionPolicyRef: 'ret',
  residency: 'res',
  provider: 'vercel-runtime-logs',
  threshold: 't',
  owner: 'o',
  runbook: 'rb',
  missingAfterSeconds: 60,
  ...over,
});

describe('validateSignalDefinition', () => {
  it('is clean for a complete definition', () => {
    expect(validateSignalDefinition(def())).toEqual([]);
  });

  it('reports missing required values, empty fields, identifier and unbounded labels', () => {
    const defects = validateSignalDefinition(
      def({
        owner: null,
        runbook: '',
        fields: [],
        labels: [
          { name: 'user_id', values: ['a'] },
          { name: 'bucket', values: [] },
        ],
      }),
    );
    expect(defects).toEqual(
      expect.arrayContaining([
        { kind: 'FIELD_MISSING', field: 'owner' },
        { kind: 'FIELD_MISSING', field: 'runbook' },
        { kind: 'FIELD_MISSING', field: 'fields' },
        { kind: 'LABEL_IS_IDENTIFIER', label: 'user_id' },
        { kind: 'LABEL_UNBOUNDED', label: 'bucket' },
      ]),
    );
    expect(defects).toHaveLength(5);
  });
});

describe('reviewSignalInventory', () => {
  it('splits defect-free, incomplete and structural definitions', () => {
    const review = reviewSignalInventory([
      def(),
      def({ name: 'waiting', owner: null, threshold: null }),
      def({ name: 'bad_field', fields: ['student_name', 'route'] }),
      def({ name: 'bad_provider', provider: 'datadog' }),
      def({
        name: 'bad_labels',
        labels: [
          { name: 'tenant_id', values: ['x'] },
          { name: 'u', values: [] },
        ],
      }),
      def(),
    ]);
    expect(review.ready.map((d) => d.name)).toEqual([
      'backend_request',
      'bad_field',
      'bad_provider',
      'bad_labels',
      'backend_request',
    ]);
    expect(review.incomplete).toEqual([
      { signal: 'waiting', missingFields: ['threshold', 'owner'] },
    ]);
    expect(review.structural).toEqual(
      expect.arrayContaining([
        { kind: 'FIELD_FORBIDDEN', signal: 'bad_field', field: 'student_name' },
        {
          kind: 'PROVIDER_NOT_APPROVED',
          signal: 'bad_provider',
          provider: 'datadog',
        },
        {
          kind: 'LABEL_IS_IDENTIFIER',
          signal: 'bad_labels',
          label: 'tenant_id',
        },
        { kind: 'LABEL_UNBOUNDED', signal: 'bad_labels', label: 'u' },
        { kind: 'DUPLICATE_SIGNAL', signal: 'backend_request' },
      ]),
    );
    expect(review.structural).toHaveLength(5);
  });

  it('a null provider is not a structural defect', () => {
    expect(reviewSignalInventory([def({ provider: null })]).structural).toEqual(
      [],
    );
  });
});

describe('assertSignalInventoryShape', () => {
  it('returns the review when there are no structural defects', () => {
    const review = assertSignalInventoryShape([
      def(),
      def({ name: 'other', owner: null }),
    ]);
    expect(review.ready).toHaveLength(1);
    expect(review.incomplete).toHaveLength(1);
  });

  it('throws a summary naming every structural defect', () => {
    expect(() =>
      assertSignalInventoryShape([
        def({ provider: 'datadog' }),
        def({ fields: ['email'] }),
      ]),
    ).toThrow(
      /rejected \(FR-001\/FR-002\): PROVIDER_NOT_APPROVED:backend_request, DUPLICATE_SIGNAL:backend_request, FIELD_FORBIDDEN:backend_request/,
    );
  });
});
