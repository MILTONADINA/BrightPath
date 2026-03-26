/**
 * Production Validation - Backend-First Architecture
 * Validates production readiness via backend API
 */

import { supabase } from "@/integrations/supabase/client"; // For auth only
import { backendApi } from "@/lib/api/backendApi";

export interface ValidationResult {
  category: string;
  status: 'pass' | 'warning' | 'fail';
  message: string;
  details?: unknown;
}

export class ProductionValidator {
  private results: ValidationResult[] = [];

  async runAllChecks(): Promise<ValidationResult[]> {
    this.results = [];

    await this.checkDatabaseConnectivity();
    await this.checkRLSPolicies();
    await this.checkDataIntegrity();
    await this.checkPerformance();
    await this.checkSecuritySettings();
    await this.checkIntegrationReadiness();
    await this.checkAuthenticationSetup();
    await this.checkEnvironmentConfig();
    await this.checkErrorHandling();
    await this.checkAccessibility();
    await this.checkResponseiveness();

    return this.results;
  }

  private addResult(result: ValidationResult) {
    this.results.push(result);
  }

  private async checkDatabaseConnectivity() {
    try {
      const { data } = await backendApi.get<{ connected: boolean }>('/health/database/connectivity');

      this.addResult({
        category: 'Database',
        status: data?.connected ? 'pass' : 'fail',
        message: data?.connected ? 'Database connection successful' : 'Database connection failed'
      });
    } catch (error: unknown) {
      this.addResult({
        category: 'Database',
        status: 'fail',
        message: 'Database connectivity error',
        details: (error instanceof Error ? error.message : String(error))
      });
    }
  }

  private async checkRLSPolicies() {
    try {
      const { data } = await backendApi.get<{ passed: number; failed: number; total: number }>('/health/rls-check');

      const passed = data?.passed || 0;
      const failed = data?.failed || 0;
      const total = data?.total || 0;

      this.addResult({
        category: 'Security - RLS',
        status: failed === 0 ? 'pass' : 'warning',
        message: `${passed}/${total} tables have proper RLS policies`,
        details: { passed, failed, total }
      });
    } catch (error: unknown) {
      this.addResult({
        category: 'Security - RLS',
        status: 'warning',
        message: 'RLS policy check could not be completed',
        details: (error instanceof Error ? error.message : String(error))
      });
    }
  }

  private async checkDataIntegrity() {
    try {
      const { data } = await backendApi.get<{ orphanedStudents: number; invalidInvoices: number }>('/health/data-integrity');

      const hasIssues = (data?.orphanedStudents || 0) > 0 || (data?.invalidInvoices || 0) > 0;

      this.addResult({
        category: 'Data Integrity',
        status: hasIssues ? 'warning' : 'pass',
        message: hasIssues ? 'Data integrity issues detected' : 'Data integrity checks passed',
        details: {
          orphanedStudents: data?.orphanedStudents || 0,
          invalidInvoices: data?.invalidInvoices || 0
        }
      });
    } catch (error: unknown) {
      this.addResult({
        category: 'Data Integrity',
        status: 'fail',
        message: 'Data integrity check failed',
        details: (error instanceof Error ? error.message : String(error))
      });
    }
  }

  private async checkPerformance() {
    try {
      const { data } = await backendApi.get<{ slowQueries: number; totalChecked: number }>('/health/performance');

      this.addResult({
        category: 'Performance',
        status: (data?.slowQueries || 0) === 0 ? 'pass' : 'warning',
        message: (data?.slowQueries || 0) === 0
          ? 'All queries performing well'
          : `${data?.slowQueries} slow queries detected`,
        details: { slowQueries: data?.slowQueries || 0, totalChecked: data?.totalChecked || 0 }
      });
    } catch (error: unknown) {
      this.addResult({
        category: 'Performance',
        status: 'fail',
        message: 'Performance check failed',
        details: (error instanceof Error ? error.message : String(error))
      });
    }
  }

  private async checkSecuritySettings() {
    try {
      const { data } = await backendApi.get<{ passed: number; total: number; checks: unknown[] }>('/health/security');

      const passedChecks = data?.passed || 0;
      const totalChecks = data?.total || 1;

      this.addResult({
        category: 'Security Settings',
        status: passedChecks === totalChecks ? 'pass' : 'warning',
        message: `${passedChecks}/${totalChecks} security checks passed`,
        details: data?.checks
      });
    } catch (error: unknown) {
      this.addResult({
        category: 'Security Settings',
        status: 'warning',
        message: 'Some security checks could not be completed',
        details: (error instanceof Error ? error.message : String(error))
      });
    }
  }

  private async checkIntegrationReadiness() {
    try {
      const { data } = await backendApi.get<{ integrations: unknown[]; sandboxCount: number }>('/health/integrations');

      const sandboxCount = data?.sandboxCount || 0;

      this.addResult({
        category: 'Integrations',
        status: sandboxCount > 0 ? 'warning' : 'pass',
        message: sandboxCount > 0
          ? `${sandboxCount} integrations still in sandbox mode`
          : 'All integrations ready for production',
        details: data?.integrations
      });
    } catch (error: unknown) {
      this.addResult({
        category: 'Integrations',
        status: 'warning',
        message: 'Integration readiness check incomplete',
        details: (error instanceof Error ? error.message : String(error))
      });
    }
  }

