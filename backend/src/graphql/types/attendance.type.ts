import { ObjectType, Field, ID } from '@nestjs/graphql';

@ObjectType()
export class Attendance {
  @Field(() => ID)
  id: string;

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

  @Field()
  createdAt: Date;

  @Field()
  updatedAt: Date;
}
