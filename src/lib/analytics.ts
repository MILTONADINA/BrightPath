/**
 * Analytics and tracking utilities with database persistence
 */

import { supabase } from "@/integrations/supabase/client.ts";

interface AnalyticsEventProperties {
  [key: string]: string | number | boolean | null | undefined;
}

interface TrackEventOptions {
  correlationId?: string;
  sessionId?: string;
  userId?: string;
  tenantId?: string;
}

class AnalyticsService {
  private sessionId: string;
  private static events: unknown[] = []; // Keep for backwards compat

  constructor() {
    this.sessionId = this.getOrCreateSessionId();
  }

  private getOrCreateSessionId(): string {
    let sessionId = sessionStorage.getItem("analytics_session_id");
    if (!sessionId) {
      sessionId = crypto.randomUUID();
      sessionStorage.setItem("analytics_session_id", sessionId);
    }
    return sessionId;
  }

  async trackEvent(
    eventName: string,
    properties: AnalyticsEventProperties = {},
    options: TrackEventOptions = {}
  ): Promise<void> {
    try {
      const {
        data: { user },
      } = await supabase.auth.getUser();

      const { data: profile } = await supabase
        .from("profiles")
        .select("tenant_id")
        .eq("id", user?.id || "")
        .maybeSingle();

      await supabase.from("analytics_events").insert({
        event_name: eventName,
        event_properties: properties,
        correlation_id: options.correlationId || null,
        session_id: options.sessionId || this.sessionId,
        user_id: options.userId || user?.id || null,
        tenant_id: options.tenantId || profile?.tenant_id || null,
      });

      // Also log to console in development
      if (import.meta.env.DEV) {
        const { prodConsole } = await import("@/lib/production-logger");
        prodConsole.warn(`[Analytics] ${eventName}`, properties);
      }
    } catch (error) {
      const { prodConsole } = await import("@/lib/production-logger");
      prodConsole.error("Failed to track analytics event:", error);
    }
  }

  // Onboarding specific events
  async trackOnboardingStarted(persona: "school_admin" | "end_user", correlationId: string, entryPoint: string) {
    await this.trackEvent(
      "onboarding.started",
      { persona, entry_point: entryPoint },
      { correlationId }
    );
  }

  async trackOnboardingStepViewed(step: string, stepNumber: number, correlationId: string) {
    await this.trackEvent(
      "onboarding.step.viewed",
      { step, step_number: stepNumber },
      { correlationId }
    );
  }

  async trackOnboardingStepCompleted(
    step: string,
    durationMs: number,
    validationErrors: number,
    correlationId: string
  ) {
    await this.trackEvent(
      "onboarding.step.completed",
      { step, duration_ms: durationMs, validation_errors: validationErrors },
      { correlationId }
    );
  }

  async trackOnboardingStepSkipped(step: string, skippedReason: string, correlationId: string) {
    await this.trackEvent(
      "onboarding.step.skipped",
      { step, skipped_reason: skippedReason },
      { correlationId }
    );
  }

  async trackOnboardingCompleted(totalDurationMs: number, skippedStepsCount: number, correlationId: string) {
    await this.trackEvent(
      "onboarding.completed",
      { total_duration_ms: totalDurationMs, skipped_steps_count: skippedStepsCount },
      { correlationId }
    );
  }

  async trackOnboardingResumed(step: string, timeSinceStartHours: number, correlationId: string) {
    await this.trackEvent(
      "onboarding.resumed",
      { step, time_since_start_hours: timeSinceStartHours },
      { correlationId }
    );
  }

  // Integration test events
  async trackIntegrationTestStarted(integrationType: string, correlationId: string) {
    await this.trackEvent(
      "onboarding.integration.test_started",
      { integration_type: integrationType },
      { correlationId }
    );
  }

  async trackIntegrationTestSucceeded(integrationType: string, durationMs: number, correlationId: string) {
    await this.trackEvent(
      "onboarding.integration.test_succeeded",
      { integration_type: integrationType, duration_ms: durationMs },
      { correlationId }
    );
  }

  async trackIntegrationTestFailed(
    integrationType: string,
    errorCode: string,
    errorMessage: string,
    correlationId: string
  ) {
    await this.trackEvent(
      "onboarding.integration.test_failed",
      { integration_type: integrationType, error_code: errorCode, error_message: errorMessage },
      { correlationId }
    );
  }

  // Import events
  async trackImportValidationStarted(importType: string, correlationId: string) {
    await this.trackEvent(
      "onboarding.import.validation_started",
      { import_type: importType },
      { correlationId }
    );
  }

