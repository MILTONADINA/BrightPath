import { ApiProperty } from '@nestjs/swagger';

export class UserDirectoryEntryDto {
  @ApiProperty() id!: string;
  @ApiProperty() tenant_id!: string;
  @ApiProperty({ nullable: true, type: String }) organization_id!:
    string | null;
  @ApiProperty({ nullable: true, type: String }) full_name!: string | null;
  @ApiProperty({ nullable: true, type: String }) email!: string | null;
  @ApiProperty({ nullable: true, type: String }) gender!: string | null;
  @ApiProperty({ nullable: true, type: String }) avatar_url!: string | null;
  @ApiProperty({ nullable: true, type: String }) status!: string | null;
  @ApiProperty({ nullable: true, type: Boolean })
  onboarding_complete!: boolean | null;
  @ApiProperty({ nullable: true, type: Boolean })
  email_verified!: boolean | null;
  @ApiProperty({ nullable: true, type: Boolean })
  must_change_password!: boolean | null;
  @ApiProperty({ nullable: true, type: String, format: 'date-time' })
  archived_at!: string | null;
  @ApiProperty({ nullable: true, type: String, format: 'date-time' })
  created_at!: string | null;
  @ApiProperty({ nullable: true, type: String, format: 'date-time' })
  updated_at!: string | null;
}

export class UserDirectoryPageMetaDto {
  @ApiProperty() total!: number;
  @ApiProperty() limit!: number;
  @ApiProperty() hasMore!: boolean;
  @ApiProperty({ nullable: true, type: String }) nextCursor!: string | null;
}

export class UserDirectoryPageResponseDto {
  @ApiProperty({ type: [UserDirectoryEntryDto] })
  data!: UserDirectoryEntryDto[];
  @ApiProperty({ type: UserDirectoryPageMetaDto })
  meta!: UserDirectoryPageMetaDto;
}
