import { FINANCE_ADJUSTMENTS_OPERATIONS } from '../finance-adjustments/finance-adjustments.catalogue';
import { FINANCE_COLLECTION_OPERATION_CATALOGUE } from '../finance-collection/contracts/finance-collection-operation.catalogue';

/**
 * E5 (ADR-007 finance journey): the bindings the feature-18 and feature-19
 * finance catalogues declare, as one list shared by the backend shape spec and
 * the repository-level agreement test that reads
 * docs/product/PRODUCT_REQUIREMENT_REGISTER.csv (INV-VERIFY-097: the canonical
 * backend mount carries only backend/, so no *.spec.ts reads that CSV).
 */
export interface FinanceBinding {
  /** catalogue_operation_id the release-catalogue entry must carry */
  id: string;
  /** row in docs/product/PRODUCT_REQUIREMENT_REGISTER.csv */
  requirement: string;
  /** HTTP binding the release catalogue and the generated inventory list */
  binding: string;
}

export const FINANCE_ADJUSTMENTS_BINDINGS: FinanceBinding[] =
  FINANCE_ADJUSTMENTS_OPERATIONS.map((operation) => ({
    id: operation.id,
    requirement: operation.row,
    binding: `${operation.method} /api/v1${operation.path}`,
  }));

export const FINANCE_COLLECTION_BINDINGS: FinanceBinding[] =
  FINANCE_COLLECTION_OPERATION_CATALOGUE.map((contract) => ({
    id: contract.catalogueOperationId,
    requirement: contract.requirementId,
    binding: `${contract.method} /api/v1${contract.path}`,
  }));

export const FINANCE_BINDINGS: FinanceBinding[] = [
  ...FINANCE_ADJUSTMENTS_BINDINGS,
  ...FINANCE_COLLECTION_BINDINGS,
];

export const FINANCE_BINDING_IDS = new Set(
  FINANCE_BINDINGS.map((row) => row.id),
);
