/**
 * Security Scanner for Runtime Security Checks
 * Performs security validations and monitoring
 */

import { prodConsole } from "@/lib/production-logger";
import type { SecurityScanResult, SecurityViolation } from "./types";
import {
  scanForXSS,
  scanForSQLInjection,
  scanForSensitiveData,
  scanForInsecureCommunication,
  scanCSPCompliance,
} from "./scanners";

class SecurityScanner {
  private violations: SecurityViolation[] = [];

  /**
   * Scan for XSS vulnerabilities in dynamic content
   */
  scanForXSS(content: string, location?: string): SecurityViolation[] {
    return scanForXSS(content, location);
  }

  /**
   * Scan for SQL injection patterns
   */
  scanForSQLInjection(query: string, location?: string): SecurityViolation[] {
    return scanForSQLInjection(query, location);
  }

  /**
   * Scan for sensitive data exposure
   */
  scanForSensitiveData(data: unknown, location?: string): SecurityViolation[] {
    return scanForSensitiveData(data, location);
  }

  /**
   * Scan for insecure communication
   */
  scanForInsecureCommunication(): SecurityViolation[] {
    return scanForInsecureCommunication();
  }

  /**
   * Validate CSP compliance
   */
  scanCSPCompliance(content?: string): SecurityViolation[] {
    return scanCSPCompliance(content);
  }

  /**
   * Perform comprehensive security scan
   */
  performFullScan(options?: {
    content?: string;
    query?: string;
    data?: unknown;
    location?: string;
  }): SecurityScanResult {
    this.violations = [];

    // XSS scan
    if (options?.content) {
      this.violations.push(
        ...scanForXSS(options.content, options.location)
      );
    }

    // SQL injection scan
    if (options?.query) {
      this.violations.push(
        ...scanForSQLInjection(options.query, options.location)
      );
    }

    // Sensitive data scan
    if (options?.data) {
      this.violations.push(
        ...scanForSensitiveData(options.data, options.location)
      );
    }

    // Communication security scan
    this.violations.push(...scanForInsecureCommunication());

    // CSP compliance scan
    this.violations.push(...scanCSPCompliance(options?.content));

    // Calculate security score
    const score = this.calculateSecurityScore();

    return {
      passed: this.violations.length === 0,
      violations: this.violations,
      score,
    };
  }

  /**
   * Calculate security score based on violations
   */
  private calculateSecurityScore(): number {
    let score = 100;

    for (const violation of this.violations) {
      switch (violation.severity) {
        case "critical":
          score -= 25;
          break;
        case "high":
          score -= 15;
          break;
        case "medium":
          score -= 10;
          break;
        case "low":
          score -= 5;
          break;
      }
    }

    return Math.max(0, score);
  }

  /**
   * Log security violations
   */
  logViolations(): void {
    if (this.violations.length === 0) {
      prodConsole.log("Security scan passed - no violations detected");
      return;
    }

    prodConsole.warn(
      `Security scan found ${this.violations.length} violations:`
    );

    for (const violation of this.violations) {
      const level =
        violation.severity === "critical" || violation.severity === "high"
          ? "error"
          : "warn";
      prodConsole[level](
        `[${violation.severity.toUpperCase()}] ${violation.type}: ${
          violation.message
        }`,
        {
          location: violation.location,
          recommendation: violation.recommendation,
        }
      );
    }
  }
}

// Singleton instance
export const securityScanner = new SecurityScanner();

// Utility functions
export function scanContent(
  content: string,
  location?: string
): SecurityScanResult {
  return securityScanner.performFullScan({ content, location });
}

export function scanQuery(
  query: string,
  location?: string
): SecurityScanResult {
  return securityScanner.performFullScan({ query, location });
}

export function scanData(data: unknown, location?: string): SecurityScanResult {
  return securityScanner.performFullScan({ data, location });
}

// Auto-scan on page load in development
if (import.meta.env.DEV) {
  document.addEventListener("DOMContentLoaded", () => {
    setTimeout(() => {
      const result = securityScanner.performFullScan();
      if (!result.passed) {
        securityScanner.logViolations();
      }
    }, 1000);
  });
}
