import type { PlanCode, PlanDefinition } from "./planMatrix";

export const STANDALONE_PLANS: Record<Extract<PlanCode, `standalone-${string}`>, PlanDefinition> = {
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
      students: { value: 100, period: "year" },
      staff: { value: 10, period: "year" },
      storage: { value: 5, period: "year", unit: "GB" },
      "communication.email": { value: 500, period: "month", unit: "messages" },
      "ai.summaries.micro": { value: 50, period: "day", unit: "insights" },
      "ai.templates.announcement": {
        value: 30,
        period: "day",
        unit: "templates",
      },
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
      students: { value: 500, period: "year" },
      staff: { value: 50, period: "year" },
      storage: { value: 20, period: "year", unit: "GB" },
      "communication.email": { value: 2000, period: "month", unit: "messages" },
      "communication.sms": { value: 500, period: "month", unit: "messages" },
      "ai.summaries.micro": { value: 100, period: "day", unit: "insights" },
      "ai.templates.announcement": {
        value: 50,
        period: "day",
        unit: "templates",
      },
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
      students: { value: 2000, period: "year" },
      staff: { value: 200, period: "year" },
      storage: { value: 100, period: "year", unit: "GB" },
      "communication.email": {
        value: 10000,
        period: "month",
        unit: "messages",
      },
      "communication.sms": { value: 3000, period: "month", unit: "messages" },
      "communication.whatsapp": {
        value: 2000,
        period: "month",
        unit: "messages",
      },
      "ai.summaries.micro": { value: 300, period: "day", unit: "insights" },
      "ai.summaries.weekly-digest": {
        value: 1,
        period: "day",
        unit: "digests",
      },
      "ai.templates.announcement": {
        value: 100,
        period: "day",
        unit: "templates",
      },
      "ai.speech.tts": { value: 400, period: "month", unit: "minutes" },
      "ai.speech.stt": { value: 300, period: "month", unit: "minutes" },
      "ai.ocr.marks": { value: 400, period: "month", unit: "pages" },
      "ai.finance.reminder-texts": {
        value: 500,
        period: "month",
        unit: "templates",
      },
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
      students: { value: 10000, period: "year" },
      staff: { value: 1000, period: "year" },
      storage: { value: 500, period: "year", unit: "GB" },
      "communication.email": {
        value: 50000,
        period: "month",
        unit: "messages",
      },
      "communication.sms": { value: 10000, period: "month", unit: "messages" },
      "communication.whatsapp": {
        value: 8000,
        period: "month",
        unit: "messages",
      },
      "ai.summaries.micro": { value: 1000, period: "day", unit: "insights" },
      "ai.summaries.weekly-digest": {
        value: 10,
        period: "day",
        unit: "digests",
      },
      "ai.templates.announcement": {
        value: 500,
        period: "day",
        unit: "templates",
      },
      "ai.speech.tts": { value: 600, period: "month", unit: "minutes" },
      "ai.speech.stt": { value: 400, period: "month", unit: "minutes" },
      "ai.ocr.marks": { value: 1500, period: "month", unit: "pages" },
      "ai.finance.reminder-texts": {
        value: 2000,
        period: "month",
        unit: "templates",
      },
      "api.calls": { value: 100000, period: "month", unit: "calls" },
    },
  },
};
