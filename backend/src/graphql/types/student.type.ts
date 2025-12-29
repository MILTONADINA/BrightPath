import { ObjectType, Field, ID } from '@nestjs/graphql';

@ObjectType()
export class Student {
  @Field(() => ID)
  id: string;

  @Field()
  tenantId: string;

  @Field()
  firstName: string;

  @Field()
  lastName: string;

  @Field()
  admissionNumber: string;

  @Field({ nullable: true })
  email?: string;

  @Field({ nullable: true })
  phoneNumber?: string;

  @Field()
  dateOfBirth: string;

  @Field()
  gender: string;

  @Field({ nullable: true })
  gradeLevel?: string;

  @Field()
  currentStatus: string;

  @Field({ nullable: true })
  enrollmentDate?: string;

  @Field()
  createdAt: Date;

  @Field()
  updatedAt: Date;
}
