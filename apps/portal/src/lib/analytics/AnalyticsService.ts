/**
 * Analytics and tracking utilities with database persistence
 */

import { backendApi } from '@/lib/api/backendApi';
import { browserStore } from '@/lib/auth/durable-auth-storage';
import { trackEvent as captureProductEvent } from '@/lib/posthog';
import type { AnalyticsEventProperties, TrackEventOptions } from './types';

export class AnalyticsService {
  private sessionId: string;

  constructor() {
    this.sessionId = this.getOrCreateSessionId();
  }

  private getOrCreateSessionId(): string {
    let sessionId = browserStore.getItem('analyticsSessionId');
    if (!sessionId) {
      sessionId = crypto.randomUUID();
      browserStore.setItem('analyticsSessionId', sessionId);
    }
    return sessionId;
  }

  async trackEvent(
    eventName: string,
    properties: AnalyticsEventProperties = {},
    options: TrackEventOptions = {}
  ): Promise<void> {
    try {
      // Onboarding progression is authoritative product state and therefore
      // traverses the validated NestJS endpoint. Authentication and identity
      // are derived there; the browser never supplies a user or tenant as
      // authority.
      if (eventName.startsWith('onboarding')) {
        try {
          await backendApi.post('/organization/onboarding-event', {
            eventType: eventName.includes('completed')
              ? 'step_completed'
              : eventName.includes('started')
                ? 'step_started'
                : eventName.includes('skipped')
                  ? 'step_abandoned'
                  : 'step_started',
            stepName: (properties.step as string) || eventName,
            metadata: properties,
          });
          return;
        } catch {
          return;
        }
      }

      // Other product analytics are switched off (OWNER-TELEMETRY-001 Option A):
      // lib/posthog.ts is a no-op, so nothing leaves the portal here. The former
      // path called an undeployed Supabase Edge Function, bypassed the NestJS
      // boundary when enabled, and failed for every event in environments where
      // the function did not exist.
      captureProductEvent(eventName, {
        ...properties,
        session_id: this.sessionId,
        tenant_id: options.tenantId,
        correlation_id: options.correlationId,
      });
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
      ...context,
    });
  }

  async trackPerformance(metricName: string, durationMs: number) {
    await this.trackEvent('performance.metric', {
      metric_name: metricName,
      duration_ms: durationMs,
    });
  }

  // Onboarding specific events
  async trackOnboardingStarted(
    persona: 'school_admin' | 'end_user',
    correlationId: string,
    entryPoint: string
  ) {
    await this.trackEvent(
      'onboarding.started',
      { persona, entry_point: entryPoint },
      { correlationId }
    );
  }

  async trackOnboardingStepViewed(step: string, stepNumber: number, correlationId: string) {
    await this.trackEvent(
      'onboarding.step.viewed',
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
      'onboarding.step.completed',
      { step, duration_ms: durationMs, validation_errors: validationErrors },
      { correlationId }
    );
  }

  async trackOnboardingStepSkipped(step: string, skippedReason: string, correlationId: string) {
    await this.trackEvent(
      'onboarding.step.skipped',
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
      'onboarding.completed',
      { total_duration_ms: totalDurationMs, skipped_steps_count: skippedStepsCount },
      { correlationId }
    );
  }

  async trackOnboardingResumed(step: string, timeSinceStartHours: number, correlationId: string) {
    await this.trackEvent(
      'onboarding.resumed',
      { step, time_since_start_hours: timeSinceStartHours },
      { correlationId }
    );
  }

  // Integration test events
  async trackIntegrationTestStarted(integrationType: string, correlationId: string) {
    await this.trackEvent(
      'onboarding.integration.test_started',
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
      'onboarding.integration.test_succeeded',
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
      'onboarding.integration.test_failed',
      { integration_type: integrationType, error_code: errorCode, error_message: errorMessage },
      { correlationId }
    );
  }

  // Import events
  async trackImportValidationStarted(importType: string, correlationId: string) {
    await this.trackEvent(
      'onboarding.import.validation_started',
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
      'onboarding.import.validation_succeeded',
      { import_type: importType, row_count: rowCount },
      { correlationId }
    );
  }

  async trackImportValidationFailed(importType: string, errorCount: number, correlationId: string) {
    await this.trackEvent(
      'onboarding.import.validation_failed',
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
      'onboarding.import.committed',
      { import_type: importType, success_count: successCount, failure_count: failureCount },
      { correlationId }
    );
  }

  // Invite events
  async trackInvitesSent(count: number, channels: string[], correlationId: string) {
    await this.trackEvent(
      'onboarding.invites.sent',
      { count, channels: channels.join(',') },
      { correlationId }
    );
  }

  async trackInviteAccepted(inviteId: string, timeToAcceptHours: number, correlationId: string) {
    await this.trackEvent(
      'onboarding.invites.accepted',
      { invite_id: inviteId, time_to_accept_hours: timeToAcceptHours },
      { correlationId }
    );
  }

  // Tour events
  async trackTourStarted(correlationId: string) {
    await this.trackEvent('onboarding.tour.started', {}, { correlationId });
  }

  async trackTourCompleted(durationMs: number, microtaskCompleted: boolean, correlationId: string) {
    await this.trackEvent(
      'onboarding.tour.completed',
      { duration_ms: durationMs, microtask_completed: microtaskCompleted },
      { correlationId }
    );
  }
}

export const Analytics = new AnalyticsService();
