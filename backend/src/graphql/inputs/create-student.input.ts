import { InputType, Field } from '@nestjs/graphql';

@InputType()
export class CreateStudentInput {
  @Field()
  tenantId: string;

  @Field({ nullable: true })
  organizationId?: string;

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

  @Field({ defaultValue: 'active' })
  currentStatus: string;

  @Field({ nullable: true })
  enrollmentDate?: string;
}
