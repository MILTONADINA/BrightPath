/**
 * Production Validation - Backend-First Architecture
 * Validates production readiness via backend API
 */

import type { ValidationResult } from "./types";
import {
  checkDatabaseConnectivity,
  checkRLSPolicies,
  checkDataIntegrity,
  checkPerformance,
  checkSecuritySettings,
  checkIntegrationReadiness,
  checkAuthenticationSetup,
} from "./backend-checks";
import {
  checkEnvironmentConfig,
  checkErrorHandling,
  checkAccessibility,
  checkResponseiveness,
} from "./client-checks";

export class ProductionValidator {
  private results: ValidationResult[] = [];

  async runAllChecks(): Promise<ValidationResult[]> {
    this.results = [];

    this.results.push(await checkDatabaseConnectivity());
    this.results.push(await checkRLSPolicies());
    this.results.push(await checkDataIntegrity());
    this.results.push(await checkPerformance());
    this.results.push(await checkSecuritySettings());
    this.results.push(await checkIntegrationReadiness());
    this.results.push(await checkAuthenticationSetup());
    this.results.push(checkEnvironmentConfig());
    this.results.push(checkErrorHandling());
    this.results.push(checkAccessibility());
    this.results.push(checkResponseiveness());

    return this.results;
  }

  generateReport(): string {
    const passed = this.results.filter(r => r.status === 'pass').length;
    const warnings = this.results.filter(r => r.status === 'warning').length;
    const failed = this.results.filter(r => r.status === 'fail').length;

    let report = '# Production Readiness Report\n\n';
    report += `**Overall Status**: ${failed === 0 ? (warnings === 0 ? 'READY' : 'READY WITH WARNINGS') : 'NOT READY'}\n\n`;
    report += `- Passed: ${passed}\n`;
    report += `- Warnings: ${warnings}\n`;
    report += `- Failed: ${failed}\n\n`;

    report += '## Detailed Results\n\n';

    for (const result of this.results) {
      const icon = result.status === 'pass' ? '[PASS]' : result.status === 'warning' ? '[WARN]' : '[FAIL]';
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
