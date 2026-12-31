/**
 * FR-014 (BP-FEE-ITEM-001) wire shapes, copied from backend/openapi.json:
 * FinanceFeeItemResponseDto, FinanceFeeItemPageDto, FinanceFeeItemCreateDto
 * and FinanceFeeItemSupersedeDto. Amounts are exact decimal strings and are
 * never turned into numbers on the client.
 */
import type { FeePolicyDueRule } from './collection-fee-types';

export type FeeItemStatus = 'current' | 'superseded';

/** FinanceFeeItemResponseDto: one version of one fee item lineage. */
export interface FeeItem {
  id: string;
  item_key: string;
  version: number;
  status: FeeItemStatus;
  supersedes_id: string | null;
  organization_id: string;
  academic_year_id: string;
  term_id: string | null;
  cohort_grade_level_id: string;
  name: string;
  category: string;
  /** Exact decimal string, e.g. "1500.00". */
  amount: string;
  currency: string;
  due_rule: FeePolicyDueRule;
  due_offset: number;
}

/** FinanceFeeItemPageDto: `next_cursor` is the last id; `complete` means no further page. */
export interface FeeItemPage {
  data: FeeItem[];
  next_cursor: string | null;
  complete: boolean;
}

/** The value fields shared by create and supersede (both DTOs require them). */
export interface FeeItemValueFields {
  name: string;
  category: string;
  amount: string;
  due_rule: FeePolicyDueRule;
  due_offset: number;
}

/** FinanceFeeItemCreateDto without `intent_id` (the API adds it). */
export interface FeeItemCreateFields extends FeeItemValueFields {
  organization_id: string;
  academic_year_id: string;
  /** Omitted for a year-wide item. */
  term_id?: string;
  cohort_grade_level_id: string;
  currency: string;
  replaces_fee_structure_id?: string;
  replaces_fee_item_id?: string;
}

/**
 * FinanceFeeItemSupersedeDto without `intent_id`. School, cohort and currency
 * must equal the current version; `expected_version` is the compare-and-set.
 */
export interface FeeItemSupersedeFields extends FeeItemValueFields {
  expected_version: number;
  currency: string;
  organization_id: string;
  cohort_grade_level_id: string;
}
