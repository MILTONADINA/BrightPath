import type { PlanCode, PlanDefinition } from "./planMatrix";

export const GROUP_PLANS: Record<Extract<PlanCode, `group-${string}`>, PlanDefinition> = {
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
      schools: { value: 10, period: "year" },
      students: { value: 5000, period: "year" }, // pooled
      staff: { value: 500, period: "year" }, // pooled
      storage: { value: 200, period: "year", unit: "GB" }, // pooled
      "communication.email": {
        value: 20000,
        period: "month",
        unit: "messages",
      },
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
      schools: { value: 50, period: "year" },
      students: { value: 25000, period: "year" },
      staff: { value: 2500, period: "year" },
      storage: { value: 1000, period: "year", unit: "GB" },
      "communication.email": {
        value: 100000,
        period: "month",
        unit: "messages",
      },
      "communication.sms": { value: 30000, period: "month", unit: "messages" },
      "communication.whatsapp": {
        value: 20000,
        period: "month",
        unit: "messages",
      },
      "ai.ocr.marks": { value: 3000, period: "month", unit: "pages" },
      "ai.speech.tts": { value: 1500, period: "month", unit: "minutes" },
      "ai.speech.stt": { value: 1000, period: "month", unit: "minutes" },
      "ai.finance.reminder-texts": {
        value: 2000,
        period: "month",
        unit: "templates",
      },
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
      schools: { value: 500, period: "year" },
      students: { value: 100000, period: "year" },
      staff: { value: 10000, period: "year" },
      storage: { value: 5000, period: "year", unit: "GB" },
      "communication.email": {
        value: 500000,
        period: "month",
        unit: "messages",
      },
      "communication.sms": { value: 100000, period: "month", unit: "messages" },
      "communication.whatsapp": {
        value: 80000,
        period: "month",
        unit: "messages",
      },
      "ai.ocr.marks": { value: 10000, period: "month", unit: "pages" },
      "ai.speech.tts": { value: 2000, period: "month", unit: "minutes" },
      "ai.speech.stt": { value: 1200, period: "month", unit: "minutes" },
      "ai.finance.reminder-texts": {
        value: 10000,
        period: "month",
        unit: "templates",
      },
      "api.calls": { value: 1000000, period: "month", unit: "calls" },
    },
  },
};
