/**
 * Data health check utilities
 * Identifies data quality issues across the system
 */

import { supabase } from "@/integrations/supabase/client.ts";

export interface HealthCheck {
  id: string;
  title: string;
  description: string;
  count: number;
  status: "clean" | "warning" | "critical";
  query: () => Promise<number>;
}

/**
 * Run all data health checks
 */
export async function runHealthChecks(tenantId: string): Promise<HealthCheck[]> {
  const checks: Omit<HealthCheck, "count" | "status">[] = [
    {
      id: "students-no-guardian",
      title: "Students without guardians",
      description: "Students missing guardian contact information",
      query: async () => {
        const { count, error } = await supabase
          .from("students")
          .select("id", { count: "exact", head: true })
          .is("guardian_name", null)
          .or("guardian_phone.is.null");
        
        if (error) throw error;
        return count || 0;
      },
    },
    {
      id: "staff-no-department",
      title: "Staff without departments",
      description: "Staff members not assigned to any department",
      query: async () => {
        const { data: staffIds, error: staffError } = await supabase
          .from("staff")
          .select("id");
        
        if (staffError) throw staffError;
        
        let count = 0;
        for (const staff of staffIds || []) {
          const { count: deptCount, error } = await supabase
            .from("staff_departments")
            .select("id", { count: "exact", head: true })
            .eq("staff_id", staff.id);
          
          if (!error && deptCount === 0) {
            count++;
          }
        }
        
        return count;
      },
    },
    {
      id: "duplicate-emails",
      title: "Duplicate email addresses",
      description: "Multiple profiles with the same email",
      query: async () => {
        const { data, error } = await supabase
          .from("profiles")
          .select("email")
          .eq("tenant_id", tenantId)
          .not("email", "is", null);
        
        if (error) throw error;
        
        const emails = data?.map(p => p.email) || [];
        const duplicates = emails.filter((email, index) => 
          emails.indexOf(email) !== index
        );
        
        return new Set(duplicates).size;
      },
    },
    {
      id: "students-no-class",
      title: "Students not enrolled in any class",
      description: "Active students without class enrollment",
      query: async () => {
        const { data: students, error: studentsError } = await supabase
          .from("students")
          .select("id")
          .eq("status", "active");
        
        if (studentsError) throw studentsError;
        
        let count = 0;
        for (const student of students || []) {
          const { count: enrollCount, error } = await supabase
            .from("enrollments")
            .select("id", { count: "exact", head: true })
            .eq("student_id", student.id);
          
          if (!error && enrollCount === 0) {
            count++;
          }
        }
        
        return count;
      },
    },
    {
      id: "incomplete-profiles",
      title: "Incomplete user profiles",
      description: "Users missing essential contact information",
      query: async () => {
        const { count, error } = await supabase
          .from("profiles")
          .select("id", { count: "exact", head: true })
          .eq("tenant_id", tenantId)
          .or("email.is.null,phone.is.null");
        
        if (error) throw error;
        return count || 0;
      },
    },
  ];

  const results: HealthCheck[] = [];

  for (const check of checks) {
    try {
      const count = await check.query();
      let status: "clean" | "warning" | "critical" = "clean";
      
      if (count > 0) {
        status = count > 10 ? "critical" : "warning";
      }

      results.push({
        ...check,
        count,
        status,
      });
    } catch (error) {
      console.error(`Health check failed: ${check.id}`, error);
      results.push({
        ...check,
        count: -1,
        status: "warning",
      });
    }
  }

  return results;
}
