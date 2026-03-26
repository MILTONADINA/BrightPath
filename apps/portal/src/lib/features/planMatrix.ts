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

export const PLAN_MATRIX: Record<PlanCode, PlanDefinition> = {
  // ========== STANDALONE PLANS ==========
  
  "standalone-free": {
    code: "standalone-free",
    name: "Standalone Free",
    type: "standalone",
    features: [
      // Core
      "core.dashboard",
      "core.profiles",
      
      // Attendance (basic)
      "attendance.mark",
      "attendance.parent-view",
      
      // Finance (basic)
      "finance.invoices",
      
      // Communication (limited)
      "communication.email",
      
      // AI Features (limited)
      "ai.summaries.micro",
      "ai.templates.announcement",
      "ai.rewrite.lesson-plan",
      "ai.heuristics.anomaly",
      "ai.speech.tts",
      "ai.study.flashcards",
      "ai.study.planner",
    ],
    limits: {
      "students": { value: 100, period: "year" },
      "staff": { value: 10, period: "year" },
      "storage": { value: 5, period: "year", unit: "GB" },
      "communication.email": { value: 500, period: "month", unit: "messages" },
      "ai.summaries.micro": { value: 50, period: "day", unit: "insights" },
      "ai.templates.announcement": { value: 30, period: "day", unit: "templates" },
      "ai.speech.tts": { value: 120, period: "month", unit: "minutes" },
      "ai.study.flashcards": { value: 200, period: "month", unit: "items" },
    },
  },

  "standalone-basic": {
    code: "standalone-basic",
    name: "Standalone Basic",
    type: "standalone",
    features: [
      // All from Free
      "core.dashboard",
      "core.profiles",
      "attendance.mark",
      "attendance.reports",
      "attendance.parent-view",
      "finance.invoices",
      "finance.payments",
      "communication.email",
      "communication.sms",
      
      // Additional AI
      "ai.summaries.micro",
      "ai.templates.announcement",
      "ai.rewrite.lesson-plan",
      "ai.heuristics.anomaly",
      "ai.heuristics.risk",
      "ai.speech.stt",
      "ai.speech.tts",
      "ai.study.flashcards",
      "ai.study.cloze",
      "ai.study.planner",
      "ai.schedule.timetable-check",
    ],
    limits: {
      "students": { value: 500, period: "year" },
      "staff": { value: 50, period: "year" },
      "storage": { value: 20, period: "year", unit: "GB" },
      "communication.email": { value: 2000, period: "month", unit: "messages" },
      "communication.sms": { value: 500, period: "month", unit: "messages" },
      "ai.summaries.micro": { value: 100, period: "day", unit: "insights" },
      "ai.templates.announcement": { value: 50, period: "day", unit: "templates" },
      "ai.speech.tts": { value: 180, period: "month", unit: "minutes" },
      "ai.speech.stt": { value: 180, period: "month", unit: "minutes" },
      "ai.heuristics.risk": { value: 6, period: "day", unit: "runs" },
    },
  },

  "standalone-pro": {
    code: "standalone-pro",
    name: "Standalone Pro",
    type: "standalone",
    features: [
      // All from Basic
      "core.dashboard",
      "core.profiles",
      "attendance.mark",
      "attendance.reports",
      "attendance.parent-view",
      "finance.invoices",
      "finance.payments",
      "finance.reports",
      "communication.email",
      "communication.sms",
      "communication.whatsapp",
      "communication.bulk",
      "analytics.dashboard",
      "analytics.export",
      
      // All AI from Basic plus:
      "ai.summaries.micro",
      "ai.summaries.weekly-digest",
      "ai.templates.announcement",
      "ai.templates.comment-bank",
      "ai.rewrite.lesson-plan",
      "ai.heuristics.anomaly",
      "ai.heuristics.risk",
      "ai.speech.stt",
      "ai.speech.tts",
      "ai.study.flashcards",
      "ai.study.cloze",
      "ai.study.planner",
      "ai.schedule.timetable-check",
      "ai.grades.boundaries",
      "ai.ocr.marks",
      "ai.finance.reminder-texts",
    ],
    limits: {
      "students": { value: 2000, period: "year" },
      "staff": { value: 200, period: "year" },
      "storage": { value: 100, period: "year", unit: "GB" },
      "communication.email": { value: 10000, period: "month", unit: "messages" },
      "communication.sms": { value: 3000, period: "month", unit: "messages" },
      "communication.whatsapp": { value: 2000, period: "month", unit: "messages" },
      "ai.summaries.micro": { value: 300, period: "day", unit: "insights" },
      "ai.summaries.weekly-digest": { value: 1, period: "day", unit: "digests" },
      "ai.templates.announcement": { value: 100, period: "day", unit: "templates" },
      "ai.speech.tts": { value: 400, period: "month", unit: "minutes" },
      "ai.speech.stt": { value: 300, period: "month", unit: "minutes" },
      "ai.ocr.marks": { value: 400, period: "month", unit: "pages" },
      "ai.finance.reminder-texts": { value: 500, period: "month", unit: "templates" },
    },
  },

  "standalone-enterprise": {
    code: "standalone-enterprise",
    name: "Standalone Enterprise",
    type: "standalone",
    features: [
      // All features including Pro
      "core.dashboard",
      "core.profiles",
      "attendance.mark",
      "attendance.reports",
      "attendance.parent-view",
      "finance.invoices",
      "finance.payments",
      "finance.reports",
      "communication.email",
      "communication.sms",
      "communication.whatsapp",
      "communication.bulk",
      "analytics.dashboard",
      "analytics.custom-reports",
      "analytics.export",
      "integrations.api",
      "integrations.webhooks",
      
      // All AI features
      "ai.summaries.micro",
      "ai.summaries.weekly-digest",
      "ai.templates.announcement",
      "ai.templates.comment-bank",
      "ai.rewrite.lesson-plan",
      "ai.heuristics.anomaly",
      "ai.heuristics.risk",
      "ai.speech.stt",
      "ai.speech.tts",
      "ai.study.flashcards",
      "ai.study.cloze",
      "ai.study.planner",
      "ai.schedule.timetable-check",
      "ai.grades.boundaries",
      "ai.ocr.marks",
      "ai.finance.reminder-texts",
      "ai.finance.receipt-anomaly",
    ],
    limits: {
      "students": { value: 10000, period: "year" },
      "staff": { value: 1000, period: "year" },
      "storage": { value: 500, period: "year", unit: "GB" },
      "communication.email": { value: 50000, period: "month", unit: "messages" },
      "communication.sms": { value: 10000, period: "month", unit: "messages" },
      "communication.whatsapp": { value: 8000, period: "month", unit: "messages" },
      "ai.summaries.micro": { value: 1000, period: "day", unit: "insights" },
      "ai.summaries.weekly-digest": { value: 10, period: "day", unit: "digests" },
      "ai.templates.announcement": { value: 500, period: "day", unit: "templates" },
      "ai.speech.tts": { value: 600, period: "month", unit: "minutes" },
      "ai.speech.stt": { value: 400, period: "month", unit: "minutes" },
      "ai.ocr.marks": { value: 1500, period: "month", unit: "pages" },
      "ai.finance.reminder-texts": { value: 2000, period: "month", unit: "templates" },
      "api.calls": { value: 100000, period: "month", unit: "calls" },
    },
  },

  // ========== GROUP PLANS ==========
  
  "group-core": {
    code: "group-core",
    name: "Group Core",
    type: "group",
    features: [
      // All from Standalone Basic per school
      "core.dashboard",
      "core.profiles",
      "attendance.mark",
      "attendance.reports",
      "attendance.parent-view",
      "finance.invoices",
      "finance.payments",
      "communication.email",
      "communication.sms",
      
      // Group-specific
      "group.cross-school-directory",
      "group.analytics",
      
      // AI (Basic level per school)
      "ai.summaries.micro",
      "ai.templates.announcement",
      "ai.rewrite.lesson-plan",
      "ai.heuristics.anomaly",
      "ai.heuristics.risk",
      "ai.speech.stt",
      "ai.speech.tts",
      "ai.study.flashcards",
      "ai.study.planner",
    ],
    limits: {
      "schools": { value: 10, period: "year" },
      "students": { value: 5000, period: "year" }, // pooled
      "staff": { value: 500, period: "year" }, // pooled
      "storage": { value: 200, period: "year", unit: "GB" }, // pooled
      "communication.email": { value: 20000, period: "month", unit: "messages" },
      "communication.sms": { value: 5000, period: "month", unit: "messages" },
      "ai.ocr.marks": { value: 1000, period: "month", unit: "pages" }, // pooled
      "ai.speech.tts": { value: 500, period: "month", unit: "minutes" }, // pooled
    },
  },

  "group-standard": {
    code: "group-standard",
    name: "Group Standard",
    type: "group",
    features: [
      // All from Group Core
      "core.dashboard",
      "core.profiles",
      "attendance.mark",
      "attendance.reports",
      "attendance.parent-view",
      "finance.invoices",
      "finance.payments",
      "finance.reports",
      "communication.email",
      "communication.sms",
      "communication.whatsapp",
      "communication.bulk",
      "analytics.dashboard",
      "analytics.export",
      
      // Group-specific
      "group.cross-school-directory",
      "group.analytics",
      "group.cross-tenant-reports",
      
      // Enhanced AI
      "ai.summaries.micro",
      "ai.summaries.weekly-digest",
      "ai.templates.announcement",
      "ai.templates.comment-bank",
      "ai.rewrite.lesson-plan",
      "ai.heuristics.anomaly",
      "ai.heuristics.risk",
      "ai.speech.stt",
      "ai.speech.tts",
      "ai.study.flashcards",
      "ai.study.cloze",
      "ai.study.planner",
      "ai.schedule.timetable-check",
      "ai.grades.boundaries",
      "ai.ocr.marks",
      "ai.finance.reminder-texts",
      "ai.finance.receipt-anomaly",
    ],
    limits: {
      "schools": { value: 50, period: "year" },
      "students": { value: 25000, period: "year" },
      "staff": { value: 2500, period: "year" },
      "storage": { value: 1000, period: "year", unit: "GB" },
      "communication.email": { value: 100000, period: "month", unit: "messages" },
      "communication.sms": { value: 30000, period: "month", unit: "messages" },
      "communication.whatsapp": { value: 20000, period: "month", unit: "messages" },
      "ai.ocr.marks": { value: 3000, period: "month", unit: "pages" },
      "ai.speech.tts": { value: 1500, period: "month", unit: "minutes" },
      "ai.speech.stt": { value: 1000, period: "month", unit: "minutes" },
      "ai.finance.reminder-texts": { value: 2000, period: "month", unit: "templates" },
    },
  },

  "group-enterprise": {
    code: "group-enterprise",
    name: "Group Enterprise",
    type: "group",
    features: [
      // All features
      "core.dashboard",
      "core.profiles",
      "attendance.mark",
      "attendance.reports",
      "attendance.parent-view",
      "finance.invoices",
      "finance.payments",
      "finance.reports",
      "communication.email",
      "communication.sms",
      "communication.whatsapp",
      "communication.bulk",
      "analytics.dashboard",
      "analytics.custom-reports",
      "analytics.export",
      "integrations.api",
      "integrations.webhooks",
      
      // All group features
      "group.cross-school-directory",
      "group.analytics",
      "group.centralized-billing",
      "group.cross-tenant-reports",
      
      // All AI features
      "ai.summaries.micro",
      "ai.summaries.weekly-digest",
      "ai.templates.announcement",
      "ai.templates.comment-bank",
      "ai.rewrite.lesson-plan",
      "ai.heuristics.anomaly",
      "ai.heuristics.risk",
      "ai.speech.stt",
      "ai.speech.tts",
      "ai.study.flashcards",
      "ai.study.cloze",
      "ai.study.planner",
      "ai.schedule.timetable-check",
      "ai.grades.boundaries",
      "ai.ocr.marks",
      "ai.finance.reminder-texts",
      "ai.finance.receipt-anomaly",
    ],
    limits: {
      "schools": { value: 500, period: "year" },
      "students": { value: 100000, period: "year" },
      "staff": { value: 10000, period: "year" },
      "storage": { value: 5000, period: "year", unit: "GB" },
      "communication.email": { value: 500000, period: "month", unit: "messages" },
      "communication.sms": { value: 100000, period: "month", unit: "messages" },
      "communication.whatsapp": { value: 80000, period: "month", unit: "messages" },
      "ai.ocr.marks": { value: 10000, period: "month", unit: "pages" },
      "ai.speech.tts": { value: 2000, period: "month", unit: "minutes" },
      "ai.speech.stt": { value: 1200, period: "month", unit: "minutes" },
      "ai.finance.reminder-texts": { value: 10000, period: "month", unit: "templates" },
      "api.calls": { value: 1000000, period: "month", unit: "calls" },
    },
  },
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
