export class DeclareDietLimitDto {
  intent_id!: string;
  learner_id!: string;
  diet_limit!: string;
}

export class ListDietLimitsQueryDto {
  learner_id!: string;
  limit?: number;
  after?: string;
}
