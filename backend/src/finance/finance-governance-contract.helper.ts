import { BadRequestException, ConflictException } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import { MONEY_OPERATIONS } from '../common/graph-provider-money-messages-identity-policy-helper';
import { isGovernedCurrency } from './governed-money.helper';

/** J175/J196, standing answers A1–A4: values belong to an institution, not seeds. */
export const FINANCE_GOVERNANCE_FAMILIES = [
  'FUND_POLICY',
  'PROVIDER_POLICY',
  'FUND',
  'PROVIDER',
] as const;
export type FinanceGovernanceFamily =
  (typeof FINANCE_GOVERNANCE_FAMILIES)[number];
export interface FinanceGovernanceActor {
  tenantId: string;
  organizationId: string;
  userId: string;
  mfaVerified: boolean;
  impersonated: boolean;
}
export interface GovernanceVersion {
  id: string;
  tenant_id: string;
  organization_id: string;
  family: FinanceGovernanceFamily;
  subject_ref: string;
  version: number;
  draft_id: string;
  policy_version_id: string | null;
  supersedes_id: string | null;
  event_kind: 'PUBLISH' | 'RETIRE';
  content: Prisma.JsonObject;
  effective_from: Date;
  effective_to: Date;
  fund_id: string | null;
  provider_decision_id: string | null;
}
export interface GovernanceDraft {
  id: string;
  family: FinanceGovernanceFamily;
  subject_ref: string;
  content: Prisma.JsonObject;
  created_by: string;
}
export interface GovernancePublication {
  intent_id: string;
  draft_id: string;
  expected_previous_id: string | null;
  event_kind: 'PUBLISH' | 'RETIRE';
  effective_from: string;
  effective_to: string;
  reason: string;
  evidence_ref: string;
  provenance_ref: string;
}
export function governanceUnavailable(): never {
  throw new ConflictException({
    code: 'FINANCE.GOVERNANCE.NOT_AVAILABLE',
    message:
      'Not available until the institution publishes a current policy and decision.',
  });
}
export function governanceConflict(): never {
  throw new ConflictException({ code: 'FINANCE.GOVERNANCE.VERSION_CONFLICT' });
}
export function invalidGovernance(): never {
  throw new BadRequestException({ code: 'FINANCE.GOVERNANCE.INVALID' });
}
function object(value: Prisma.JsonValue | undefined): Prisma.JsonObject {
  if (!value || Array.isArray(value) || typeof value !== 'object')
    invalidGovernance();
  return value;
}
export function governanceText(value: Prisma.JsonValue | undefined): string {
  if (typeof value !== 'string' || !value.trim() || value.length > 500)
    invalidGovernance();
  return value;
}
const FUND_FIELDS = [
  'purpose_ref',
  'currency',
  'custody_ref',
  'retirement_rule_ref',
];
const PROVIDER_FIELDS = [
  'operation',
  'provider',
  'product_version',
  'account_ref',
  'environment',
  'country',
  'currency',
  'custody_ref',
  'retirement_rule_ref',
  'evidence_state',
];
function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}
function isFieldSet(value: unknown): boolean {
  return (
    isRecord(value) &&
    Object.entries(value).every(
      ([name, field]) =>
        (FUND_FIELDS.includes(name) || PROVIDER_FIELDS.includes(name)) &&
        (field === null || typeof field === 'string'),
    )
  );
}
/**
 * The request boundary: known school fields holding text, or up to 100 such
 * rules. What each family requires stays with validateGovernanceContent.
 */
export function isGovernanceContentShape(content: unknown): boolean {
  if (!isRecord(content) || !('rules' in content)) return isFieldSet(content);
  const { rules, ...others } = content;
  return (
    Object.keys(others).length === 0 &&
    Array.isArray(rules) &&
    rules.length <= 100 &&
    rules.every(isFieldSet)
  );
}
export function validateGovernanceContent(
  family: FinanceGovernanceFamily,
  content: Prisma.JsonObject,
): void {
  if (!FINANCE_GOVERNANCE_FAMILIES.includes(family)) invalidGovernance();
  if (family === 'FUND_POLICY' || family === 'PROVIDER_POLICY') {
    if (
      Object.keys(content).some((field) => field !== 'rules') ||
      !Array.isArray(content.rules) ||
      !content.rules.length ||
      content.rules.length > 100
    )
      invalidGovernance();
    for (const rule of content.rules)
      validateGovernanceContent(
        family === 'FUND_POLICY' ? 'FUND' : 'PROVIDER',
        object(rule),
      );
    return;
  }
  governanceText(content.custody_ref);
  const allowed = family === 'FUND' ? FUND_FIELDS : PROVIDER_FIELDS;
  if (Object.keys(content).some((field) => !allowed.includes(field)))
    invalidGovernance();
  governanceText(content.retirement_rule_ref);
  if (family === 'FUND') {
    governanceText(content.purpose_ref);
    if (!isGovernedCurrency(governanceText(content.currency)))
      invalidGovernance();
    return;
  }
  // This finance job does not authorize messaging, identity or platform billing.
  if (
    !MONEY_OPERATIONS.some(
      (operation) => operation === governanceText(content.operation),
    )
  )
    invalidGovernance();
  for (const field of ['provider', 'product_version', 'account_ref'])
    if (
      governanceText(content[field]).length >
      (field === 'account_ref' ? 120 : 60)
    )
      invalidGovernance();
  if (!['SANDBOX', 'LIVE'].includes(governanceText(content.environment)))
    invalidGovernance();
  if (!/^[A-Z]{2}$/.test(governanceText(content.country))) invalidGovernance();
  if (content.operation === 'TOKENIZE') {
    if (content.currency !== null) invalidGovernance();
  } else if (!isGovernedCurrency(governanceText(content.currency)))
    invalidGovernance();
  if (!['CLEAR', 'UNKNOWN'].includes(governanceText(content.evidence_state)))
    invalidGovernance();
}
export function policyAllows(
  policy: GovernanceVersion,
  content: Prisma.JsonObject,
): boolean {
  // Exact school-authored values; a new policy never re-evaluates prior versions.
  return (
    Array.isArray(policy.content.rules) &&
    policy.content.rules.some(
      (rule) =>
        rule !== null &&
        typeof rule === 'object' &&
        !Array.isArray(rule) &&
        Object.keys(rule).length === Object.keys(content).length &&
        Object.entries(content).every(([name, value]) => rule[name] === value),
    )
  );
}
