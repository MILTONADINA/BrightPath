/**
 * StudentsRepository
 * Example repository implementation
 * Shows how to extend BaseRepository for specific entities
 */

import { BaseRepository } from "./BaseRepository";
import { STUDENT_COLUMNS } from "@/lib/constants/db-columns";
import type { Student } from "@/types/database";

// Student type from database types

export class StudentsRepository extends BaseRepository<Student> {
  constructor(client: unknown) {
    super(client, "students");
  }

  /**
   * Find by admission number
   */
  async findByAdmissionNumber(admissionNumber: string): Promise<Student | null> {
    const { data, error } = await this.table()
      .select(STUDENT_COLUMNS.join(','))
      .eq("admission_number", admissionNumber)
      .single();

    if (error) {
      const { prodConsole } = await import("@/lib/production-logger");
      prodConsole.error("Error fetching student by admission number:", error);
      return null;
    }

    return data;
  }

  /**
   * Find active students
   */
  async findActive(limit?: number): Promise<Student[]> {
    let query = this.table()
      .select(STUDENT_COLUMNS.join(','))
      .eq("status", "active");

    if (limit) {
      query = query.limit(limit);
    }

    const { data, error } = await query;

    if (error) {
      const { prodConsole } = await import("@/lib/production-logger");
      prodConsole.error("Error fetching active students:", error);
      return [];
    }

    return data;
  }

  /**
   * Count students by status
   */
  async countByStatus(status: string): Promise<number> {
    const { count, error } = await this.table()
      .select("*", { count: "exact", head: true })
      .eq("status", status);

    if (error) {
      const { prodConsole } = await import("@/lib/production-logger");
      prodConsole.error("Error counting students:", error);
      return 0;
    }

    return count || 0;
  }
}
