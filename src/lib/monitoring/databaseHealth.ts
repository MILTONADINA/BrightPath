/**
 * Database Health Monitoring
 * Monitors database functions, performance, and connectivity
 */

import { supabase } from "@/integrations/supabase/client";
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
    this.performHealthCheck();

    // Set up interval
    this.checkInterval = setInterval(() => {
      this.performHealthCheck();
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
   * Perform comprehensive health check
   */
  async performHealthCheck(): Promise<DatabaseHealthStatus> {
    const startTime = Date.now();

    try {
      // Check connectivity
      const connectivity = await this.checkConnectivity();

      // Check database functions
      const functions = await this.checkDatabaseFunctions();

      // Check performance
      const performance = await this.checkPerformance();

      const healthStatus: DatabaseHealthStatus = {
        isHealthy: connectivity === 'connected' && functions.every(f => f.exists && f.executable),
        connectivity,
        functions,
        performance,
        lastChecked: new Date().toISOString(),
      };

      this.lastHealthCheck = healthStatus;

      // Log issues
      if (!healthStatus.isHealthy) {
        await this.reportHealthIssues(healthStatus);
      }

      const checkDuration = Date.now() - startTime;
      prodConsole.log(`Database health check completed in ${checkDuration}ms`, {
        healthy: healthStatus.isHealthy,
        connectivity: healthStatus.connectivity,
        functionsOk: functions.filter(f => f.exists && f.executable).length,
        functionsTotal: functions.length,
      });

      return healthStatus;

    } catch (error) {
      const healthStatus: DatabaseHealthStatus = {
        isHealthy: false,
        connectivity: 'disconnected',
        functions: [],
        performance: { averageResponseTime: 0, slowQueries: 0 },
        lastChecked: new Date().toISOString(),
      };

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
   * Check database connectivity
   */
  private async checkConnectivity(): Promise<'connected' | 'disconnected' | 'degraded'> {
    try {
      const startTime = Date.now();

      // Simple connectivity test
      const { data, error } = await supabase
        .from('profiles')
        .select('id')
        .limit(1)
        .maybeSingle();

      if (error) {
        prodConsole.error('Database connectivity check failed:', error);
        return 'disconnected';
      }

      const responseTime = Date.now() - startTime;

      // Consider degraded if response time > 2 seconds
      return responseTime > 2000 ? 'degraded' : 'connected';

    } catch (error) {
      prodConsole.error('Database connectivity check error:', error);
      return 'disconnected';
    }
  }

  /**
   * Check critical database functions
   */
  private async checkDatabaseFunctions(): Promise<DatabaseFunctionCheck[]> {
    const results: DatabaseFunctionCheck[] = [];

    for (const functionName of CRITICAL_FUNCTIONS) {
      const startTime = Date.now();
      let check: DatabaseFunctionCheck = {
        name: functionName,
        exists: false,
        executable: false,
        lastChecked: new Date().toISOString(),
      };

      try {
        // Check if function exists
        const { data: functionExists, error: existsError } = await supabase.rpc(
          'check_function_exists',
          { function_name: functionName }
        );

        if (existsError) {
          // Function check might not exist, try alternative method
          check = await this.checkFunctionAlternative(functionName);
        } else {
          check.exists = Boolean(functionExists);
          check.executable = check.exists;
          check.responseTime = Date.now() - startTime;
        }

      } catch (error) {
        check.error = error instanceof Error ? error.message : String(error);
        check.responseTime = Date.now() - startTime;
      }

      results.push(check);
    }

    return results;
  }

  /**
   * Alternative function check method
   */
  private async checkFunctionAlternative(functionName: string): Promise<DatabaseFunctionCheck> {
    const startTime = Date.now();

    try {
      // Try to call the function with minimal parameters
      let testCall;

      switch (functionName) {
        case 'get_tenant_entitlements':
        case 'get_tenant_entitlements_v2':
          testCall = supabase.rpc(functionName, { p_tenant_id: '00000000-0000-0000-0000-000000000000' });
          break;
        case 'increment_usage_counter':
          testCall = supabase.rpc(functionName, {
            p_tenant_id: '00000000-0000-0000-0000-000000000000',
            p_counter_key: 'test',
            p_increment: 0
          });
          break;
        default: {
          // For other functions, just check if they exist in pg_proc
          const { data, error } = await supabase
            .from('pg_proc')
            .select('proname')
            .eq('proname', functionName)
            .limit(1);

          return {
            name: functionName,
            exists: !error && data && data.length > 0,
            executable: !error && data && data.length > 0,
            lastChecked: new Date().toISOString(),
            responseTime: Date.now() - startTime,
          };
        }
      }

      const { error } = await testCall;

      // Function exists if we get a result or a controlled error (not "function does not exist")
      const exists = !error || !error.message.includes('does not exist');

      return {
        name: functionName,
        exists,
        executable: exists,
        lastChecked: new Date().toISOString(),
        responseTime: Date.now() - startTime,
        error: error?.message,
      };

    } catch (error) {
      return {
        name: functionName,
        exists: false,
        executable: false,
        lastChecked: new Date().toISOString(),
        responseTime: Date.now() - startTime,
        error: error instanceof Error ? error.message : String(error),
      };
    }
  }

  /**
   * Check database performance metrics
   */
  private async checkPerformance(): Promise<{ averageResponseTime: number; slowQueries: number }> {
    const queries = [
      { name: 'profiles_count', query: () => supabase.from('profiles').select('id', { count: 'exact', head: true }) },
      { name: 'students_sample', query: () => supabase.from('students').select('id').limit(10) },
      { name: 'schools_sample', query: () => supabase.from('schools').select('id').limit(10) },
    ];

    const responseTimes: number[] = [];
    let slowQueries = 0;

    for (const { name, query } of queries) {
      try {
        const startTime = Date.now();
        await query();
        const responseTime = Date.now() - startTime;

        responseTimes.push(responseTime);

        if (responseTime > 1000) { // Consider slow if > 1 second
          slowQueries++;
          prodConsole.warn(`Slow query detected: ${name} took ${responseTime}ms`);
        }

      } catch (error) {
        prodConsole.error(`Performance check failed for ${name}:`, error);
        slowQueries++;
      }
    }

    const averageResponseTime = responseTimes.length > 0
      ? responseTimes.reduce((sum, time) => sum + time, 0) / responseTimes.length
      : 0;

    return { averageResponseTime, slowQueries };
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
