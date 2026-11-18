import { ApiProperty } from '@nestjs/swagger';

/** A sports team row as the create route returns it. */
export class ActivitiesSportsTeamViewDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ format: 'uuid' })
  tenant_id!: string;

  @ApiProperty()
  name!: string;

  @ApiProperty()
  sport!: string;

  @ApiProperty({ type: String, nullable: true })
  category!: string | null;

  @ApiProperty({ type: Boolean, nullable: true })
  is_active!: boolean | null;

  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  coach_id!: string | null;

  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  captain_id!: string | null;

  @ApiProperty({ type: String, format: 'date-time', nullable: true })
  created_at!: Date | null;

  @ApiProperty({ type: String, format: 'date-time', nullable: true })
  updated_at!: Date | null;
}

/** A sports event row as the create and update routes return it. */
export class ActivitiesSportsEventViewDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ format: 'uuid' })
  tenant_id!: string;

  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  team_id!: string | null;

  @ApiProperty()
  event_type!: string;

  @ApiProperty({ type: String, nullable: true })
  name!: string | null;

  @ApiProperty({ type: String, nullable: true })
  sport!: string | null;

  @ApiProperty({ type: String, format: 'date-time', nullable: true })
  event_date!: Date | null;

  @ApiProperty({ type: String, nullable: true })
  venue!: string | null;

  @ApiProperty({ type: String, nullable: true })
  location!: string | null;

  @ApiProperty({ type: String, nullable: true })
  opponent!: string | null;

  @ApiProperty({ type: String, nullable: true })
  result!: string | null;

  @ApiProperty({ type: String, nullable: true })
  score!: string | null;

  @ApiProperty({ type: Number, nullable: true })
  score_for!: number | null;

  @ApiProperty({ type: Number, nullable: true })
  score_against!: number | null;

  @ApiProperty({ type: String, nullable: true })
  notes!: string | null;

  @ApiProperty({ type: String, format: 'date-time', nullable: true })
  created_at!: Date | null;

  @ApiProperty({ type: String, format: 'date-time', nullable: true })
  updated_at!: Date | null;
}
