/**
 * React hook for PostHog analytics integration.
 *
 * - Auto-tracks page views on route changes
 * - Auto-identifies user when auth state changes
 * - Exposes helpers to track business events with typed properties
 */

import { useEffect, useCallback, useRef } from 'react';
import { useLocation } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';
import {
  identify,
  trackEvent,
  trackPageView,
  reset,
  setTenant,
} from '@/lib/posthog';

/**
 * Core analytics hook. Mount once near the top of the component tree
 * (inside BrowserRouter + AuthProvider). It will:
 *   1. Track every route change as a page view
 *   2. Identify / reset the user on auth changes
 */
export function usePostHogAnalytics() {
  const location = useLocation();
  const { user, profile } = useAuth();
  const previousUserIdRef = useRef<string | null>(null);

  // ---- Page view tracking ----
  useEffect(() => {
    trackPageView(location.pathname);
  }, [location.pathname]);

  // ---- User identification ----
  useEffect(() => {
    const currentUserId = user?.id ?? null;

    // User logged in or changed
    if (currentUserId && currentUserId !== previousUserIdRef.current) {
      identify(currentUserId, {
        email: user?.email ?? null,
        name: profile?.full_name ?? null,
      });

      // Set tenant group if available
      if (profile?.tenant_id) {
        setTenant(profile.tenant_id);
      }
    }

    // User logged out
    if (!currentUserId && previousUserIdRef.current) {
      reset();
    }

    previousUserIdRef.current = currentUserId;
  }, [user?.id, user?.email, profile?.full_name, profile?.tenant_id]);

  // ---- Business event helpers ----

  const trackLogin = useCallback((method: 'password' | 'magic_link' | 'oauth') => {
    trackEvent('user_login', { method });
  }, []);

  const trackSignup = useCallback((method: string) => {
    trackEvent('user_signup', { method });
  }, []);

  const trackOnboardingComplete = useCallback((durationMs?: number) => {
    trackEvent('onboarding_completed', { duration_ms: durationMs ?? null });
  }, []);

  const trackAttendanceMarked = useCallback(
    (props: { classId: string; studentCount: number; status: string }) => {
      trackEvent('attendance_marked', {
        class_id: props.classId,
        student_count: props.studentCount,
        status: props.status,
      });
    },
    []
  );

  const trackGradeEntry = useCallback(
    (props: { subjectId: string; studentCount: number }) => {
      trackEvent('grade_entry', {
        subject_id: props.subjectId,
        student_count: props.studentCount,
      });
    },
    []
  );

  const trackPaymentCreated = useCallback(
    (props: { amount: string; currency: string; gateway: string }) => {
      trackEvent('payment_created', {
        amount: props.amount,
        currency: props.currency,
        gateway: props.gateway,
      });
    },
    []
  );

  const trackReportGenerated = useCallback(
    (props: { reportType: string; format?: string }) => {
      trackEvent('report_generated', {
        report_type: props.reportType,
        format: props.format ?? null,
      });
    },
    []
  );

  return {
    trackEvent,
    trackLogin,
    trackSignup,
    trackOnboardingComplete,
    trackAttendanceMarked,
    trackGradeEntry,
    trackPaymentCreated,
    trackReportGenerated,
  };
}
