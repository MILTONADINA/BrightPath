/**
 * Monitoring and Error Tracking Setup
 * Supports multiple providers: Sentry, LogRocket, Datadog, Bugsnag
 * Owner can configure API keys in system settings
 */

export type MonitoringProvider = "sentry" | "logrocket" | "datadog" | "bugsnag" | "none";

interface MonitoringConfig {
  provider: MonitoringProvider;
  dsn?: string;
  environment?: string;
  enablePerformance?: boolean;
  enableSession?: boolean;
  sampleRate?: number;
}

interface ErrorContext {
  user?: {
    id: string;
    email?: string;
    name?: string;
  };
  tags?: Record<string, string>;
  extra?: Record<string, any>;
}

class MonitoringService {
  private config: MonitoringConfig | null = null;
  private initialized = false;

  /**
   * Initialize monitoring with configuration
   * Call this during app bootstrap after retrieving config from settings
   */
  async initialize(config: MonitoringConfig) {
    if (this.initialized) {
      console.warn("Monitoring already initialized");
      return;
    }

    this.config = config;

    if (config.provider === "none" || !config.dsn) {
      console.log("Monitoring disabled or no DSN provided");
      return;
    }

    try {
      switch (config.provider) {
        case "sentry":
          await this.initializeSentry(config);
          break;
        case "logrocket":
          await this.initializeLogRocket(config);
          break;
        case "datadog":
          await this.initializeDatadog(config);
          break;
        case "bugsnag":
          await this.initializeBugsnag(config);
          break;
      }

      this.initialized = true;
      console.log(`Monitoring initialized: ${config.provider}`);
    } catch (error) {
      console.error("Failed to initialize monitoring:", error);
    }
  }

  /**
   * Initialize Sentry
   */
  private async initializeSentry(config: MonitoringConfig) {
    // Dynamic import with variable to prevent Vite from analyzing
    try {
      const moduleName = `@${"sentry"}/react`;
      const Sentry = await import(/* @vite-ignore */ moduleName);
      Sentry.init({
        dsn: config.dsn,
        environment: config.environment || "production",
        tracesSampleRate: config.sampleRate || 0.1,
      });
    } catch (e) {
      console.warn("Sentry not installed. Install with: npm install @sentry/react");
    }
  }

  /**
   * Initialize LogRocket
   */
  private async initializeLogRocket(config: MonitoringConfig) {
    try {
      const moduleName = "logrocket";
      const LogRocket = await import(/* @vite-ignore */ moduleName);
      if (config.dsn) {
        LogRocket.default.init(config.dsn);
      }
    } catch (e) {
      console.warn("LogRocket not installed. Install with: npm install logrocket");
    }
  }

