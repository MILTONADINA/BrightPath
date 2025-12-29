import { InputType, Field } from '@nestjs/graphql';

@InputType()
export class CreateClassInput {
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
}
