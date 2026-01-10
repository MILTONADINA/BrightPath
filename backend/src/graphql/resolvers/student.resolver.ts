import { Resolver, Query, Mutation, Args, Int, ID } from '@nestjs/graphql';
import { Student } from '../types/student.type';
import { CreateStudentInput } from '../inputs/create-student.input';
import { UpdateStudentInput } from '../inputs/update-student.input';
import { StudentsService } from '../../students/students.service';

/**
 * Student GraphQL Resolver
 * Provides GraphQL queries and mutations for student management
 */
@Resolver(() => Student)
export class StudentResolver {
  constructor(private readonly studentsService: StudentsService) {}

  /**
   * Query: Get all students
   */
  @Query(() => [Student], { name: 'students', description: 'Get all students' })
  async getStudents(
    @Args('tenantId', { type: () => ID }) _tenantId: string,
    @Args('limit', { type: () => Int, nullable: true, defaultValue: 50 })
    _limit?: number,
    @Args('offset', { type: () => Int, nullable: true, defaultValue: 0 })
    _offset?: number,
  ): Promise<unknown[]> {
    // For GraphQL, use a default user context
    // In a real implementation, extract userId from GraphQL context
    const result = await this.studentsService.findAll({
      userId: 'graphql-user',
    });
    return result.data;
  }

  /**
   * Query: Get single student by ID
   */
  @Query(() => Student, {
    name: 'student',
    description: 'Get student by ID',
    nullable: true,
  })
  async getStudent(
    @Args('id', { type: () => ID }) id: string,
  ): Promise<unknown> {
    // For GraphQL, use a default user context
    return this.studentsService.findOne(id, 'graphql-user');
  }

  /**
   * Mutat: Create new student
   */
  @Mutation(() => Student, { description: 'Create a new student' })
  async createStudent(
    @Args('input') input: CreateStudentInput,
  ): Promise<unknown> {
    // Map GraphQL input to service format
    const studentData = {
      first_name: input.firstName,
      last_name: input.lastName,
      admission_number: input.admissionNumber,
      date_of_birth: input.dateOfBirth,
      gender: input.gender,
      email: input.email,
      phone: input.phoneNumber,
      enrollment_date: input.enrollmentDate || new Date().toISOString(),
      tenant_id: input.tenantId,
      organization_id: input.organizationId ?? '',
    };

    return this.studentsService.create(studentData, 'system');
  }

  /**
   * Mutation: Update student
   */
  @Mutation(() => Student, { description: 'Update an existing student' })
  async updateStudent(
    @Args('id', { type: () => ID }) id: string,
    @Args('input') input: UpdateStudentInput,
  ): Promise<unknown> {
    const updateData: Record<string, unknown> = {};
    if (input.firstName) updateData.first_name = input.firstName;
    if (input.lastName) updateData.last_name = input.lastName;
    if (input.email) updateData.email = input.email;
    if (input.phoneNumber) updateData.phone = input.phoneNumber;
    if (input.currentStatus) updateData.current_status = input.currentStatus;

    return this.studentsService.update(id, updateData, 'graphql-user');
  }

  /**
   * Mutation: Delete student (soft delete)
   */
  @Mutation(() => Boolean, { description: 'Delete a student' })
  async deleteStudent(
    @Args('id', { type: () => ID }) id: string,
  ): Promise<boolean> {
    await this.studentsService.remove(id, 'graphql-user');
    return true;
  }
}
