import {
  LMS_PARTITION_TABLES,
  admitLmsMigrations,
  protectedPartitionFor,
  type LmsMigrationFile,
} from './lms-migration-admission.helper';

/**
 * gb1/gb3 review follow-ups (OWNER-DECISIONS 2026-11-18): FR-004 provenance is a
 * row version AND an operation column; protected payloads stay in partitions
 * unless the row holds only a uuid / foreign-key pointer; the CONTROL_PLANE scope
 * exemption is closed, declared and learner-free.
 */
const PARTITIONS: LmsMigrationFile = {
  name: '20261110171436_lms_partitions.sql',
  sql: Object.values(LMS_PARTITION_TABLES)
    .map(
      (table) => `
        CREATE TABLE public.${table} (id uuid PRIMARY KEY, tenant_id uuid NOT NULL, organization_id uuid NOT NULL);
        ALTER TABLE public.${table} ENABLE ROW LEVEL SECURITY;
        CREATE POLICY ${table}_deny ON public.${table} FOR ALL TO anon, authenticated USING (false);`,
    )
    .join('\n'),
};

const draft = (sql: string): LmsMigrationFile[] => [
  PARTITIONS,
  { name: '20261110999999_draft_lms.sql', sql },
];

/** A scoped, RLS-protected table with the given extra columns. */
const scoped = (columns: string, table = 'lms_draft'): string => `
  CREATE TABLE public.${table} (id uuid PRIMARY KEY, tenant_id uuid NOT NULL, organization_id uuid NOT NULL, ${columns});
  ALTER TABLE public.${table} ENABLE ROW LEVEL SECURITY;
  CREATE POLICY ${table}_deny ON public.${table} FOR ALL TO anon, authenticated USING (false);`;

const missing = (sql: string, table = 'lms_draft'): string[] =>
  admitLmsMigrations(draft(sql)).findings.find((f) => f.table === table)
    ?.missing ?? [];

describe('GBFIX-F1 provenance is a row version AND an operation column', () => {
  it('GBFIX-F1-actor-only: (tenant_id, organization_id, created_by) is refused', () => {
    expect(missing(scoped('created_by uuid NOT NULL'))).toEqual(['provenance']);
  });

  it('GBFIX-F1-foreign-version: created_by + published_at + calendar_version is refused, and the instant is not authority', () => {
    expect(
      missing(
        scoped(
          'created_by uuid NOT NULL, published_at timestamptz, calendar_version integer NOT NULL',
        ),
      ),
    ).toEqual(['provenance', 'timestamp-authority']);
  });

  it.each([
    ['version_no integer NOT NULL'],
    ['operation_id uuid NOT NULL'],
    ['policy_version integer NOT NULL, intent_id uuid NOT NULL'],
    ['thresholds_version text NOT NULL, idempotency_key text NOT NULL'],
    ['calendar_version integer, operation_id uuid'],
    ['version_no integer, actor_id uuid, request_digest text'],
    ['version_no integer, provider_event_id text, receipt_ref text'],
    ['row_version integer, evidence_ref text, policy_ref text'],
  ])('GBFIX-F1-half-provenance: %s is refused', (columns) => {
    expect(missing(scoped(columns))).toEqual(['provenance']);
  });

  it.each([
    ['version_no integer NOT NULL, operation_id uuid NOT NULL'],
    ['row_version integer NOT NULL, submit_intent_id uuid'],
    ['version integer NOT NULL, idempotency_key text NOT NULL'],
    ['row_version integer, intent_id uuid, published_at timestamptz'],
  ])('GBFIX-F1-admitted: %s is admitted', (columns) => {
    expect(admitLmsMigrations(draft(scoped(columns)))).toEqual({
      admitted: true,
      findings: [],
    });
  });
});

