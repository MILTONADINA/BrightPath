import { Resolver, Query, Mutation, Args, ID, Context } from '@nestjs/graphql';
import { Grade } from '../types/grade.type';
import { CreateGradeInput } from '../inputs/create-grade.input';
import { GradesService } from '../../grades/grades.service';

/** Context type for GraphQL requests */
interface GqlContext {
  req?: {
    headers?: Record<string, string | string[] | undefined>;
  };
}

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
  ): Promise<Grade[]> {
    const result = await this.gradesService.findAll(tenantId, {
      studentId,
      classId,
    });
    return result as unknown as Grade[];
  }

  @Mutation(() => Grade)
  async createGrade(
    @Args('input') input: CreateGradeInput,
    @Context() context: GqlContext,
  ): Promise<Grade> {
    const tenantId =
      (context.req?.headers?.['x-tenant-id'] as string) ?? 'default-tenant-id';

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
    const result = await this.gradesService.create(
      gradeData as Parameters<typeof this.gradesService.create>[0],
      'system',
    );
    return result as unknown as Grade;
  }
}
