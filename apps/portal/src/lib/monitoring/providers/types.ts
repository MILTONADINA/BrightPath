export type MonitoringProvider = "sentry" | "logrocket" | "datadog" | "bugsnag" | "none";

export interface MonitoringConfig {
  provider: MonitoringProvider;
  dsn?: string;
  environment?: string;
  enablePerformance?: boolean;
  enableSession?: boolean;
  sampleRate?: number;
}

export interface ErrorContext {
  user?: {
    id: string;
    email?: string;
    name?: string;
  };
  tags?: Record<string, string>;
  extra?: Record<string, unknown>;
}

// Configuration structure for system settings
export const MONITORING_PROVIDERS = [
  { value: "none", label: "Disabled" },
  { value: "sentry", label: "Sentry", website: "https://sentry.io" },
  { value: "logrocket", label: "LogRocket", website: "https://logrocket.com" },
  { value: "datadog", label: "Datadog RUM", website: "https://www.datadoghq.com" },
  { value: "bugsnag", label: "Bugsnag", website: "https://www.bugsnag.com" },
] as const;
