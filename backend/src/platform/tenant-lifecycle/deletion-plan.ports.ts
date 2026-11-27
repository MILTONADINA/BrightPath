import { Injectable } from '@nestjs/common';
import type { DeletionStore } from './dto/deletion-plan.dto';

/**
 * Ports for tenant deletion plans (feature 36 FR-019, FR-020; LB-08-RETENTION).
 * Every default fails closed: no counsel policy row, holds unknown, execution
 * not admitted, store executor unconfigured.
 */

/** One counsel-approved data-class disposition for one store. */
export interface DeletionPolicyClass {
  data_class: string;
  store: DeletionStore;
  action: 'purge' | 'retain';
  /** Financial, academic, audit and other immutable history is retained by design. */
  immutable_history: boolean;
  /** Disclosed when the store cannot honour the purge (e.g. backup age-out). */
  irreversible_omission: string | null;
}

/** Versioned counsel policy row (LB-08 matrix) for one jurisdiction. */
export interface DeletionRetentionPolicy {
  policy_ref: string;
  version: string;
  jurisdiction: string;
  classes: DeletionPolicyClass[];
}

export const DELETION_RETENTION_POLICY = Symbol('DELETION_RETENTION_POLICY');

export interface DeletionRetentionPolicyPort {
  /** The current approved row, or null when counsel has set none. */
  read(jurisdiction: string): Promise<DeletionRetentionPolicy | null>;
}

/** LB-08-RETENTION: no period is defaulted in code; absent row means refuse to purge. */
@Injectable()
export class NoCounselRetentionPolicy implements DeletionRetentionPolicyPort {
  read(): Promise<DeletionRetentionPolicy | null> {
    return Promise.resolve(null);
  }
}

export interface LegalHold {
  hold_ref: string;
  /** '*' matches every data class / store. */
  data_class: string;
  store: DeletionStore | '*';
}

export type LegalHoldReading =
  { status: 'known'; holds: LegalHold[] } | { status: 'unknown' };

export const DELETION_LEGAL_HOLDS = Symbol('DELETION_LEGAL_HOLDS');

export interface DeletionLegalHoldPort {
  activeHolds(tenantId: string): Promise<LegalHoldReading>;
}

/** No hold register exists yet: holds are unknown, so every item is held. */
@Injectable()
export class UnknownLegalHolds implements DeletionLegalHoldPort {
  activeHolds(): Promise<LegalHoldReading> {
    return Promise.resolve({ status: 'unknown' });
  }
}

export const DELETION_EXECUTION_ADMISSION = Symbol(
  'DELETION_EXECUTION_ADMISSION',
);

export interface DeletionExecutionAdmissionPort {
  /** True only when a signed release profile admits TENANT_DELETE_EXECUTE. */
  isAdmitted(): boolean;
}

/** FR-020 (LB-06-F12): not enabled in FIRST_SCHOOL_PORTAL_V1; retain-and-restrict. */
@Injectable()
export class DeletionExecutionNotAdmitted implements DeletionExecutionAdmissionPort {
  isAdmitted(): boolean {
    return false;
  }
}

export interface DeletionStoreEffect {
  tenantId: string;
  planId: string;
  /** Stable idempotency key for the store effect: a retry never repeats it. */
  itemId: string;
  store: DeletionStore;
  dataClass: string;
}

export type DeletionStoreResult = 'purged' | 'failed' | 'indeterminate';

export const DELETION_STORE_EXECUTOR = Symbol('DELETION_STORE_EXECUTOR');

export interface DeletionStoreExecutorPort {
  apply(effect: DeletionStoreEffect): Promise<DeletionStoreResult>;
}

/** No store adapter is bound: every effect stays indeterminate (nothing purged). */
@Injectable()
export class UnconfiguredDeletionStoreExecutor implements DeletionStoreExecutorPort {
  apply(): Promise<DeletionStoreResult> {
    return Promise.resolve('indeterminate');
  }
}