  async trackImportValidationSucceeded(importType: string, rowCount: number, correlationId: string) {
    await this.trackEvent(
      "onboarding.import.validation_succeeded",
      { import_type: importType, row_count: rowCount },
      { correlationId }
    );
  }

  async trackImportValidationFailed(importType: string, errorCount: number, correlationId: string) {
    await this.trackEvent(
      "onboarding.import.validation_failed",
      { import_type: importType, error_count: errorCount },
      { correlationId }
    );
  }

  async trackImportCommitted(importType: string, successCount: number, failureCount: number, correlationId: string) {
    await this.trackEvent(
      "onboarding.import.committed",
      { import_type: importType, success_count: successCount, failure_count: failureCount },
      { correlationId }
    );
  }

  // Invite events
  async trackInvitesSent(count: number, channels: string[], correlationId: string) {
    await this.trackEvent(
      "onboarding.invites.sent",
      { count, channels: channels.join(",") },
      { correlationId }
    );
  }

  async trackInviteAccepted(inviteId: string, timeToAcceptHours: number, correlationId: string) {
    await this.trackEvent(
      "onboarding.invites.accepted",
      { invite_id: inviteId, time_to_accept_hours: timeToAcceptHours },
      { correlationId }
    );
  }

  // Tour events
  async trackTourStarted(correlationId: string) {
    await this.trackEvent("onboarding.tour.started", {}, { correlationId });
  }

  async trackTourCompleted(durationMs: number, microtaskCompleted: boolean, correlationId: string) {
    await this.trackEvent(
      "onboarding.tour.completed",
      { duration_ms: durationMs, microtask_completed: microtaskCompleted },
      { correlationId }
    );
  }

  // Legacy methods (static for backwards compatibility)
  static trackPageView(pathname: string) {
    const instance = new AnalyticsService();
    instance.trackEvent("page.viewed", { pathname });
  }

  static trackAction(action: string, target: string, properties?: Record<string, unknown>) {
    const instance = new AnalyticsService();
    instance.trackEvent(`action.${action}`, { target, ...properties });
  }

  static trackError(error: Error, context?: string) {
    const instance = new AnalyticsService();
    instance.trackEvent("error.occurred", {
      message: error.message,
      stack: error.stack,
      context,
    });
  }

  static trackPerformance(metric: string, value: number, unit: string = "ms") {
    const instance = new AnalyticsService();
    instance.trackEvent("performance.metric", { metric, value, unit }).catch(async (error) => {
      const { prodConsole } = await import("@/lib/production-logger");
      prodConsole.error("Performance tracking error:", error);
    });
  }

  // Instance version for backwards compatibility
  trackPageView(pathname: string) {
    return this.trackEvent("page.viewed", { pathname });
  }

  trackAction(action: string, properties?: AnalyticsEventProperties) {
    return this.trackEvent(`action.${action}`, properties);
  }

  trackError(error: string, properties?: AnalyticsEventProperties) {
    return this.trackEvent("error.occurred", { error, ...properties });
  }

  trackPerformance(metric: string, value: number) {
    return this.trackEvent("performance.metric", { metric, value });
  }

  static track(name: string, category: string, properties?: Record<string, unknown>) {
    const instance = new AnalyticsService();
    instance.trackEvent(name, { category, ...properties });
  }

  static getEvents() {
    return [...AnalyticsService.events];
  }

  static clearEvents() {
    AnalyticsService.events = [];
  }

  static getEventsByCategory(category: string) {
    return AnalyticsService.events.filter((e: unknown) => e.category === category);
  }
}

export const Analytics = new AnalyticsService();

/**
 * Performance monitoring
 */
export class PerformanceMonitor {
  private static marks: Map<string, number> = new Map();

  /**
   * Start measuring performance
   */
  static start(label: string) {
    this.marks.set(label, performance.now());
  }

  /**
   * End measurement and track
   */
  static end(label: string) {
    const start = this.marks.get(label);
    if (!start) {
      return;
    }

    const duration = performance.now() - start;
    Analytics.trackPerformance(label, duration);
    this.marks.delete(label);

    return duration;
  }

  /**
   * Measure function execution time
   */
  static async measure<T>(
    label: string,
    fn: () => Promise<T>
  ): Promise<T> {
    this.start(label);
    try {
      const result = await fn();
      this.end(label);
      return result;
    } catch (error) {
      this.end(label);
      throw error;
    }
  }
}
