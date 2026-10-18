/**
 * Feature Registry - Single Source of Truth
 * All features (regular + AI) with metadata for enforcement
 */

export type FeatureCategory = 
  | "core" 
  | "attendance" 
  | "finance" 
  | "communication" 
  | "analytics" 
  | "integrations"
  | "ai_summaries"
  | "ai_ocr"
  | "ai_speech"
  | "ai_heuristics"
  | "ai_templates"
  | "ai_study"
  | "ai_analytics"
  | "group_only";

export type ProcessingType = "local" | "edge-local" | "none";
export type VisibilityType = "menu" | "page" | "action";
export type AppRole = "owner" | "org_admin" | "platform_admin" | "principal" | "admin" | "hod" | "teacher" | "exam" | "finance" | "counselor" | "parent" | "student";

export interface FeatureDefinition {
  feature_id: string;
  label: string;
  description: string;
  category: FeatureCategory;
  visibility: VisibilityType;
  group_only?: boolean;
  standalone_only?: boolean;
  roles_allowed: AppRole[];
  processing?: ProcessingType;
  telemetry_keys?: string[];
  a11y_notes?: string;
}

import { CORE_FEATURES } from './feature-registry-core';
import { EXTENDED_FEATURES } from './feature-registry-extended';

export const FEATURE_REGISTRY: Record<string, FeatureDefinition> = {
  ...CORE_FEATURES,
  ...EXTENDED_FEATURES,
};

// Helper to get feature by ID
export function getFeature(featureId: string): FeatureDefinition | undefined {
  return FEATURE_REGISTRY[featureId];
}

// Helper to get all features in a category
export function getFeaturesByCategory(category: FeatureCategory): FeatureDefinition[] {
  return Object.values(FEATURE_REGISTRY).filter(f => f.category === category);
}

// Helper to check if feature is allowed for role
export function isFeatureAllowedForRole(featureId: string, role: AppRole): boolean {
  const feature = getFeature(featureId);
  return feature?.roles_allowed.includes(role) ?? false;
}
