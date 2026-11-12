/**
 * Externalised strings for the operator Schedules page (feature 95 US-95.2).
 * English values are the i18n defaults under the `pages` namespace key
 * `platform.jobSchedules.*`; translations are added to the locale catalogues.
 */
import { useCallback } from "react";
import { useTranslation } from "react-i18next";

export const JOB_SCHEDULE_STRINGS = {
  title: "Schedules",
  description: "Versioned job schedule policies (platform control plane)",
  loading: "Loading schedules",
  empty: "No schedules defined",
  error: "Schedules could not be loaded.",
  retry: "Retry",
  denied: "You do not have access to this page.",
  conflict: "This schedule changed since you loaded it. Reload to see the current version.",
  reload: "Reload",
  invalidTimezone: "The timezone is not a valid IANA zone.",
  actionFailed: "The change was not saved. Try again.",
  colPolicy: "Policy",
  colVersion: "Version",
  colTimezone: "Timezone",
  colMisfire: "Misfire",
  colOverlap: "Overlap",
  colMaxWork: "Max work",
  colEnabled: "Enabled",
  colEffective: "Effective",
  colLastRun: "Last run",
  colActions: "Actions",
  enabledYes: "Enabled",
  enabledNo: "Disabled",
  neverRun: "Never run",
  nextPage: "Next page",
  firstPage: "First page",
  newVersion: "New version",
  disable: "Disable",
  rollBack: "Roll back to version {{version}}",
  showDiff: "Compare versions",
  diffTitle: "Changes between versions",
  diffFrom: "From version",
  diffTo: "To version",
  diffField: "Field",
  diffNone: "No differences",
  diffNeedsTwo: "Only one version of this policy is known in this session.",
  dialogNewTitle: "New version of {{policy}}",
  dialogRollbackTitle: "Roll back {{policy}} to version {{version}}",
  fieldTimezone: "Timezone (IANA)",
  fieldCalendarRef: "Calendar reference",
  fieldLocalTimes: "Local times (HH:MM, comma separated)",
  fieldWeekdays: "Weekdays (1-7, comma separated; empty = every day)",
  fieldGapRule: "Gap rule",
  fieldRepeatedHour: "Repeated-hour rule",
  fieldMisfire: "Misfire rule",
  fieldMisfireGrace: "Misfire grace (seconds)",
  fieldOverlap: "Overlap rule",
  fieldMaxWork: "Max work",
  fieldFairness: "Fairness rule",
  fieldTenantShare: "Tenant share (%)",
  fieldStarvation: "Starvation bound (seconds)",
  fieldTargetQueue: "Target queue",
  fieldTargetJob: "Target job name",
  targetHint: "The list does not return the target; re-enter it or this version has none.",
  fieldEnabled: "Enabled",
  fieldEffectiveAt: "Effective instant (ISO 8601, empty = now)",
  fieldReason: "Reason",
  reasonHint: "1 to 500 characters",
  cancel: "Cancel",
  save: "Create version",
  disableTitle: "Disable {{policy}}?",
  disableBody: "in-flight work will drain; no new runs",
  disableConfirm: "Disable schedule",
} as const;

export type JobScheduleStringKey = keyof typeof JOB_SCHEDULE_STRINGS;
export type ScheduleText = (key: JobScheduleStringKey, vars?: Record<string, string | number>) => string;

export function useScheduleText(): ScheduleText {
  const { t } = useTranslation("pages");
  return useCallback(
    (key, vars) =>
      String(t(`platform.jobSchedules.${key}`, { defaultValue: JOB_SCHEDULE_STRINGS[key], ...vars })),
    [t],
  );
}
