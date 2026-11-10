/**
 * FR-001 / US-90.1 (BP-BLUEPRINT-0579-001): transcript issuer, grading scale,
 * GPA rule, issuer schema, fee and disclosure policy are each effective-dated,
 * versioned, per-institution inputs. With one missing, the operation that needs
 * it answers "not configured" and names the missing authority. Nothing is
 * inferred: no 4.0 scale, 0-100 range, letter table, fee or official authority.
 */

export type AuthorityKey =
  | 'grading_scale'
  | 'gpa_rule'
  | 'issuer_schema'
  | 'fee_schedule'
  | 'disclosure_policy';

export type TranscriptOperation =
  'grade_mapping' | 'gpa' | 'official_transcript' | 'fee';

/** Authorities each operation needs before it may answer. */
export const OPERATION_AUTHORITIES: Record<
  TranscriptOperation,
  readonly AuthorityKey[]
> = {
  grade_mapping: ['grading_scale'],
  gpa: ['grading_scale', 'gpa_rule'],
  official_transcript: [
    'grading_scale',
    'gpa_rule',
    'issuer_schema',
    'disclosure_policy',
  ],
  fee: ['fee_schedule'],
};

/** Per-tenant authority inputs. `null` or `undefined` means not configured. */
export type TenantAuthorityConfig = Partial<
  Record<AuthorityKey, unknown | null>
>;

export interface NotConfiguredAnswer {
  status: 'not_configured';
  operation: TranscriptOperation;
  missing: AuthorityKey[];
}

export type OperationReadiness = { status: 'ready' } | NotConfiguredAnswer;

/** Whether an operation may run, and if not, which authorities are missing. */
export function operationReadiness(
  operation: TranscriptOperation,
  config: TenantAuthorityConfig,
): OperationReadiness {
  const missing = OPERATION_AUTHORITIES[operation].filter(
    (key) => config[key] === undefined || config[key] === null,
  );
  return missing.length === 0
    ? { status: 'ready' }
    : { status: 'not_configured', operation, missing };
}
