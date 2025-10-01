/**
 * Analytics and tracking utilities
 */

export interface AnalyticsEvent {
  name: string;
  category: string;
  properties?: Record<string, any>;
  timestamp: Date;
}

export class Analytics {
  private static events: AnalyticsEvent[] = [];

  /**
   * Track an event
   */
  static track(name: string, category: string, properties?: Record<string, any>) {
    const event: AnalyticsEvent = {
      name,
      category,
      properties,
      timestamp: new Date(),
    };

    this.events.push(event);
    console.log("[Analytics]", event);

    // In production, send to analytics service
    // Example: Google Analytics, Mixpanel, etc.
  }

  /**
   * Track page view
   */
  static trackPageView(path: string, title?: string) {
    this.track("page_view", "navigation", { path, title });
  }

  /**
   * Track user action
   */
  static trackAction(action: string, target: string, properties?: Record<string, any>) {
    this.track(action, "user_action", { target, ...properties });
  }

  /**
   * Track error
   */
  static trackError(error: Error, context?: string) {
    this.track("error", "system", {
      message: error.message,
      stack: error.stack,
      context,
    });
  }

  /**
   * Track performance metric
   */
  static trackPerformance(metric: string, value: number, unit: string = "ms") {
    this.track("performance", "system", { metric, value, unit });
  }

  /**
   * Get all events
   */
  static getEvents(): AnalyticsEvent[] {
    return [...this.events];
  }

  /**
   * Clear events
   */
  static clearEvents() {
    this.events = [];
  }

  /**
   * Get events by category
   */
  static getEventsByCategory(category: string): AnalyticsEvent[] {
    return this.events.filter((e) => e.category === category);
  }
}

/**
 * Performance monitoring
 */
export class PerformanceMonitor {
  private static marks: Map<string, number> = new Map();

  /**
   * Start measuring performance
   */
  static start(label: string) {
    this.marks.set(label, performance.now());
  }

  /**
   * End measurement and track
   */
  static end(label: string) {
    const start = this.marks.get(label);
    if (!start) {
      console.warn(`No start mark found for ${label}`);
      return;
    }

    const duration = performance.now() - start;
    Analytics.trackPerformance(label, duration);
    this.marks.delete(label);

    return duration;
  }

  /**
   * Measure function execution time
   */
  static async measure<T>(
    label: string,
    fn: () => Promise<T>
  ): Promise<T> {
    this.start(label);
    try {
      const result = await fn();
      this.end(label);
      return result;
    } catch (error) {
      this.end(label);
      throw error;
    }
  }
}