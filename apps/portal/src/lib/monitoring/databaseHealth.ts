/**
 * Database Health Monitoring - Backend-First Architecture
 * Monitors database functions, performance, and connectivity via backend
 */

import { backendApi } from "@/lib/api/backendApi";
import { prodConsole } from "@/lib/production-logger";
import { errorReporter } from "./errorReporting";

export interface DatabaseFunctionCheck {
  name: string;
  exists: boolean;
  executable: boolean;
  lastChecked: string;
  responseTime?: number;
  error?: string;
}

export interface DatabaseHealthStatus {
  isHealthy: boolean;
  connectivity: 'connected' | 'disconnected' | 'degraded';
  functions: DatabaseFunctionCheck[];
  performance: {
    averageResponseTime: number;
    slowQueries: number;
  };
  lastChecked: string;
}

// Critical database functions that must be available
const CRITICAL_FUNCTIONS = [
  'get_tenant_entitlements',
  'get_tenant_entitlements_v2',
  'create_student_with_profile',
  'create_staff_with_profile',
  'initialize_tenant_for_signup',
  'increment_usage_counter',
];

class DatabaseHealthMonitor {
  private lastHealthCheck: DatabaseHealthStatus | null = null;
  private checkInterval: NodeJS.Timeout | null = null;
  private isMonitoring = false;

  /**
   * Start continuous health monitoring
   */
  startMonitoring(intervalMs: number = 300000): void { // Default 5 minutes
    if (this.isMonitoring) {
      prodConsole.warn('Database health monitoring already started');
      return;
    }

    this.isMonitoring = true;
    prodConsole.log('Starting database health monitoring');

    // Initial check
    void this.performHealthCheck(); // performHealthCheck catches its own errors

    // Set up interval
    this.checkInterval = setInterval(() => {
      void this.performHealthCheck(); // performHealthCheck catches its own errors
    }, intervalMs);
  }

  /**
   * Stop health monitoring
   */
  stopMonitoring(): void {
    if (this.checkInterval) {
      clearInterval(this.checkInterval);
      this.checkInterval = null;
    }
    this.isMonitoring = false;
    prodConsole.log('Database health monitoring stopped');
  }

  /**
   * Perform comprehensive health check via backend
   */
  async performHealthCheck(): Promise<DatabaseHealthStatus> {
    const startTime = Date.now();

    try {
      // Call backend health endpoint
      const { data } = await backendApi.get<DatabaseHealthStatus>('/health/database');

      if (data) {
        this.lastHealthCheck = data;

        // Log issues
        if (!data.isHealthy) {
          await this.reportHealthIssues(data);
        }

        const checkDuration = Date.now() - startTime;
        prodConsole.log(`Database health check completed in ${checkDuration}ms`, {
          healthy: data.isHealthy,
          connectivity: data.connectivity,
          functionsOk: data.functions.filter(f => f.exists && f.executable).length,
          functionsTotal: data.functions.length,
        });

        return data;
      }

      throw new Error('No health data returned');

    } catch (error) {
      const healthStatus: DatabaseHealthStatus = {
        isHealthy: false,
        connectivity: 'disconnected',
        functions: CRITICAL_FUNCTIONS.map(name => ({
          name,
          exists: false,
          executable: false,
          lastChecked: new Date().toISOString()
        })),
        performance: { averageResponseTime: 0, slowQueries: 0 },
        lastChecked: new Date().toISOString(),
      };

      this.lastHealthCheck = healthStatus;

      await errorReporter.reportError(
        error instanceof Error ? error : new Error(String(error)),
        {
          severity: 'critical',
          tags: { component: 'database_health' },
          extra: { operation: 'health_check' },
        }
      );

      return healthStatus;
    }
  }

  /**
   * Report health issues
   */
  private async reportHealthIssues(healthStatus: DatabaseHealthStatus): Promise<void> {
    const issues: string[] = [];

    if (healthStatus.connectivity !== 'connected') {
      issues.push(`Database connectivity: ${healthStatus.connectivity}`);
    }

    const failedFunctions = healthStatus.functions.filter(f => !f.exists || !f.executable);
    if (failedFunctions.length > 0) {
      issues.push(`Failed functions: ${failedFunctions.map(f => f.name).join(', ')}`);
    }

    if (healthStatus.performance.slowQueries > 0) {
      issues.push(`Slow queries detected: ${healthStatus.performance.slowQueries}`);
    }

    if (issues.length > 0) {
      await errorReporter.reportError(
        new Error(`Database health issues detected: ${issues.join('; ')}`),
        {
          severity: 'high',
          tags: { component: 'database_health' },
          extra: { healthStatus },
        }
      );
    }
  }

  /**
   * Get last health check result
   */
  getLastHealthCheck(): DatabaseHealthStatus | null {
    return this.lastHealthCheck;
  }

  /**
   * Get health summary for dashboard
   */
  getHealthSummary(): {
    status: 'healthy' | 'degraded' | 'unhealthy';
    message: string;
    lastChecked?: string;
  } {
    if (!this.lastHealthCheck) {
      return {
        status: 'unhealthy',
        message: 'No health check performed yet',
      };
    }

    const { isHealthy, connectivity, functions, lastChecked } = this.lastHealthCheck;

    if (isHealthy) {
      return {
        status: 'healthy',
        message: 'All systems operational',
        lastChecked,
      };
    }

    if (connectivity === 'degraded') {
      return {
        status: 'degraded',
        message: 'Database responding slowly',
        lastChecked,
      };
    }

    const failedFunctions = functions.filter(f => !f.exists || !f.executable);
    if (failedFunctions.length > 0) {
      return {
        status: 'unhealthy',
        message: `${failedFunctions.length} critical functions unavailable`,
        lastChecked,
      };
    }

    return {
      status: 'unhealthy',
      message: 'Database health check failed',
      lastChecked,
    };
  }
}

// Singleton instance
export const databaseHealthMonitor = new DatabaseHealthMonitor();

// Auto-start monitoring in production
if (import.meta.env.PROD) {
  // Start monitoring after a short delay to allow app initialization
  setTimeout(() => {
    databaseHealthMonitor.startMonitoring();
  }, 10000); // 10 seconds
}
