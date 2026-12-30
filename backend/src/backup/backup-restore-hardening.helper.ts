import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';

/**
 * Feature 81 FR-003 hardening of the tenant restore ceremony.
 *
 * - The typed destructive confirmation is the exact literal below, validated
 *   at runtime by `@Equals` on the DTO (INV-SEC-013); truthiness, coercion or
 *   a different string never authorizes the restore.
 * - The restore requires an Idempotency-Key (SECURITY_SPEC 1.5). The global
 *   IdempotencyInterceptor then replays the same key with the same operation
 *   and answers a different payload with the typed 409
 *   IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST.
 * - The result states which committed effects the restore did not and could
 *   not undo, so an operator never reads "restored" as "rewound".
 */
export const RESTORE_CONFIRMATION_LITERAL = 'RESTORE_TENANT_DATA' as const;

/** Rejects a restore that carries no Idempotency-Key header. */
export function requireRestoreIdempotencyKey(
  idempotencyKey: string | string[] | undefined,
  legacyKey: string | string[] | undefined,
): string {
  const raw = idempotencyKey ?? legacyKey;
  const key = Array.isArray(raw) ? raw[0] : raw;
  if (typeof key !== 'string' || key.trim().length === 0) {
    throw new DomainException(
      ErrorCode.VALIDATION_FIELD_REQUIRED,
      'A tenant restore requires an Idempotency-Key header.',
      { field: 'Idempotency-Key' },
    );
  }
  return key;
}

export interface RestoreNotUndoneItem {
  effectClass:
    | 'PROVIDER_EFFECTS'
    | 'DELIVERED_MESSAGES'
    | 'AUDIT_AND_IDEMPOTENCY_RECORDS'
    | 'TABLES_OUTSIDE_RESTORE_ALLOWLIST';
  description: string;
  /** Tables named only for the allowlist class; never row data. */
  tables?: string[];
  remedy:
    | 'RECONCILE_BY_ORIGINAL_IDENTITY'
    | 'MANUAL_REVIEW'
    | 'NONE_RETAINED_BY_DESIGN';
}

/**
 * FR-003: the committed effects a tenant restore leaves in place. The list is
 * structural (it names effect classes and table names, never row content),
 * so it is safe in the response and the audit fact.
 */
export function describeRestoreNotUndone(
  restorableTables: readonly string[],
  exportableTables: readonly string[],
): RestoreNotUndoneItem[] {
  const outside = exportableTables.filter((t) => !restorableTables.includes(t));
  const items: RestoreNotUndoneItem[] = [
    {
      effectClass: 'PROVIDER_EFFECTS',
      description:
        'Payments, refunds and other provider-side effects committed after the backup stay effected at the provider; they are reconciled by their original idempotency identity and never re-issued.',
      remedy: 'RECONCILE_BY_ORIGINAL_IDENTITY',
    },
    {
      effectClass: 'DELIVERED_MESSAGES',
      description:
        'Messages, notifications and e-mails already delivered cannot be recalled by a restore.',
      remedy: 'MANUAL_REVIEW',
    },
    {
      effectClass: 'AUDIT_AND_IDEMPOTENCY_RECORDS',
      description:
        'Audit facts and idempotency records are retained so the restore and every earlier effect stay attributable and non-repeatable.',
      remedy: 'NONE_RETAINED_BY_DESIGN',
    },
  ];
  if (outside.length > 0) {
    items.push({
      effectClass: 'TABLES_OUTSIDE_RESTORE_ALLOWLIST',
      description:
        'Exported tables outside the restore allowlist keep their current rows.',
      tables: [...outside],
      remedy: 'MANUAL_REVIEW',
    });
  }
  return items;
}
