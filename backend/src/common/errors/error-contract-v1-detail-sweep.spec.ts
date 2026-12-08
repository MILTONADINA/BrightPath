/**
 * BP-ERROR-CONTRACT-001 FR-003 (INV-VERIFY-013) - registering a code makes the
 * HttpExceptionFilter keep only the entry's `details` allowlist, so a code
 * that used to pass details must still carry every key a client reads.
 *
 * The rows below are the 2026-11-22 throw-site sweep of every code that
 * error-contract-v1-rows.ts registers, written out literally (not computed
 * from the registry): the detail keys each throw site emits, intersected with
 * the keys a client or contract test reads. A shape redactDetails cannot carry
 * (typed issue objects, nested objects) keeps its code unregistered instead,
 * and those rows prove the details still pass whole.
 */
import { DomainException } from './domain.exception';
import { ErrorCode } from './error-codes';
import { registryEntryFor } from './error-contract.registry';
import { filterException } from '../filters/error-envelope.fixture';

const REQ = 'BP-ERROR-CONTRACT-001';
const LEARNER = '0f5f6a7e-1111-4a22-8a33-000000000001';

interface SweepRow {
  readonly code: string;
  /** Throw site that emits the details. */
  readonly site: string;
  /** Client or contract test that reads the kept keys. */
  readonly reader: string;
  readonly details: Record<string, unknown>;
  /** The keys the reader needs, with the value it must receive. */
  readonly kept: Record<string, unknown>;
}

/** Registered V1 codes: the allowlist keeps each key a client reads. */
const REGISTERED_ROWS: readonly SweepRow[] = [
  {
    code: 'GRADE.SUBMISSION.INCOMPLETE',
    site: 'academic-publication/grade-submission.service.ts',
    reader: 'apps/portal/.../lifecycle-entry/use-grade-submission.ts',
    details: { missing_count: 2, unexpected_count: 1 },
    kept: { missing_count: 2, unexpected_count: 1 },
  },
  {
    code: 'GRADE.SUBMISSION.INCOMPLETE',
    site: 'academic-publication/grade-submission.service.ts',
    reader: 'apps/portal/.../lifecycle-entry/use-grade-submission.ts',
    details: { learner_id: LEARNER },
    kept: { learner_id: LEARNER },
  },
  {
    code: 'GRADE.VERSION.STALE_BASE',
    site: 'academic-publication/grade-submission.service.ts',
    reader: 'apps/portal/.../lifecycle-entry/use-grade-submission.ts',
    details: { learner_id: LEARNER, current_version: 3 },
    kept: { learner_id: LEARNER, current_version: 3 },
  },
  {
    code: 'TENANT.RESTRICTED',
    site: 'tenancy-lifecycle/lifecycle-boundary.guard.ts',
    reader: 'apps/portal/.../tenancy-lifecycle/tenant-restriction-signal.ts',
    details: { boundary: 'restriction' },
    kept: { boundary: 'restriction' },
  },
  {
    code: 'FINANCE.FEE_POLICY.AMBIGUOUS',
    site: 'finance/fee-policy-validation.helper.ts',
    reader: 'packages/shared/src/api/error-envelope.ts safeFieldPaths',
    details: { fields: ['due_rule', 'due_offset'] },
    kept: { fields: ['due_rule', 'due_offset'] },
  },
  {
    code: 'SECURITY.FIELD.NOT_ALLOWED',
    site: 'common/security-content/authority-field.guard.ts',
    reader: 'packages/shared/src/api/error-envelope.ts safeFieldPaths',
    details: { fields: ['body.role:authority'] },
    kept: { fields: ['body.role:authority'] },
  },
  {
    code: 'OPERATION.NOT_PERMITTED',
    site: 'boarding/boarding-redacting-exception.filter.ts (FR-013)',
    reader: 'backend/src/boarding/boarding-redaction.spec.ts',
    details: { bed_number: 'B-4' },
    kept: { bed_number: 'B-4' },
  },
];

const CORRECTIONS = [
  { field: 'external_identifier', reason: 'mapping_not_effective', code: 'X' },
];

/** Codes whose detail shape an allowlist cannot carry: unregistered, details whole. */
const PENDING_SHAPE_ROWS: readonly SweepRow[] = [
  ...[
    ErrorCode.INTEGRATION_CANDIDATE_NOT_ADMITTED,
    ErrorCode.SCHEMA_VERSION_EXPIRED,
    ErrorCode.AMBIGUOUS_IDENTITY,
    ErrorCode.IDENTIFIER_MAPPING_NOT_EFFECTIVE,
    ErrorCode.IDENTITY_MAPPING_REQUIRED,
  ].map((code) => ({
    code: code as string,
    site: 'export/provider-data-exchange.helper.ts exchangeRefusal',
    reader:
      'apps/portal/src/lib/api/provider-data-exchange.ts toExchangeProblem',
    details: { submission_id: 'sub-1', corrections: CORRECTIONS },
    kept: { corrections: CORRECTIONS },
  })),
  {
    code: 'EXCHANGE.IDENTITY.MAPPING_REQUIRED',
    site: 'export/provider-data-exchange-import.helper.ts importRefusal',
    reader:
      'apps/portal/src/lib/api/provider-data-exchange.ts toExchangeProblem',
    details: { kind: 'result', persisted: false, corrections: CORRECTIONS },
    kept: { corrections: CORRECTIONS },
  },
];

function emittedDetails(row: SweepRow): Record<string, unknown> | undefined {
  const filtered = filterException(
    new DomainException(row.code as ErrorCode, 'safe', row.details),
  );
  return filtered.body.error.details as Record<string, unknown> | undefined;
}

describe(`${REQ} V1 registration keeps the details clients read`, () => {
  it(`${REQ} SEC-028: client-support detail projection is registered and keeps the reviewed shape`, () => {
    const row = {
      code: 'CLIENT.VERSION.UNSUPPORTED',
      site: 'common/interceptors/client-version.interceptor.ts',
      reader: 'common/interceptors/client-version.interceptor.spec.ts',
      details: {
        retryable: false,
        safe_details: { minimum_supported_build: 100, update_target: '/' },
      },
      kept: {
        safe_details: { minimum_supported_build: 100, update_target: '/' },
      },
    };
    expect(registryEntryFor(row.code)).not.toBeNull();
    expect(emittedDetails(row)).toMatchObject(row.kept);
  });
  it.each(REGISTERED_ROWS)(
    `${REQ} FR-003: registered $code keeps the keys $reader reads`,
    (row) => {
      expect(registryEntryFor(row.code)).not.toBeNull();
      expect(emittedDetails(row)).toMatchObject(row.kept);
    },
  );

  it.each(PENDING_SHAPE_ROWS)(
    `${REQ} FR-003: $code stays unregistered so $reader gets its details whole`,
    (row) => {
      expect(registryEntryFor(row.code)).toBeNull();
      expect(emittedDetails(row)).toMatchObject(row.kept);
    },
  );

  it(`${REQ} FR-003: a registered code still drops a key its allowlist does not name`, () => {
    const details = emittedDetails({
      code: 'OPERATION.NOT_PERMITTED',
      site: 'boarding-redaction.spec',
      reader: 'boarding-redaction.spec',
      details: { bed_number: 'B-4', welfare_note: 'counselling referral' },
      kept: {},
    });
    expect(details).toEqual({ bed_number: 'B-4' });
  });
});
