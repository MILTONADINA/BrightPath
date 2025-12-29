import { InputType, Field } from '@nestjs/graphql';

@InputType()
export class MarkAttendanceInput {
  @Field()
  studentId: string;

  @Field()
  classId: string;

  @Field()
  date: string;

  @Field()
  status: string; // present, absent, late, excused

  @Field({ nullable: true })
  remarks?: string;
}
