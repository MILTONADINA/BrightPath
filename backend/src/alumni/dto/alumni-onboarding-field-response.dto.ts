import { ApiProperty } from '@nestjs/swagger';

/** INV-CONTRACT-023: the 200 body of the field-publication route. */
/** putFieldPublication: the recorded choice; exposure beyond PRIVATE awaits review. */
export class AlumniOnboardFieldPublicationResultDto {
  @ApiProperty({ type: String }) field!: string;
  @ApiProperty({ type: String }) effective_audience!: string;
  @ApiProperty({ type: Boolean }) requires_review!: boolean;
  @ApiProperty({ type: 'integer' }) version!: number;
}
