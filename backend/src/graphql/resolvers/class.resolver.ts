import { Resolver, Query, Mutation, Args, ID } from '@nestjs/graphql';
import { Class } from '../types/class.type';
import { CreateClassInput } from '../inputs/create-class.input';
import { ClassesService } from '../../classes/classes.service';

/**
 * Class GraphQL Resolver
 * Provides GraphQL queries and mutations for class management
 */
@Resolver(() => Class)
export class ClassResolver {
  constructor(private readonly classesService: ClassesService) {}

  @Query(() => [Class], { name: 'classes', description: 'Get all classes' })
  async getClasses(
    @Args('tenantId', { type: () => ID }) tenantId: string,
    @Args('academicYearId', { type: () => ID, nullable: true })
    academicYearId?: string,
  ): Promise<any[]> {
    // Classes service expects userId, using 'system' as fallback
    return this.classesService.findAll('system', academicYearId);
  }

  @Query(() => Class, { name: 'class', nullable: true })
  async getClass(
    @Args('id', { type: () => ID }) id: string,
  ): Promise<any | null> {
    return this.classesService.findOne(id);
  }

  @Mutation(() => Class)
  async createClass(@Args('input') input: CreateClassInput): Promise<any> {
    const classData: any = {
      name: input.name,
      tenant_id: input.tenantId,
      academic_year_id: input.academicYearId,
      class_teacher_id: input.classTeacherId,
      capacity: input.capacity,
    };

    return this.classesService.create('system', classData);
  }

  @Mutation(() => Boolean)
  async deleteClass(
    @Args('id', { type: () => ID }) id: string,
  ): Promise<boolean> {
    await this.classesService.remove(id);
    return true;
  }
}
