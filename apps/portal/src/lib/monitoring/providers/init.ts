import type { MonitoringConfig } from "./types";

/**
 * Initialize Sentry
 */
export async function initializeSentry(config: MonitoringConfig) {
  // Dynamic import with variable to prevent Vite from analyzing
  try {
    const moduleName = `@${"sentry"}/react`;
    const Sentry = await import(/* @vite-ignore */ moduleName);
    Sentry.init({
      dsn: config.dsn,
      environment: config.environment || "production",
      tracesSampleRate: config.sampleRate || 0.1,
    });
  } catch {
    if (import.meta.env.DEV) console.warn('[Monitoring] Sentry not available');
  }
}

/**
 * Initialize LogRocket
 */
export async function initializeLogRocket(config: MonitoringConfig) {
  try {
    const moduleName = "logrocket";
    const LogRocket = await import(/* @vite-ignore */ moduleName);
    if (config.dsn) {
      LogRocket.default.init(config.dsn);
    }
  } catch {
    if (import.meta.env.DEV) console.warn('[Monitoring] LogRocket not available');
  }
}

/**
 * Initialize Datadog RUM
 */
export async function initializeDatadog(config: MonitoringConfig) {
  try {
    const moduleName = `@${"datadog"}/browser-rum`;
    const { datadogRum } = await import(/* @vite-ignore */ moduleName);
    datadogRum.init({
      applicationId: config.dsn?.split(":")[0] || "",
      clientToken: config.dsn?.split(":")[1] || "",
      site: "datadoghq.com",
      service: "school-management",
      env: config.environment || "production",
      version: "1.0.0",
      sessionSampleRate: config.sampleRate ? config.sampleRate * 100 : 10,
    });
  } catch {
    if (import.meta.env.DEV) console.warn('[Monitoring] Datadog not available');
  }
}

/**
 * Initialize Bugsnag
 */
export async function initializeBugsnag(config: MonitoringConfig) {
  try {
    const moduleName = `@${"bugsnag"}/js`;
    const Bugsnag = await import(/* @vite-ignore */ moduleName);
    Bugsnag.default.start({
      apiKey: config.dsn || "",
      releaseStage: config.environment || "production",
    });
  } catch {
    if (import.meta.env.DEV) console.warn('[Monitoring] Bugsnag not available');
  }
}
