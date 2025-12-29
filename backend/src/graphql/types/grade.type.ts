import { ObjectType, Field, ID, Float } from '@nestjs/graphql';

@ObjectType()
export class Grade {
  @Field(() => ID)
  id: string;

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

  @Field()
  createdAt: Date;

  @Field()
  updatedAt: Date;
}
