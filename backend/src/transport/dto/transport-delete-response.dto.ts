import { ApiProperty } from '@nestjs/swagger';

/** Body of a transport hard-delete: Prisma's `deleteMany` result (0 when nothing matched). */
export class TransportDeleteResultDto {
  @ApiProperty({ description: 'Rows deleted' }) count!: number;
}

/** Body of DELETE /transport/assignments/:id: the assignment row, ended (soft-removed). */
export class TransportAssignmentRowDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty({ format: 'uuid' }) tenant_id!: string;
  @ApiProperty({ format: 'uuid' }) student_id!: string;
  @ApiProperty({ format: 'uuid' }) route_id!: string;
  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  stop_id!: string | null;
  @ApiProperty({ format: 'uuid' }) academic_year_id!: string;
  @ApiProperty({ type: String, format: 'date-time', description: '@db.Date' })
  start_date!: string;
  @ApiProperty({
    type: String,
    format: 'date-time',
    nullable: true,
    description: '@db.Date',
  })
  end_date!: string | null;
  @ApiProperty() is_active!: boolean;
  @ApiProperty({ type: String, format: 'date-time' }) created_at!: string;
  @ApiProperty({ type: String, format: 'date-time' }) updated_at!: string;
}

/** Body of POST /transport/routes/:routeId/stops/reorder: how many stops now hold the requested order. */
export class TransportReorderResultDto {
  @ApiProperty({ description: 'Stops re-ordered' }) count!: number;
}
