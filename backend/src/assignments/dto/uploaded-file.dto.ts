import { ApiProperty } from '@nestjs/swagger';

/** Response body of the two multipart attachment upload routes. */
export class UploadedFileDto {
  @ApiProperty({ format: 'uuid', description: 'Attachment record id.' })
  id!: string;

  @ApiProperty({ description: 'Sanitised file name.' })
  name!: string;

  @ApiProperty({ description: 'Storage URL of the uploaded object.' })
  url!: string;

  @ApiProperty({ description: 'Sanitised stored content type.' })
  type!: string;

  @ApiProperty({ description: 'Stored size in bytes.' })
  size!: number;
}
