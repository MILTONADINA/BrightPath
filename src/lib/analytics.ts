/**
 * Analytics and tracking utilities with database persistence
 */

import { supabase } from "@/integrations/supabase/client";
import { backendApi } from "@/lib/api/backendApi";
import { prodConsole } from "@/lib/production-logger";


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

      // Skip profile lookup and edge function if no user is authenticated
      if (!user?.id) {
        // For non-authenticated events, just log in development
        if (import.meta.env.DEV) {
          // eslint-disable-next-line no-console
          console.info(`[Analytics] ${eventName} (unauthenticated)`, properties);
        }
        return;
      }

      // Note: tenantId can be passed via options if needed for analytics context
      // Profile lookup removed - use options.tenantId if tenant context is required

      // Use backend API rather than raw RPC
      if (eventName.startsWith("onboarding")) {
        try {
          await backendApi.post('/organization/onboarding-event', {
            eventType: eventName.includes("completed") ? "step_completed" : 
                       eventName.includes("started") ? "step_started" : 
                       eventName.includes("skipped") ? "step_abandoned" : "step_started",
            stepName: (properties.step as string) || eventName,
            metadata: properties,
          });
          return;
        } catch (backendError) {
          // Fall back to general tracking if preferred, but usually we just return
          return;
        }
      }

      const eventData = {
        event_name: eventName,
        properties: properties,
        session_id: this.sessionId,
        user_id: user?.id,
        tenant_id: options.tenantId,
        correlation_id: options.correlationId,
      };

      // Option 1: Supabase Edge Function (async, non-blocking)
      try {
        // The edge function 'track-analytics-event' must be deployed to Supabase for this to work
        // we don't await this so it doesn't block the caller
        supabase.functions.invoke('track-analytics-event', {
          body: eventData,
        }).catch((e) => {
          // Suppress expected 404s/CORS errors if the function isn't deployed yet to avoid console spam
          if (import.meta.env.DEV) {
             prodConsole.warn('[Analytics] Edge function tracking skipped (not deployed/reachable)');
          }
        });
      } catch (e) {
        // Ignore sync errors
      }
    } catch {
      // Silently fail - analytics should never break the app
    }
  }

  async trackError(
    error: Error | string,
    context: Record<string, unknown> = {},
    severity: 'error' | 'warning' | 'info' = 'error'
  ) {
    const errorMessage = error instanceof Error ? error.message : String(error);
    const errorStack = error instanceof Error ? error.stack : undefined;

    await this.trackEvent('system.error', {
      message: errorMessage,
      stack: errorStack,
      severity,
      ...context
    });
  }

  // Onboarding specific events
  async trackOnboardingStarted(
    persona: "school_admin" | "end_user",
    correlationId: string,
    entryPoint: string
  ) {
    await this.trackEvent(
      "onboarding.started",
      { persona, entry_point: entryPoint },
      { correlationId }
    );
  }

  async trackOnboardingStepViewed(
    step: string,
    stepNumber: number,
    correlationId: string
  ) {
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

  async trackOnboardingStepSkipped(
    step: string,
    skippedReason: string,
    correlationId: string
  ) {
    await this.trackEvent(
      "onboarding.step.skipped",
      { step, skipped_reason: skippedReason },
      { correlationId }
    );
  }

  async trackOnboardingCompleted(
    totalDurationMs: number,
    skippedStepsCount: number,
    correlationId: string
  ) {
    await this.trackEvent(
      "onboarding.completed",
      {
        total_duration_ms: totalDurationMs,
        skipped_steps_count: skippedStepsCount,
      },
      { correlationId }
    );
  }

  async trackOnboardingResumed(
    step: string,
    timeSinceStartHours: number,
    correlationId: string
  ) {
    await this.trackEvent(
      "onboarding.resumed",
      { step, time_since_start_hours: timeSinceStartHours },
      { correlationId }
    );
  }

  // Integration test events
  async trackIntegrationTestStarted(
    integrationType: string,
    correlationId: string
  ) {
    await this.trackEvent(
      "onboarding.integration.test_started",
      { integration_type: integrationType },
      { correlationId }
    );
  }

  async trackIntegrationTestSucceeded(
    integrationType: string,
    durationMs: number,
    correlationId: string
  ) {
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
      {
        integration_type: integrationType,
        error_code: errorCode,
        error_message: errorMessage,
      },
      { correlationId }
    );
  }

  // Import events
  async trackImportValidationStarted(
    importType: string,
    correlationId: string
  ) {
    await this.trackEvent(
      "onboarding.import.validation_started",
      { import_type: importType },
      { correlationId }
    );
  }

  async trackImportValidationSucceeded(
    importType: string,
    rowCount: number,
    correlationId: string
  ) {
    await this.trackEvent(
      "onboarding.import.validation_succeeded",
      { import_type: importType, row_count: rowCount },
      { correlationId }
    );
  }

  async trackImportValidationFailed(
    importType: string,
    errorCount: number,
    correlationId: string
  ) {
    await this.trackEvent(
      "onboarding.import.validation_failed",
      { import_type: importType, error_count: errorCount },
      { correlationId }
    );
  }

  async trackImportCommitted(
    importType: string,
    successCount: number,
    failureCount: number,
    correlationId: string
  ) {
    await this.trackEvent(
      "onboarding.import.committed",
      {
        import_type: importType,
        success_count: successCount,
        failure_count: failureCount,
      },
      { correlationId }
    );
  }

  // Invite events
  async trackInvitesSent(
    count: number,
    channels: string[],
    correlationId: string
  ) {
    await this.trackEvent(
      "onboarding.invites.sent",
      { count, channels: channels.join(",") },
      { correlationId }
    );
  }

  async trackInviteAccepted(
    inviteId: string,
    timeToAcceptHours: number,
    correlationId: string
  ) {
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

  async trackTourCompleted(
    durationMs: number,
    microtaskCompleted: boolean,
    correlationId: string
  ) {
    await this.trackEvent(
      "onboarding.tour.completed",
      { duration_ms: durationMs, microtask_completed: microtaskCompleted },
      { correlationId }
    );
  }

  async trackPerformance(metricName: string, durationMs: number) {
    await this.trackEvent('performance.metric', {
      metric_name: metricName,
      duration_ms: durationMs,
    });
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
  static async measure<T>(label: string, fn: () => Promise<T>): Promise<T> {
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

// Register Analytics as the global error tracker for production logger
// This avoids circular dependency: analytics -> client -> production-logger -> analytics
import { registerErrorTracker } from "./production-logger";
registerErrorTracker({
  trackError: (error, context, severity) => Analytics.trackError(error, context, severity)
});

