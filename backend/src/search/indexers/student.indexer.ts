import { Injectable, Logger } from '@nestjs/common';
import { SearchService } from '../search.service';
import { students } from '@prisma/client';

/**
 * Student Indexer - Handles indexing student records to Meilisearch
 */
@Injectable()
export class StudentIndexer {
  private readonly logger = new Logger(StudentIndexer.name);

  constructor(private readonly searchService: SearchService) {}

  /**
   * Index a single student
   */
  async indexStudent(student: students): Promise<void> {
    const document = this.transformStudent(student);
    await this.searchService.indexDocuments(
      this.searchService.INDEXES.STUDENTS,
      [document],
    );
    this.logger.log(`Indexed student: ${student.id}`);
  }

  /**
   * Index multiple students
   */
  async indexStudents(students: students[]): Promise<void> {
    if (!students || !Array.isArray(students)) {
      this.logger.warn(
        `indexStudents called with invalid data type: ${typeof students}`,
      );
      return;
    }
    const documents = students.map((s) => this.transformStudent(s));
    await this.searchService.indexDocuments(
      this.searchService.INDEXES.STUDENTS,
      documents,
    );
    this.logger.log(`Indexed ${students.length} students`);
  }

  /**
   * Remove student from index
   */
  async removeStudent(studentId: string): Promise<void> {
    await this.searchService.deleteDocuments(
      this.searchService.INDEXES.STUDENTS,
      [studentId],
    );
    this.logger.log(`Removed student from index: ${studentId}`);
  }

  /**
   * Transform student record for indexing
   * Uses type assertion to handle dynamic Prisma fields
   */
  private transformStudent(student: students) {
    // Cast to any for flexible field access since Prisma types may vary
    const studentAny = student as Record<string, unknown>;

    return {
      id: student.id,
      tenant_id: student.tenant_id,
      first_name: student.first_name,
      last_name: student.last_name,
      admission_number: student.admission_number,
      email: (studentAny.email as string) || '',
      current_status: (studentAny.status as string) || 'active',
      // Searchable combined field
      full_name: `${student.first_name} ${student.last_name}`,
    };
  }
}
