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

export const FEATURE_REGISTRY: Record<string, FeatureDefinition> = {
  // Core Features
  "core.dashboard": {
    feature_id: "core.dashboard",
    label: "Dashboard",
    description: "Access to main dashboard",
    category: "core",
    visibility: "page",
    roles_allowed: ["owner", "org_admin", "platform_admin", "principal", "admin", "hod", "teacher", "exam", "finance", "counselor", "parent", "student"],
  },
  "core.profiles": {
    feature_id: "core.profiles",
    label: "User Profiles",
    description: "View and manage user profiles",
    category: "core",
    visibility: "page",
    roles_allowed: ["owner", "org_admin", "platform_admin", "principal", "admin", "hod", "teacher"],
  },
  
  // Attendance Features
  "attendance.mark": {
    feature_id: "attendance.mark",
    label: "Mark Attendance",
    description: "Mark student attendance",
    category: "attendance",
    visibility: "action",
    roles_allowed: ["principal", "admin", "teacher"],
  },
  "attendance.reports": {
    feature_id: "attendance.reports",
    label: "Attendance Reports",
    description: "View attendance analytics and reports",
    category: "attendance",
    visibility: "page",
    roles_allowed: ["principal", "admin", "hod", "teacher"],
  },
  "attendance.parent-view": {
    feature_id: "attendance.parent-view",
    label: "Parent Attendance View",
    description: "Parents can view their child's attendance",
    category: "attendance",
    visibility: "page",
    roles_allowed: ["parent"],
  },

  // Finance Features
  "finance.invoices": {
    feature_id: "finance.invoices",
    label: "Invoice Management",
    description: "Create and manage invoices",
    category: "finance",
    visibility: "page",
    roles_allowed: ["principal", "admin", "finance"],
  },
  "finance.payments": {
    feature_id: "finance.payments",
    label: "Payment Processing",
    description: "Process and track payments",
    category: "finance",
    visibility: "action",
    roles_allowed: ["principal", "admin", "finance"],
  },
  "finance.reports": {
    feature_id: "finance.reports",
    label: "Financial Reports",
    description: "Generate financial reports",
    category: "finance",
    visibility: "page",
    roles_allowed: ["principal", "admin", "finance"],
  },

  // Communication Features
  "communication.sms": {
    feature_id: "communication.sms",
    label: "SMS Messaging",
    description: "Send SMS to parents and staff",
    category: "communication",
    visibility: "action",
    roles_allowed: ["principal", "admin", "teacher"],
  },
  "communication.email": {
    feature_id: "communication.email",
    label: "Email Messaging",
    description: "Send emails to parents and staff",
    category: "communication",
    visibility: "action",
    roles_allowed: ["principal", "admin", "teacher"],
  },
  "communication.whatsapp": {
    feature_id: "communication.whatsapp",
    label: "WhatsApp Messaging",
    description: "Send WhatsApp messages",
    category: "communication",
    visibility: "action",
    roles_allowed: ["principal", "admin"],
  },
  "communication.bulk": {
    feature_id: "communication.bulk",
    label: "Bulk Messaging",
    description: "Send bulk messages to groups",
    category: "communication",
    visibility: "action",
    roles_allowed: ["principal", "admin"],
  },

  // Analytics Features
  "analytics.dashboard": {
    feature_id: "analytics.dashboard",
    label: "Analytics Dashboard",
    description: "View comprehensive analytics",
    category: "analytics",
    visibility: "page",
    roles_allowed: ["owner", "org_admin", "principal", "admin"],
  },
  "analytics.custom-reports": {
    feature_id: "analytics.custom-reports",
    label: "Custom Reports",
    description: "Create custom reports",
    category: "analytics",
    visibility: "page",
    roles_allowed: ["principal", "admin"],
  },
  "analytics.export": {
    feature_id: "analytics.export",
    label: "Data Export",
    description: "Export data to CSV/Excel",
    category: "analytics",
    visibility: "action",
    roles_allowed: ["principal", "admin", "hod"],
  },

  // Integration Features
  "integrations.api": {
    feature_id: "integrations.api",
    label: "API Access",
    description: "Access to REST API",
    category: "integrations",
    visibility: "page",
    roles_allowed: ["owner", "org_admin", "principal", "admin"],
  },
  "integrations.webhooks": {
    feature_id: "integrations.webhooks",
    label: "Webhooks",
    description: "Configure webhooks for events",
    category: "integrations",
    visibility: "page",
    roles_allowed: ["owner", "org_admin", "principal", "admin"],
  },

  // AI Summaries
  "ai.summaries.weekly-digest": {
    feature_id: "ai.summaries.weekly-digest",
    label: "Weekly Digest",
    description: "1-paragraph digest of key changes (attendance, fees, notices)",
    category: "ai_summaries",
    visibility: "page",
    processing: "edge-local",
    roles_allowed: ["principal", "admin", "hod"],
    telemetry_keys: ["ai.summaries.weekly.count"],
    a11y_notes: "Ensure digest is screen-reader friendly with proper heading structure",
  },
  "ai.summaries.micro": {
    feature_id: "ai.summaries.micro",
    label: "Micro Insights",
    description: "1-line micro-insights on pages (attendance dip, grade outlier)",
    category: "ai_summaries",
    visibility: "action",
    processing: "edge-local",
    roles_allowed: ["principal", "admin", "hod", "teacher"],
    telemetry_keys: ["ai.summaries.micro.count"],
    a11y_notes: "Insights should be dismissible and keyboard accessible",
  },

  // AI Templates
  "ai.templates.announcement": {
    feature_id: "ai.templates.announcement",
    label: "Announcement Templates",
    description: "Tone/clarity rewrite and templates for announcements",
    category: "ai_templates",
    visibility: "action",
    processing: "edge-local",
    roles_allowed: ["principal", "admin", "teacher"],
    telemetry_keys: ["ai.templates.announcement.count"],
    a11y_notes: "Template selector must be keyboard navigable",
  },
  "ai.templates.comment-bank": {
    feature_id: "ai.templates.comment-bank",
    label: "Comment Bank",
    description: "Rubric-tagged comment suggestions for marking",
    category: "ai_templates",
    visibility: "action",
    processing: "edge-local",
    roles_allowed: ["teacher", "exam"],
    telemetry_keys: ["ai.templates.comments.count"],
  },
  "ai.rewrite.lesson-plan": {
    feature_id: "ai.rewrite.lesson-plan",
    label: "Lesson Plan Rewrite",
    description: "Lesson plan clarity/structure pass (rule-based)",
    category: "ai_templates",
    visibility: "action",
    processing: "edge-local",
    roles_allowed: ["teacher", "hod"],
    telemetry_keys: ["ai.rewrite.lesson.count"],
  },

  // AI Heuristics
  "ai.heuristics.anomaly": {
    feature_id: "ai.heuristics.anomaly",
    label: "Anomaly Detection",
    description: "Z-score outliers (attendance, submissions, receipts)",
    category: "ai_heuristics",
    visibility: "page",
    processing: "edge-local",
    roles_allowed: ["owner", "org_admin", "principal", "admin", "hod"],
    telemetry_keys: ["ai.heuristics.anomaly.runs"],
  },
  "ai.heuristics.risk": {
    feature_id: "ai.heuristics.risk",
    label: "Risk Radar",
    description: "Simple risk radar (late fees, absentee streaks)",
    category: "ai_heuristics",
    visibility: "page",
    processing: "edge-local",
    roles_allowed: ["principal", "admin", "counselor"],
    telemetry_keys: ["ai.heuristics.risk.runs"],
  },
  "ai.schedule.timetable-check": {
    feature_id: "ai.schedule.timetable-check",
    label: "Timetable Conflict Check",
    description: "Conflict/high-load highlights",
    category: "ai_heuristics",
    visibility: "action",
    processing: "edge-local",
    roles_allowed: ["principal", "admin", "hod"],
    telemetry_keys: ["ai.schedule.checks"],
  },
  "ai.grades.boundaries": {
    feature_id: "ai.grades.boundaries",
    label: "Grade Boundaries",
    description: "Histogram-based grade boundary suggestions",
    category: "ai_heuristics",
    visibility: "action",
    processing: "edge-local",
    roles_allowed: ["exam", "principal", "admin"],
    telemetry_keys: ["ai.grades.boundary.runs"],
  },

  // AI OCR & Speech
  "ai.ocr.marks": {
    feature_id: "ai.ocr.marks",
    label: "OCR Mark Sheets",
    description: "Tesseract.js OCR of mark sheets to grid (human review required)",
    category: "ai_ocr",
    visibility: "action",
    processing: "local",
    roles_allowed: ["exam", "teacher"],
    telemetry_keys: ["ai.ocr.pages"],
    a11y_notes: "Provide keyboard shortcuts for review and correction of OCR results",
  },
  "ai.speech.stt": {
    feature_id: "ai.speech.stt",
    label: "Speech-to-Text",
    description: "Browser speech-to-text for dictation",
    category: "ai_speech",
    visibility: "action",
    processing: "local",
    roles_allowed: ["principal", "admin", "teacher", "student"],
    telemetry_keys: ["ai.speech.stt.minutes"],
    a11y_notes: "Ensure visual feedback during recording",
  },
  "ai.speech.tts": {
    feature_id: "ai.speech.tts",
    label: "Text-to-Speech",
    description: "Text-to-speech for read-aloud",
    category: "ai_speech",
    visibility: "action",
    processing: "local",
    roles_allowed: ["principal", "admin", "teacher", "parent", "student"],
    telemetry_keys: ["ai.speech.tts.minutes"],
    a11y_notes: "Provide playback controls (play, pause, speed adjustment)",
  },

  // AI Study Aids
  "ai.study.flashcards": {
    feature_id: "ai.study.flashcards",
    label: "Flashcard Generator",
    description: "Extract key terms/definitions from notes",
    category: "ai_study",
    visibility: "action",
    processing: "edge-local",
    roles_allowed: ["teacher", "student"],
    telemetry_keys: ["ai.study.flashcards.items"],
    a11y_notes: "Flashcards should be keyboard navigable and support SR",
  },
  "ai.study.cloze": {
    feature_id: "ai.study.cloze",
    label: "Cloze Practice",
    description: "Generate simple cloze practice from teacher text",
    category: "ai_study",
    visibility: "action",
    processing: "edge-local",
    roles_allowed: ["teacher", "student"],
    telemetry_keys: ["ai.study.cloze.items"],
  },
  "ai.study.planner": {
    feature_id: "ai.study.planner",
    label: "Study Planner",
    description: "Greedy schedule from deadlines to daily plan",
    category: "ai_study",
    visibility: "page",
    processing: "edge-local",
    roles_allowed: ["student", "parent"],
    telemetry_keys: ["ai.study.planner.runs"],
  },

  // AI Finance
  "ai.finance.reminder-texts": {
    feature_id: "ai.finance.reminder-texts",
    label: "Reminder Text Templates",
    description: "Polite reminder templates (localized)",
    category: "ai_analytics",
    visibility: "action",
    processing: "edge-local",
    roles_allowed: ["finance", "principal", "admin"],
    telemetry_keys: ["ai.finance.reminders.count"],
  },
  "ai.finance.receipt-anomaly": {
    feature_id: "ai.finance.receipt-anomaly",
    label: "Receipt Anomaly Detection",
    description: "Duplicates/mismatch hints",
    category: "ai_analytics",
    visibility: "page",
    processing: "edge-local",
    roles_allowed: ["finance", "principal", "admin"],
    telemetry_keys: ["ai.finance.anomaly.runs"],
  },

  // Group-Only Features
  "group.cross-school-directory": {
    feature_id: "group.cross-school-directory",
    label: "Cross-School Directory",
    description: "View directory across all schools in group",
    category: "group_only",
    visibility: "page",
    group_only: true,
    roles_allowed: ["owner", "org_admin"],
  },
  "group.analytics": {
    feature_id: "group.analytics",
    label: "Group Analytics",
    description: "Aggregated analytics across schools",
    category: "group_only",
    visibility: "page",
    group_only: true,
    roles_allowed: ["owner", "org_admin"],
  },
  "group.centralized-billing": {
    feature_id: "group.centralized-billing",
    label: "Centralized Billing",
    description: "Manage billing across all schools",
    category: "group_only",
    visibility: "page",
    group_only: true,
    roles_allowed: ["owner", "org_admin"],
  },
  "group.cross-tenant-reports": {
    feature_id: "group.cross-tenant-reports",
    label: "Cross-Tenant Reports",
    description: "Generate reports across multiple schools",
    category: "group_only",
    visibility: "page",
    group_only: true,
    roles_allowed: ["owner", "org_admin"],
  },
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