describe('GBFIX-F2 protected payloads stay in their partitions', () => {
  const PROV = 'version_no integer NOT NULL, operation_id uuid NOT NULL';

  it('GBFIX-F2-moderation-text: moderation_reason / moderation_comment text are refused', () => {
    expect(
      missing(
        scoped(`${PROV}, moderation_reason text, moderation_comment text`),
      ),
    ).toEqual([
      `partition:${LMS_PARTITION_TABLES.moderation}`,
      `partition:${LMS_PARTITION_TABLES.moderation}`,
    ]);
    expect(protectedPartitionFor('moderator_note')).toBe(
      LMS_PARTITION_TABLES.moderation,
    );
  });

  it('GBFIX-F2-moderation-state: only moderation_state and moderation_required stay on the row', () => {
    expect(
      missing(
        scoped(
          `${PROV}, moderation_state text NOT NULL, moderation_required boolean`,
        ),
      ),
    ).toEqual([]);
    expect(protectedPartitionFor('moderation_status')).toBe(
      LMS_PARTITION_TABLES.moderation,
    );
  });

  it('GBFIX-F2-research-jsonb-ref: research_data_ref jsonb is refused', () => {
    expect(missing(scoped(`${PROV}, research_data_ref jsonb`))).toEqual([
      `partition:${LMS_PARTITION_TABLES.research}`,
    ]);
  });

  it('GBFIX-F2-accommodation-text-ref: accommodation_details_ref text is refused', () => {
    expect(missing(scoped(`${PROV}, accommodation_details_ref text`))).toEqual([
      `partition:${LMS_PARTITION_TABLES.accommodation}`,
    ]);
  });

  it('GBFIX-F2-wrong-fk: a text reference to a table other than its partition is refused', () => {
    expect(
      missing(
        scoped(
          `${PROV}, accommodation_rule_ref text REFERENCES public.${LMS_PARTITION_TABLES.research}(id)`,
        ),
      ),
    ).toEqual([`partition:${LMS_PARTITION_TABLES.accommodation}`]);
  });

  it('GBFIX-F2-pointer: a uuid pointer or a foreign key to the partition stays on the row', () => {
    expect(
      missing(
        scoped(
          `${PROV}, accommodation_version_id uuid, research_consent_id UUID NOT NULL, ` +
            `moderation_record_ref text REFERENCES public.${LMS_PARTITION_TABLES.moderation}(id), ` +
            `accommodation_rule_ref text, ` +
            `CONSTRAINT draft_acc_fk FOREIGN KEY (accommodation_rule_ref) REFERENCES public.${LMS_PARTITION_TABLES.accommodation}(id)`,
        ),
      ),
    ).toEqual([]);
  });

  it('GBFIX-F2-answer-key-pointer: an answer-key pointer is never exempt', () => {
    expect(missing(scoped(`${PROV}, answer_key_ref uuid`))).toEqual([
      `partition:${LMS_PARTITION_TABLES.answer_key}`,
    ]);
  });
});

describe('GBFIX-F3 CONTROL_PLANE scope exemption is closed, declared and learner-free', () => {
  const HEADER = `-- Feature 69 measurement evidence.
-- lms_measurement_evidence has no tenant_id: closed catalogue class
-- CONTROL_PLANE (STRUCT-CLOSED-CLASS); server-derived scope.
`;
  const control = (columns: string, table = 'lms_measurement_evidence') => `
    CREATE TABLE public.${table} (id uuid PRIMARY KEY, profile_id text NOT NULL, version_no integer NOT NULL, operation_id uuid NOT NULL${columns});
    ALTER TABLE public.${table} ENABLE ROW LEVEL SECURITY;
    CREATE POLICY ${table}_deny ON public.${table} FOR ALL TO anon, authenticated USING (false);`;

  it('GBFIX-F3-declared: the declared closed-class table is admitted without scope columns', () => {
    expect(admitLmsMigrations(draft(HEADER + control('')))).toEqual({
      admitted: true,
      findings: [],
    });
  });

  it('GBFIX-F3-learner-column: a lms_measurement_evidence table carrying learner_id is refused', () => {
    expect(
      missing(
        HEADER + control(', learner_id uuid'),
        'lms_measurement_evidence',
      ),
    ).toEqual([
      'scope:tenant_id',
      'scope:organization_id',
      'control-plane:learner-column:learner_id',
    ]);
    expect(
      missing(
        HEADER + control(', principal_id uuid'),
        'lms_measurement_evidence',
      ),
    ).toContain('control-plane:learner-column:principal_id');
  });

  it('GBFIX-F3-undeclared: without the header class declaration the scope columns are required', () => {
    expect(missing(control(''), 'lms_measurement_evidence')).toEqual([
      'scope:tenant_id',
      'scope:organization_id',
    ]);
  });

  it('GBFIX-F3-closed-list: another table cannot claim the class by declaring it', () => {
    const header = HEADER.replace(
      /lms_measurement_evidence/g,
      'lms_other_metrics',
    );
    expect(
      missing(header + control('', 'lms_other_metrics'), 'lms_other_metrics'),
    ).toEqual(['scope:tenant_id', 'scope:organization_id']);
  });
});
