/**
 * Monitoring and Error Tracking Setup
 * Supports multiple providers: Sentry, LogRocket, Datadog, Bugsnag
 * Owner can configure API keys in system settings
 */

import { isTelemetryPermitted } from "@/lib/telemetry/telemetry-gate";
import type { MonitoringConfig, ErrorContext } from "./providers/types";
import {
  initializeSentry,
  initializeLogRocket,
  initializeDatadog,
  initializeBugsnag,
} from "./providers/init";
import {
  captureSentryError,
  captureLogRocketError,
  captureDatadogError,
  captureBugsnagError,
} from "./providers/capture";

class MonitoringService {
  private config: MonitoringConfig | null = null;
  private initialized = false;

  /**
   * Initialize monitoring with configuration
   * Call this during app bootstrap after retrieving config from settings
   */
  async initialize(config: MonitoringConfig) {
    if (this.initialized) {
      const { prodConsole } = await import('../production-logger');
      prodConsole.warn("Monitoring already initialized");
      return;
    }

    this.config = config;

    if (config.provider === "none" || !config.dsn) {
      return;
    }

    // INV-SEC-029: a configured provider is not a permitted provider. The
    // telemetry gate (recorded owner decision AND an explicit build flag) is
    // the only way any of these SDKs may start; providers the gate does not
    // know (LogRocket, Datadog, Bugsnag) are never permitted.
    if (!isTelemetryPermitted(config.provider)) {
      return;
    }

    try {
      switch (config.provider) {
        case "sentry":
          await initializeSentry(config);
          break;
        case "logrocket":
          await initializeLogRocket(config);
          break;
        case "datadog":
          await initializeDatadog(config);
          break;
        case "bugsnag":
          await initializeBugsnag(config);
          break;
      }

      this.initialized = true;
    } catch (error) {
      if (import.meta.env.DEV) console.warn('[Monitoring] Initialization failed:', error);
    }
  }

  /**
   * Capture error
   */
  captureError(error: Error, context?: ErrorContext) {
    if (!this.initialized || !this.config || this.config.provider === "none") {
      return;
    }

    try {
      switch (this.config.provider) {
        case "sentry":
          captureSentryError(error, context);
          break;
        case "logrocket":
          captureLogRocketError(error, context);
          break;
        case "datadog":
          captureDatadogError(error, context);
          break;
        case "bugsnag":
          captureBugsnagError(error, context);
          break;
      }
    } catch (e) {
      if (import.meta.env.DEV) console.warn('[Monitoring] Failed to capture error:', e);
    }
  }

  /**
   * Set user context
   */
  setUser(user: ErrorContext["user"]) {
    if (!this.initialized || !this.config || this.config.provider === "none") {
      return;
    }

    try {
      switch (this.config.provider) {
        case "sentry":
          {
            const moduleName = `@${"sentry"}/react`;
            import(/* @vite-ignore */ moduleName).then((Sentry) => Sentry.setUser(user || null)).catch((e) => { if (import.meta.env.DEV) console.warn('[Monitoring] setUser failed:', e); });
          }
          break;
        case "logrocket":
          if (user) {
            const moduleName = "logrocket";
            import(/* @vite-ignore */ moduleName).then((LogRocket) =>
              LogRocket.default.identify(user.id, {
                name: user.name,
                email: user.email,
              })
            ).catch((e) => { if (import.meta.env.DEV) console.warn('[Monitoring] setUser failed:', e); });
          }
          break;
        case "datadog":
          {
            const moduleName = `@${"datadog"}/browser-rum`;
            import(/* @vite-ignore */ moduleName).then(({ datadogRum }) =>
              datadogRum.setUser(user || {})
            ).catch((e) => { if (import.meta.env.DEV) console.warn('[Monitoring] setUser failed:', e); });
          }
          break;
        case "bugsnag":
          if (user) {
            const moduleName = `@${"bugsnag"}/js`;
            import(/* @vite-ignore */ moduleName).then((Bugsnag) =>
              Bugsnag.default.setUser(user.id, user.email, user.name)
            ).catch((e) => { if (import.meta.env.DEV) console.warn('[Monitoring] setUser failed:', e); });
          }
          break;
      }
    } catch (e) {
      if (import.meta.env.DEV) console.warn('[Monitoring] Failed to set user:', e);
    }
  }

  /**
   * Track custom event
   */
  trackEvent(name: string, properties?: Record<string, unknown>) {
    if (!this.initialized || !this.config || this.config.provider === "none") {
      return;
    }

    try {
      switch (this.config.provider) {
        case "sentry":
          {
            const moduleName = `@${"sentry"}/react`;
            import(/* @vite-ignore */ moduleName).then((Sentry) =>
              Sentry.captureMessage(name, {
                level: "info",
                extra: properties,
              })
            ).catch((e) => { if (import.meta.env.DEV) console.warn('[Monitoring] trackEvent failed:', e); });
          }
          break;
        case "logrocket":
          {
            const moduleName = "logrocket";
            import(/* @vite-ignore */ moduleName).then((LogRocket) =>
              LogRocket.default.track(name, properties)
            ).catch((e) => { if (import.meta.env.DEV) console.warn('[Monitoring] trackEvent failed:', e); });
          }
          break;
        case "datadog":
          {
            const moduleName = `@${"datadog"}/browser-rum`;
            import(/* @vite-ignore */ moduleName).then(({ datadogRum }) =>
              datadogRum.addAction(name, properties)
            ).catch((e) => { if (import.meta.env.DEV) console.warn('[Monitoring] trackEvent failed:', e); });
          }
          break;
        case "bugsnag":
          // Bugsnag doesn't support custom events
          break;
      }
    } catch (e) {
      if (import.meta.env.DEV) console.warn('[Monitoring] Failed to track event:', e);
    }
  }
}

// Export singleton instance
export const monitoring = new MonitoringService();
