import { ApiProperty } from '@nestjs/swagger';
import { IsNotEmpty, IsString, MaxLength } from 'class-validator';

/** Multipart body fields for POST /storage/upload (the file is separate). */
export class UploadBodyDto {
  @ApiProperty({ example: 'shared-resources' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  bucket!: string;

  @ApiProperty({ example: 'resources/2026' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(500)
  path!: string;
}

/** Query for GET /storage/download. */
export class DownloadQueryDto {
  @ApiProperty({ example: 'shared-resources' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  bucket!: string;

  @ApiProperty({ example: 'tenant-uuid/resources/2026/abc-file.pdf' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(1000)
  path!: string;
}
