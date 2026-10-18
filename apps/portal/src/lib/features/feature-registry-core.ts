import type { FeatureDefinition } from "./featureRegistry";

export const CORE_FEATURES: Record<string, FeatureDefinition> = {
  // Core Features
  "core.dashboard": {
    feature_id: "core.dashboard",
    label: "Dashboard",
    description: "Access to main dashboard",
    category: "core",
    visibility: "page",
    roles_allowed: [
      "owner",
      "org_admin",
      "platform_admin",
      "principal",
      "admin",
      "hod",
      "teacher",
      "exam",
      "finance",
      "counselor",
      "parent",
      "student",
    ],
  },
  "core.profiles": {
    feature_id: "core.profiles",
    label: "User Profiles",
    description: "View and manage user profiles",
    category: "core",
    visibility: "page",
    roles_allowed: [
      "owner",
      "org_admin",
      "platform_admin",
      "principal",
      "admin",
      "hod",
      "teacher",
    ],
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
    description:
      "1-paragraph digest of key changes (attendance, fees, notices)",
    category: "ai_summaries",
    visibility: "page",
    processing: "edge-local",
    roles_allowed: ["principal", "admin", "hod"],
    telemetry_keys: ["ai.summaries.weekly.count"],
    a11y_notes:
      "Ensure digest is screen-reader friendly with proper heading structure",
  },
  "ai.summaries.micro": {
    feature_id: "ai.summaries.micro",
    label: "Micro Insights",
    description:
      "1-line micro-insights on pages (attendance dip, grade outlier)",
    category: "ai_summaries",
    visibility: "action",
    processing: "edge-local",
    roles_allowed: ["principal", "admin", "hod", "teacher"],
    telemetry_keys: ["ai.summaries.micro.count"],
    a11y_notes: "Insights should be dismissible and keyboard accessible",
  },
};
