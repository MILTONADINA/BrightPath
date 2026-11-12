/**
 * US-87.11 reports and US-87.12 view manifest (backend:
 * university-exam-reports.controller.ts, university-exam-views.controller.ts).
 */
import { examGet, seg } from './request';
import type { TertiaryReportEnvelope, TertiaryReportKind, TertiaryViewManifest } from './types';

export function getTertiaryExamReport(kind: TertiaryReportKind, limit = 25) {
  return examGet<TertiaryReportEnvelope>(`/university/exams/reports/${seg(kind)}`, {
    limit: Math.min(Math.max(limit, 1), 100),
  });
}

export function getTertiaryExamViewManifest() {
  return examGet<TertiaryViewManifest>('/university/exams/views/manifest');
}
