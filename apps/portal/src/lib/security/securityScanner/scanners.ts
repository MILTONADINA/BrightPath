import { validateCSPCompliance } from "../cspPolicy";
import type { SecurityViolation } from "./types";

/**
 * Scan for XSS vulnerabilities in dynamic content
 */
export function scanForXSS(content: string, location?: string): SecurityViolation[] {
  const violations: SecurityViolation[] = [];

  // Check for potentially dangerous HTML patterns
  const dangerousPatterns = [
    {
      pattern: /<script[^>]*>.*?<\/script>/gi,
      message: "Script tag detected in user content",
    },
    { pattern: /javascript:/gi, message: "JavaScript URL detected" },
    { pattern: /on\w+\s*=/gi, message: "Inline event handler detected" },
    { pattern: /<iframe[^>]*>/gi, message: "Iframe tag detected" },
    { pattern: /<object[^>]*>/gi, message: "Object tag detected" },
    { pattern: /<embed[^>]*>/gi, message: "Embed tag detected" },
  ];

  for (const { pattern, message } of dangerousPatterns) {
    if (pattern.test(content)) {
      violations.push({
        type: "xss",
        severity: "high",
        message,
        location,
        recommendation: "Sanitize user input and use CSP headers",
      });
    }
  }

  return violations;
}

/**
 * Scan for SQL injection patterns
 */
export function scanForSQLInjection(query: string, location?: string): SecurityViolation[] {
  const violations: SecurityViolation[] = [];

  // Check for SQL injection patterns
  const sqlInjectionPatterns = [
    /(\bUNION\b|\bSELECT\b|\bINSERT\b|\bUPDATE\b|\bDELETE\b|\bDROP\b).*(\bFROM\b|\bWHERE\b|\bINTO\b)/gi,
    /('|").*(\bOR\b|\bAND\b).*(=|<|>).*('|")/gi,
    /;.*(\bDROP\b|\bDELETE\b|\bTRUNCATE\b)/gi,
  ];

  for (const pattern of sqlInjectionPatterns) {
    if (pattern.test(query)) {
      violations.push({
        type: "injection",
        severity: "critical",
        message: "Potential SQL injection pattern detected",
        location,
        recommendation: "Use parameterized queries and input validation",
      });
      break; // One violation per query is enough
    }
  }

  return violations;
}

/**
 * Scan for sensitive data exposure
 */
export function scanForSensitiveData(data: unknown, location?: string): SecurityViolation[] {
  const violations: SecurityViolation[] = [];

  if (typeof data !== "object" || data === null) {
    return violations;
  }

  const sensitiveKeys = [
    "password",
    "secret",
    "token",
    "key",
    "pin",
    "ssn",
    "credit_card",
    "api_key",
    "private_key",
    "auth_token",
    "session_token",
  ];

  const dataStr = JSON.stringify(data).toLowerCase();

  for (const key of sensitiveKeys) {
    if (dataStr.includes(`"${key}"`)) {
      violations.push({
        type: "sensitive_data",
        severity: "high",
        message: `Sensitive data key "${key}" detected in response`,
        location,
        recommendation: "Remove sensitive data from client responses",
      });
    }
  }

  return violations;
}

/**
 * Scan for insecure communication
 */
export function scanForInsecureCommunication(): SecurityViolation[] {
  const violations: SecurityViolation[] = [];

  // Check if running on HTTP in production
  if (import.meta.env.PROD && location.protocol === "http:") {
    violations.push({
      type: "insecure_communication",
      severity: "critical",
      message: "Application running on HTTP in production",
      recommendation: "Enable HTTPS and HSTS headers",
    });
  }

  // Check for mixed content
  if (location.protocol === "https:") {
    const resources = document.querySelectorAll(
      "script[src], link[href], img[src]"
    );
    for (const resource of resources) {
      const src =
        (resource as HTMLElement).getAttribute("src") ||
        (resource as HTMLElement).getAttribute("href");
      if (src && src.startsWith("http:")) {
        violations.push({
          type: "insecure_communication",
          severity: "medium",
          message: "Mixed content detected - HTTP resource on HTTPS page",
          location: src,
          recommendation: "Use HTTPS URLs for all resources",
        });
      }
    }
  }

  return violations;
}

/**
 * Validate CSP compliance
 */
export function scanCSPCompliance(content?: string): SecurityViolation[] {
  const violations: SecurityViolation[] = [];

  // Check if CSP header is present
  const cspHeader = document.querySelector(
    'meta[http-equiv="Content-Security-Policy"]'
  );
  if (!cspHeader) {
    violations.push({
      type: "csp",
      severity: "high",
      message: "Content Security Policy header not found",
      recommendation: "Implement CSP headers for XSS protection",
    });
  }

  // Validate content if provided
  if (content) {
    const cspResult = validateCSPCompliance(content);
    if (!cspResult.isCompliant) {
      for (const violation of cspResult.violations) {
        violations.push({
          type: "csp",
          severity: "medium",
          message: violation,
          recommendation: "Update content to comply with CSP policy",
        });
      }
    }
  }

  return violations;
}