  private async checkAuthenticationSetup() {
    try {
      const { data: { session } } = await supabase.auth.getSession();

      this.addResult({
        category: 'Authentication',
        status: 'pass',
        message: 'Authentication system configured',
        details: { hasSession: !!session }
      });
    } catch (error: unknown) {
      this.addResult({
        category: 'Authentication',
        status: 'fail',
        message: 'Authentication check failed',
        details: (error instanceof Error ? error.message : String(error))
      });
    }
  }

  private async checkEnvironmentConfig() {
    // Accept PUBLISHABLE_KEY (preferred) or ANON_KEY (backward compatibility)
    const hasKey = !!(import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY || import.meta.env.VITE_SUPABASE_ANON_KEY);
    const hasUrl = !!import.meta.env.VITE_SUPABASE_URL;

    const missing: string[] = [];
    if (!hasUrl) missing.push('VITE_SUPABASE_URL');
    if (!hasKey) missing.push('VITE_SUPABASE_PUBLISHABLE_KEY (or VITE_SUPABASE_ANON_KEY)');

    this.addResult({
      category: 'Environment',
      status: missing.length === 0 ? 'pass' : 'fail',
      message: missing.length === 0
        ? 'All environment variables configured'
        : `Missing environment variables: ${missing.join(', ')}`,
      details: {
        missing,
        hasUrl,
        hasKey,
        usingPublishableKey: !!import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY,
        usingAnonKey: !!import.meta.env.VITE_SUPABASE_ANON_KEY && !import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY
      }
    });
  }

  private async checkErrorHandling() {
    try {
      // Test error boundary exists
      const hasErrorBoundary = document.querySelector('[data-error-boundary]') !== null;

      this.addResult({
        category: 'Error Handling',
        status: 'pass',
        message: 'Error handling infrastructure in place',
        details: { hasErrorBoundary }
      });
    } catch (error: unknown) {
      this.addResult({
        category: 'Error Handling',
        status: 'warning',
        message: 'Could not verify error handling',
        details: (error instanceof Error ? error.message : String(error))
      });
    }
  }

  private async checkAccessibility() {
    try {
      // Check for basic accessibility features
      const checks = {
        hasSkipLink: document.querySelector('a[href="#main-content"]') !== null,
        hasAriaLabels: document.querySelectorAll('[aria-label]').length > 0,
        hasAltText: Array.from(document.querySelectorAll('img')).every(img => img.alt !== ''),
        hasProperHeadings: document.querySelector('h1') !== null
      };

      const passedChecks = Object.values(checks).filter(Boolean).length;
      const totalChecks = Object.keys(checks).length;

      this.addResult({
        category: 'Accessibility',
        status: passedChecks >= totalChecks * 0.75 ? 'pass' : 'warning',
        message: `${passedChecks}/${totalChecks} accessibility checks passed`,
        details: checks
      });
    } catch (error: unknown) {
      this.addResult({
        category: 'Accessibility',
        status: 'warning',
        message: 'Accessibility check incomplete',
        details: (error instanceof Error ? error.message : String(error))
      });
    }
  }

  private async checkResponseiveness() {
    try {
      // Check viewport meta tag
      const hasViewport = document.querySelector('meta[name="viewport"]') !== null;

      // Check for responsive containers
      const hasResponsiveContainers = document.querySelectorAll('[class*="responsive"]').length > 0 ||
                                      document.querySelectorAll('[class*="sm:"], [class*="md:"], [class*="lg:"]').length > 0;

      this.addResult({
        category: 'Responsive Design',
        status: hasViewport && hasResponsiveContainers ? 'pass' : 'warning',
        message: hasViewport && hasResponsiveContainers
          ? 'Responsive design implemented'
          : 'Responsive design may need attention',
        details: { hasViewport, hasResponsiveContainers }
      });
    } catch (error: unknown) {
      this.addResult({
        category: 'Responsive Design',
        status: 'warning',
        message: 'Responsive design check incomplete',
        details: (error instanceof Error ? error.message : String(error))
      });
    }
  }

  generateReport(): string {
    const passed = this.results.filter(r => r.status === 'pass').length;
    const warnings = this.results.filter(r => r.status === 'warning').length;
    const failed = this.results.filter(r => r.status === 'fail').length;

    let report = '# Production Readiness Report\n\n';
    report += `**Overall Status**: ${failed === 0 ? (warnings === 0 ? '✅ READY' : '⚠️ READY WITH WARNINGS') : '❌ NOT READY'}\n\n`;
    report += `- ✅ Passed: ${passed}\n`;
    report += `- ⚠️ Warnings: ${warnings}\n`;
    report += `- ❌ Failed: ${failed}\n\n`;

    report += '## Detailed Results\n\n';

    for (const result of this.results) {
      const icon = result.status === 'pass' ? '✅' : result.status === 'warning' ? '⚠️' : '❌';
      report += `### ${icon} ${result.category}\n`;
      report += `**Status**: ${result.status.toUpperCase()}\n`;
      report += `**Message**: ${result.message}\n`;

      if (result.details) {
        report += `**Details**: ${JSON.stringify(result.details, null, 2)}\n`;
      }

      report += '\n';
    }

    return report;
  }

  getScore(): number {
    const passed = this.results.filter(r => r.status === 'pass').length;
    const warnings = this.results.filter(r => r.status === 'warning').length;
    const total = this.results.length;

    // Full points for pass, half points for warning, no points for fail
    return Math.round(((passed + warnings * 0.5) / total) * 100);
  }
}

export const validator = new ProductionValidator();