  /**
   * Initialize Datadog RUM
   */
  private async initializeDatadog(config: MonitoringConfig) {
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
    } catch (e) {
      console.warn("Datadog not installed. Install with: npm install @datadog/browser-rum");
    }
  }

  /**
   * Initialize Bugsnag
   */
  private async initializeBugsnag(config: MonitoringConfig) {
    try {
      const moduleName = `@${"bugsnag"}/js`;
      const Bugsnag = await import(/* @vite-ignore */ moduleName);
      Bugsnag.default.start({
        apiKey: config.dsn || "",
        releaseStage: config.environment || "production",
      });
    } catch (e) {
      console.warn("Bugsnag not installed. Install with: npm install @bugsnag/js @bugsnag/plugin-react");
    }
  }

  /**
   * Capture error
   */
  captureError(error: Error, context?: ErrorContext) {
    console.error("Error captured:", error, context);

    if (!this.initialized || !this.config || this.config.provider === "none") {
      return;
    }

    try {
      switch (this.config.provider) {
        case "sentry":
          this.captureSentryError(error, context);
          break;
        case "logrocket":
          this.captureLogRocketError(error, context);
          break;
        case "datadog":
          this.captureDatadogError(error, context);
          break;
        case "bugsnag":
          this.captureBugsnagError(error, context);
          break;
      }
    } catch (e) {
      console.error("Failed to capture error:", e);
    }
  }

  private captureSentryError(error: Error, context?: ErrorContext) {
    const moduleName = `@${"sentry"}/react`;
    import(/* @vite-ignore */ moduleName).then((Sentry) => {
      if (context?.user) {
        Sentry.setUser(context.user);
      }
      if (context?.tags) {
        Sentry.setTags(context.tags);
      }
      if (context?.extra) {
        Sentry.setExtras(context.extra);
      }
      Sentry.captureException(error);
    }).catch(() => {});
  }

  private captureLogRocketError(error: Error, context?: ErrorContext) {
    const moduleName = "logrocket";
    import(/* @vite-ignore */ moduleName).then((LogRocket) => {
      if (context?.user) {
        LogRocket.default.identify(context.user.id, {
          name: context.user.name,
          email: context.user.email,
        });
      }
      LogRocket.default.captureException(error, {
        tags: context?.tags,
        extra: context?.extra,
      });
    }).catch(() => {});
  }

  private captureDatadogError(error: Error, context?: ErrorContext) {
    const moduleName = `@${"datadog"}/browser-rum`;
    import(/* @vite-ignore */ moduleName).then(({ datadogRum }) => {
      if (context?.user) {
        datadogRum.setUser({
          id: context.user.id,
          name: context.user.name,
          email: context.user.email,
        });
      }
      datadogRum.addError(error, {
        ...context?.tags,
        ...context?.extra,
      });
    }).catch(() => {});
  }

  private captureBugsnagError(error: Error, context?: ErrorContext) {
    const moduleName = `@${"bugsnag"}/js`;
    import(/* @vite-ignore */ moduleName).then((Bugsnag) => {
      if (context?.user) {
        Bugsnag.default.setUser(context.user.id, context.user.email, context.user.name);
      }
      Bugsnag.default.notify(error, (event: any) => {
        if (context?.tags) {
          event.addMetadata("tags", context.tags);
        }
        if (context?.extra) {
          event.addMetadata("extra", context.extra);
        }
      });
    }).catch(() => {});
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
            import(/* @vite-ignore */ moduleName).then((Sentry) => Sentry.setUser(user || null)).catch(() => {});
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
            ).catch(() => {});
          }
          break;
        case "datadog":
          {
            const moduleName = `@${"datadog"}/browser-rum`;
            import(/* @vite-ignore */ moduleName).then(({ datadogRum }) =>
              datadogRum.setUser(user || {})
            ).catch(() => {});
          }
          break;
        case "bugsnag":
          if (user) {
            const moduleName = `@${"bugsnag"}/js`;
            import(/* @vite-ignore */ moduleName).then((Bugsnag) =>
              Bugsnag.default.setUser(user.id, user.email, user.name)
            ).catch(() => {});
          }
          break;
      }
    } catch (e) {
      console.error("Failed to set user:", e);
    }
  }

  /**
   * Track custom event
   */
  trackEvent(name: string, properties?: Record<string, any>) {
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
            ).catch(() => {});
          }
          break;
        case "logrocket":
          {
            const moduleName = "logrocket";
            import(/* @vite-ignore */ moduleName).then((LogRocket) =>
              LogRocket.default.track(name, properties)
            ).catch(() => {});
          }
          break;
        case "datadog":
          {
            const moduleName = `@${"datadog"}/browser-rum`;
            import(/* @vite-ignore */ moduleName).then(({ datadogRum }) =>
              datadogRum.addAction(name, properties)
            ).catch(() => {});
          }
          break;
        case "bugsnag":
          console.log("Bugsnag event:", name, properties);
          break;
      }
    } catch (e) {
      console.error("Failed to track event:", e);
    }
  }
}

// Export singleton instance
export const monitoring = new MonitoringService();

// Configuration structure for system settings
export const MONITORING_PROVIDERS = [
  { value: "none", label: "Disabled" },
  { value: "sentry", label: "Sentry", website: "https://sentry.io" },
  { value: "logrocket", label: "LogRocket", website: "https://logrocket.com" },
  { value: "datadog", label: "Datadog RUM", website: "https://www.datadoghq.com" },
  { value: "bugsnag", label: "Bugsnag", website: "https://www.bugsnag.com" },
] as const;
