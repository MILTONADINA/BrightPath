import { supabase } from "@/lib/auth/supabase-client"; // transitional path only
import { getBffAuthAdapter } from "@/lib/bff/web-session/auth-adapter";
import { isBffSessionMode } from "@/lib/bff/web-session/session-mode.config";
import { backendApi } from "@/lib/api/backendApi";
import type { ValidationResult } from "./types";

export async function checkDatabaseConnectivity(): Promise<ValidationResult> {
  try {
    const { data } = await backendApi.get<{ connected: boolean }>('/health/database/connectivity');

    return {
      category: 'Database',
      status: data?.connected ? 'pass' : 'fail',
      message: data?.connected ? 'Database connection successful' : 'Database connection failed'
    };
  } catch (error: unknown) {
    return {
      category: 'Database',
      status: 'fail',
      message: 'Database connectivity error',
      details: (error instanceof Error ? error.message : String(error))
    };
  }
}

export async function checkRLSPolicies(): Promise<ValidationResult> {
  try {
    const { data } = await backendApi.get<{ passed: number; failed: number; total: number }>('/health/rls-check');

    const passed = data?.passed || 0;
    const failed = data?.failed || 0;
    const total = data?.total || 0;

    return {
      category: 'Security - RLS',
      status: failed === 0 ? 'pass' : 'warning',
      message: `${passed}/${total} tables have proper RLS policies`,
      details: { passed, failed, total }
    };
  } catch (error: unknown) {
    return {
      category: 'Security - RLS',
      status: 'warning',
      message: 'RLS policy check could not be completed',
      details: (error instanceof Error ? error.message : String(error))
    };
  }
}

export async function checkDataIntegrity(): Promise<ValidationResult> {
  try {
    const { data } = await backendApi.get<{ orphanedStudents: number; invalidInvoices: number }>('/health/data-integrity');

    const hasIssues = (data?.orphanedStudents || 0) > 0 || (data?.invalidInvoices || 0) > 0;

    return {
      category: 'Data Integrity',
      status: hasIssues ? 'warning' : 'pass',
      message: hasIssues ? 'Data integrity issues detected' : 'Data integrity checks passed',
      details: {
        orphanedStudents: data?.orphanedStudents || 0,
        invalidInvoices: data?.invalidInvoices || 0
      }
    };
  } catch (error: unknown) {
    return {
      category: 'Data Integrity',
      status: 'fail',
      message: 'Data integrity check failed',
      details: (error instanceof Error ? error.message : String(error))
    };
  }
}

export async function checkPerformance(): Promise<ValidationResult> {
  try {
    const { data } = await backendApi.get<{ slowQueries: number; totalChecked: number }>('/health/performance');

    return {
      category: 'Performance',
      status: (data?.slowQueries || 0) === 0 ? 'pass' : 'warning',
      message: (data?.slowQueries || 0) === 0
        ? 'All queries performing well'
        : `${data?.slowQueries} slow queries detected`,
      details: { slowQueries: data?.slowQueries || 0, totalChecked: data?.totalChecked || 0 }
    };
  } catch (error: unknown) {
    return {
      category: 'Performance',
      status: 'fail',
      message: 'Performance check failed',
      details: (error instanceof Error ? error.message : String(error))
    };
  }
}

export async function checkSecuritySettings(): Promise<ValidationResult> {
  try {
    const { data } = await backendApi.get<{ passed: number; total: number; checks: unknown[] }>('/health/security');

    const passedChecks = data?.passed || 0;
    const totalChecks = data?.total || 1;

    return {
      category: 'Security Settings',
      status: passedChecks === totalChecks ? 'pass' : 'warning',
      message: `${passedChecks}/${totalChecks} security checks passed`,
      details: data?.checks
    };
  } catch (error: unknown) {
    return {
      category: 'Security Settings',
      status: 'warning',
      message: 'Some security checks could not be completed',
      details: (error instanceof Error ? error.message : String(error))
    };
  }
}

export async function checkIntegrationReadiness(): Promise<ValidationResult> {
  try {
    const { data } = await backendApi.get<{ integrations: unknown[]; sandboxCount: number }>('/health/integrations');

    const sandboxCount = data?.sandboxCount || 0;

    return {
      category: 'Integrations',
      status: sandboxCount > 0 ? 'warning' : 'pass',
      message: sandboxCount > 0
        ? `${sandboxCount} integrations still in sandbox mode`
        : 'All integrations ready for production',
      details: data?.integrations
    };
  } catch (error: unknown) {
    return {
      category: 'Integrations',
      status: 'warning',
      message: 'Integration readiness check incomplete',
      details: (error instanceof Error ? error.message : String(error))
    };
  }
}

export async function checkAuthenticationSetup(): Promise<ValidationResult> {
  try {
    if (isBffSessionMode()) {
      // FR-005: the same-origin web-session status, never the provider SDK.
      const principal = await getBffAuthAdapter().currentPrincipal();
      return {
        category: 'Authentication',
        status: 'pass',
        message: 'Authentication system configured (BFF web session)',
        details: { hasSession: principal !== null }
      };
    }
    const { data: { session }, error } = await supabase.auth.getSession();
    if (error) throw error;

    return {
      category: 'Authentication',
      status: 'pass',
      message: 'Authentication system configured',
      details: { hasSession: !!session }
    };
  } catch (error: unknown) {
    return {
      category: 'Authentication',
      status: 'fail',
      message: 'Authentication check failed',
      details: (error instanceof Error ? error.message : String(error))
    };
  }
}
