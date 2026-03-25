/**
 * Data health check utilities
 * Identifies data quality issues across the system
 */

import { backendApi } from "@/lib/api/backendApi";

export interface HealthCheck {
  id: string;
  title: string;
  description: string;
  count: number;
  status: "clean" | "warning" | "critical";
  query: () => Promise<number>;
}

interface HealthCheckResult {
  id: string;
  count: number;
}

/**
 * Run all data health checks
 */
export async function runHealthChecks(tenantId: string): Promise<HealthCheck[]> {
  const checkDefinitions: Omit<HealthCheck, "count" | "status" | "query">[] = [
    {
      id: "students-no-guardian",
      title: "Students without guardians",
      description: "Students missing guardian contact information",
    },
    {
      id: "staff-no-department",
      title: "Staff without departments",
      description: "Staff members not assigned to any department",
    },
    {
      id: "duplicate-emails",
      title: "Duplicate email addresses",
      description: "Multiple profiles with the same email",
    },
    {
      id: "students-no-class",
      title: "Students not enrolled in any class",
      description: "Active students without class enrollment",
    },
    {
      id: "incomplete-profiles",
      title: "Incomplete user profiles",
      description: "Users missing essential contact information",
    },
  ];

  try {
    // TODO: Create backend endpoint GET /admin/data-health?tenantId=...
    const { data } = await backendApi.get<HealthCheckResult[]>("/admin/data-health", {
      params: { tenantId },
    });

    const serverResults = data || [];

    return checkDefinitions.map((check) => {
      const serverResult = serverResults.find((r) => r.id === check.id);
      const count = serverResult?.count ?? -1;
      let status: "clean" | "warning" | "critical" = "clean";

      if (count < 0) {
        status = "warning";
      } else if (count > 10) {
        status = "critical";
      } else if (count > 0) {
        status = "warning";
      }

      return {
        ...check,
        count,
        status,
        query: async () => count,
      };
    });
  } catch (error) {
    const { prodConsole } = await import("@/lib/production-logger");
    prodConsole.error("Data health check failed:", error);

    // Return all checks as warning with count -1
    return checkDefinitions.map((check) => ({
      ...check,
      count: -1,
      status: "warning" as const,
      query: async () => -1,
    }));
  }
}
