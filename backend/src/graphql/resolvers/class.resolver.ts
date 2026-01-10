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
    @Args('tenantId', { type: () => ID }) _tenantId: string,
    @Args('academicYearId', { type: () => ID, nullable: true })
    academicYearId?: string,
  ): Promise<Class[]> {
    // Classes service expects userId and optional query object
    const result = await this.classesService.findAll('system', {
      academicYearId,
    });
    return result as unknown as Class[];
  }

  @Query(() => Class, { name: 'class', nullable: true })
  async getClass(
    @Args('id', { type: () => ID }) id: string,
  ): Promise<Class | null> {
    const result = await this.classesService.findOne(id);
    return result as unknown as Class | null;
  }

  @Mutation(() => Class)
  async createClass(@Args('input') input: CreateClassInput): Promise<Class> {
    const classData = {
      name: input.name,
      tenant_id: input.tenantId,
      academic_year_id: input.academicYearId,
      class_teacher_id: input.classTeacherId,
      capacity: input.capacity,
    };

    const result = await this.classesService.create(
      classData as Parameters<typeof this.classesService.create>[0],
    );
    return result as unknown as Class;
  }

  @Mutation(() => Boolean)
  async deleteClass(
    @Args('id', { type: () => ID }) id: string,
  ): Promise<boolean> {
    await this.classesService.remove(id);
    return true;
  }
}
