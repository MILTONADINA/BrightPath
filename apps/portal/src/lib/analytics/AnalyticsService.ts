/**
 * Analytics and tracking utilities with database persistence
 */

import { supabase } from "@/integrations/supabase/client";
import { backendApi } from "@/lib/api/backendApi";
import { prodConsole } from "@/lib/production-logger";
import type { AnalyticsEventProperties, TrackEventOptions } from "./types";

export class AnalyticsService {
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
        error: authError,
      } = await supabase.auth.getUser();
      if (authError) throw authError;

      // Skip profile lookup and edge function if no user is authenticated
      if (!user?.id) {
        // For non-authenticated events, just log in development
        if (import.meta.env.DEV) {
          prodConsole.info(`[Analytics] ${eventName} (unauthenticated)`, properties);
        }
        return;
      }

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
        } catch {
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

      // Generic (non-onboarding) events persist via the `track-analytics-event`
      // edge function. That function is not deployed in every environment, and
      // invoking a missing function floods the browser console with CORS/network
      // errors and burns mobile data on low-end devices (every event = one failed
      // fetch). So edge persistence is opt-in: set VITE_ANALYTICS_EDGE_ENABLED=true
      // once the function is deployed. Onboarding events (handled above) always
      // persist via the backend API regardless of this flag.
      if (import.meta.env.VITE_ANALYTICS_EDGE_ENABLED !== 'true') {
        if (import.meta.env.DEV) {
          prodConsole.info(`[Analytics] ${eventName}`, properties);
        }
        return;
      }

      try {
        const { error } = await supabase.functions.invoke('track-analytics-event', {
          body: eventData,
        });
        if (error && import.meta.env.DEV) {
          prodConsole.warn(
            '[Analytics] Edge function tracking skipped (not deployed/reachable)',
          );
        }
      } catch {
        if (import.meta.env.DEV) {
          prodConsole.warn(
            '[Analytics] Edge function tracking skipped (not deployed/reachable)',
          );
        }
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

  async trackPerformance(metricName: string, durationMs: number) {
    await this.trackEvent('performance.metric', {
      metric_name: metricName,
      duration_ms: durationMs,
    });
  }

  // Onboarding specific events
  async trackOnboardingStarted(persona: "school_admin" | "end_user", correlationId: string, entryPoint: string) {
    await this.trackEvent("onboarding.started", { persona, entry_point: entryPoint }, { correlationId });
  }

  async trackOnboardingStepViewed(step: string, stepNumber: number, correlationId: string) {
    await this.trackEvent("onboarding.step.viewed", { step, step_number: stepNumber }, { correlationId });
  }

  async trackOnboardingStepCompleted(step: string, durationMs: number, validationErrors: number, correlationId: string) {
    await this.trackEvent("onboarding.step.completed", { step, duration_ms: durationMs, validation_errors: validationErrors }, { correlationId });
  }

  async trackOnboardingStepSkipped(step: string, skippedReason: string, correlationId: string) {
    await this.trackEvent("onboarding.step.skipped", { step, skipped_reason: skippedReason }, { correlationId });
  }

  async trackOnboardingCompleted(totalDurationMs: number, skippedStepsCount: number, correlationId: string) {
    await this.trackEvent("onboarding.completed", { total_duration_ms: totalDurationMs, skipped_steps_count: skippedStepsCount }, { correlationId });
  }

  async trackOnboardingResumed(step: string, timeSinceStartHours: number, correlationId: string) {
    await this.trackEvent("onboarding.resumed", { step, time_since_start_hours: timeSinceStartHours }, { correlationId });
  }

  // Integration test events
  async trackIntegrationTestStarted(integrationType: string, correlationId: string) {
    await this.trackEvent("onboarding.integration.test_started", { integration_type: integrationType }, { correlationId });
  }

  async trackIntegrationTestSucceeded(integrationType: string, durationMs: number, correlationId: string) {
    await this.trackEvent("onboarding.integration.test_succeeded", { integration_type: integrationType, duration_ms: durationMs }, { correlationId });
  }

  async trackIntegrationTestFailed(integrationType: string, errorCode: string, errorMessage: string, correlationId: string) {
    await this.trackEvent("onboarding.integration.test_failed", { integration_type: integrationType, error_code: errorCode, error_message: errorMessage }, { correlationId });
  }

  // Import events
  async trackImportValidationStarted(importType: string, correlationId: string) {
    await this.trackEvent("onboarding.import.validation_started", { import_type: importType }, { correlationId });
  }

  async trackImportValidationSucceeded(importType: string, rowCount: number, correlationId: string) {
    await this.trackEvent("onboarding.import.validation_succeeded", { import_type: importType, row_count: rowCount }, { correlationId });
  }

  async trackImportValidationFailed(importType: string, errorCount: number, correlationId: string) {
    await this.trackEvent("onboarding.import.validation_failed", { import_type: importType, error_count: errorCount }, { correlationId });
  }

  async trackImportCommitted(importType: string, successCount: number, failureCount: number, correlationId: string) {
    await this.trackEvent("onboarding.import.committed", { import_type: importType, success_count: successCount, failure_count: failureCount }, { correlationId });
  }

  // Invite events
  async trackInvitesSent(count: number, channels: string[], correlationId: string) {
    await this.trackEvent("onboarding.invites.sent", { count, channels: channels.join(",") }, { correlationId });
  }

  async trackInviteAccepted(inviteId: string, timeToAcceptHours: number, correlationId: string) {
    await this.trackEvent("onboarding.invites.accepted", { invite_id: inviteId, time_to_accept_hours: timeToAcceptHours }, { correlationId });
  }

  // Tour events
  async trackTourStarted(correlationId: string) {
    await this.trackEvent("onboarding.tour.started", {}, { correlationId });
  }

  async trackTourCompleted(durationMs: number, microtaskCompleted: boolean, correlationId: string) {
    await this.trackEvent("onboarding.tour.completed", { duration_ms: durationMs, microtask_completed: microtaskCompleted }, { correlationId });
  }
}

export const Analytics = new AnalyticsService();
