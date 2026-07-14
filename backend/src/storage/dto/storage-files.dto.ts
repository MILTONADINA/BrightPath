import { ApiProperty } from '@nestjs/swagger';
import { IsNotEmpty, IsString, Matches, MaxLength } from 'class-validator';

// Defence-in-depth against path traversal: a storage path is a safe charset and
// must never contain a ".." segment (the service ALSO rejects it). Without this,
// `${tenantId}/../otherTenant/obj` normalizes past the tenant-prefix guard.
const SAFE_PATH = /^(?!.*\.\.)[A-Za-z0-9._/-]+$/;
const SAFE_PATH_MSG = 'path may only contain A-Z a-z 0-9 . _ / - and no ".."';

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
  @Matches(SAFE_PATH, { message: SAFE_PATH_MSG })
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
  @Matches(SAFE_PATH, { message: SAFE_PATH_MSG })
  path!: string;
}
