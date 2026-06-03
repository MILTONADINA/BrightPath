export interface SecurityViolation {
  type:
    | "xss"
    | "csrf"
    | "injection"
    | "csp"
    | "sensitive_data"
    | "insecure_communication";
  severity: "low" | "medium" | "high" | "critical";
  message: string;
  location?: string;
  recommendation: string;
}

export interface SecurityScanResult {
  passed: boolean;
  violations: SecurityViolation[];
  score: number; // 0-100
}
