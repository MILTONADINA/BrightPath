import { ObjectType, Field, ID } from '@nestjs/graphql';

@ObjectType()
export class Class {
  @Field(() => ID)
  id: string;

  @Field()
  tenantId: string;

  @Field()
  name: string;

  @Field({ nullable: true })
  gradeLevel?: string;

  @Field({ nullable: true })
  academicYearId?: string;

  @Field({ nullable: true })
  classTeacherId?: string;

  @Field({ nullable: true })
  capacity?: number;

  @Field()
  createdAt: Date;

  @Field()
  updatedAt: Date;
}
