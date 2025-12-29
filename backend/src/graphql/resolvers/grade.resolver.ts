import { Resolver, Query, Mutation, Args, ID, Context } from '@nestjs/graphql';
import { Grade } from '../types/grade.type';
import { CreateGradeInput } from '../inputs/create-grade.input';
import { GradesService } from '../../grades/grades.service';

/**
 * Grade GraphQL Resolver
 * Note: Grade service implementation pending - using placeholder until service is ready
 */
@Resolver(() => Grade)
export class GradeResolver {
  constructor(private readonly gradesService: GradesService) {}

  @Query(() => [Grade], { name: 'grades' })
  async getGrades(
    @Args('tenantId', { type: () => ID }) tenantId: string,
    @Args('studentId', { type: () => ID, nullable: true }) studentId?: string,
    @Args('classId', { type: () => ID, nullable: true }) classId?: string,
  ): Promise<any[]> {
    return this.gradesService.findAll(tenantId, { studentId, classId });
  }

  @Mutation(() => Grade)
  async createGrade(
    @Args('input') input: CreateGradeInput,
    @Context() context: any,
  ): Promise<any> {
    const tenantId =
      context.req?.headers?.['x-tenant-id'] || 'default-tenant-id';

    const gradeData = {
      tenant_id: tenantId,
      student_id: input.studentId,
      subject_id: input.subjectId,
      assessment_id: input.assessmentId,
      class_id: input.classId,
      term_id: input.termId || 'current',
      marks_obtained: input.score,
      max_marks: input.maxMarks || 100,
      letter_grade: input.grade,
      points: 0,
      remarks: input.comments,
    };
    return this.gradesService.create(gradeData as any, 'system');
  }
}
