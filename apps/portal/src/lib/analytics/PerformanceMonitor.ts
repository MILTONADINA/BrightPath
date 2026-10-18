import { Analytics } from "./AnalyticsService";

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
      return;
    }

    const duration = performance.now() - start;
    void Analytics.trackPerformance(label, duration); // void: trackEvent swallows its own errors
    this.marks.delete(label);

    return duration;
  }

  /**
   * Measure function execution time
   */
  static async measure<T>(label: string, fn: () => Promise<T>): Promise<T> {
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
