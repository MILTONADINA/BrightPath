import { InputType, Field, Float } from '@nestjs/graphql';

@InputType()
export class CreateGradeInput {
  @Field()
  studentId: string;

  @Field()
  classId: string;

  @Field()
  subjectId: string;

  @Field(() => Float)
  score: number;

  @Field({ nullable: true })
  grade?: string;

  @Field({ nullable: true })
  termId?: string;

  @Field({ nullable: true })
  comments?: string;

  @Field({ nullable: true })
  assessmentId?: string;

  @Field(() => Float, { nullable: true })
  maxMarks?: number;
}
