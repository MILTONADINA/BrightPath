/**
 * Plan Matrix - Maps Plans to Features and Limits
 * Single source of truth for plan entitlements
 */

export type PlanType = "standalone" | "group";
export type PlanCode = 
  | "standalone-free" 
  | "standalone-basic" 
  | "standalone-pro" 
  | "standalone-enterprise"
  | "group-core"
  | "group-standard"
  | "group-enterprise";
export type StandalonePlanCode = Extract<PlanCode, `standalone-${string}`>;
export type GroupPlanCode = Extract<PlanCode, `group-${string}`>;

export type LimitPeriod = "day" | "month" | "term" | "year";

export interface FeatureLimit {
  value: number;
  period: LimitPeriod;
  unit?: string; // e.g., "pages", "minutes", "items", "messages"
}

export interface PlanDefinition {
  code: PlanCode;
  name: string;
  type: PlanType;
  features: string[]; // feature_ids from registry
  limits: Record<string, FeatureLimit>;
  role_overrides?: Record<string, string[]>; // feature_id -> allowed roles for this plan
}

import { STANDALONE_PLANS } from './plan-matrix-standalone';
import { GROUP_PLANS } from './plan-matrix-group';

export const PLAN_MATRIX: Record<PlanCode, PlanDefinition> = {
  ...STANDALONE_PLANS,
  ...GROUP_PLANS,
};

// Helper functions
export function getPlan(planCode: PlanCode): PlanDefinition | undefined {
  return PLAN_MATRIX[planCode];
}

export function getPlanFeatures(planCode: PlanCode): string[] {
  return PLAN_MATRIX[planCode]?.features || [];
}

export function getPlanLimit(planCode: PlanCode, limitKey: string): FeatureLimit | undefined {
  return PLAN_MATRIX[planCode]?.limits[limitKey];
}

export function isPlanFeatureIncluded(planCode: PlanCode, featureId: string): boolean {
  return PLAN_MATRIX[planCode]?.features.includes(featureId) ?? false;
}

export function getStandalonePlans(): PlanDefinition[] {
  return Object.values(PLAN_MATRIX).filter(p => p.type === "standalone");
}

export function getGroupPlans(): PlanDefinition[] {
  return Object.values(PLAN_MATRIX).filter(p => p.type === "group");
}
